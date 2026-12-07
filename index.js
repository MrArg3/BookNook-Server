import express from "express";
import { MongoClient, ObjectId } from "mongodb";
import "dotenv/config";
import cors from "cors";
import { verifyToken } from "./middleware/verify-token.js";

const app = express();
const port = Number(process.env.PORT || 7000);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

export async function connectToMongoDB() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured.");
  }

  const mongoClient = new MongoClient(process.env.MONGODB_URI);
  await mongoClient.connect();
  console.log("Connected to MongoDB Database.");
  return mongoClient;
}

const mongoClient = await connectToMongoDB();
const db = mongoClient.db("booknook");
const booksCollection = db.collection("books");
const borrowsCollection = db.collection("borrows");
const SEVEN_DAYS_IN_MS = 7 * 24 * 60 * 60 * 1000;
const OWNER_COLLATION = { locale: "en", strength: 2 };


function getPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object." };
  }

  const entries = Object.entries(body).filter(([key]) => key !== "_id");
  if (entries.some(([key]) => key === "__proto__" || key.startsWith("$") || key.includes("."))) {
    return { error: "[Book fields contain an invalid property name.]" };
  }

  return { data: Object.fromEntries(entries) };
}



function validateImageUrls(book) {
  for (const field of ["bookImage", "image", "cover"]) {
    const value = book[field];
    if (value === undefined || value === "") continue;
    if (typeof value !== "string") {
      return `${field} must be an HTTP or HTTPS URL.`;
    }

    try {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return `${field} must be an HTTP or HTTPS URL.`;
      }
    } catch {
      return `${field} must be a valid HTTP or HTTPS URL.`;
    }
  }

  return null;
}

function validCopyCount(value) {
  return Number.isInteger(value) && value >= 1;
}

//JWT verification middleware is imported from middleware/verify-token.js and used in the routes that require authentication.
// const verifyToken = async (req, res, next) => {
//   const authHeader = req.headers.authorization;

//   if (!authHeader) {
//     return res.status(401).send({ msg: "Unauthorized!" });
//   }

//   const token = authHeader.split(" ")[1];

//   if (!token) {
//     return res.status(401).send({ msg: "Unauthorized!" });
//   }

//   const JWKS = createRemoteJWKSet(
//     new URL(`${process.env.CLIENT_URL}/api/auth/jwks`),
//   );

//   try {
//     const { payload } = await jwtVerify(token, JWKS);

//     next();
//   } catch (error) {
//     return res.status(500).send({ msg: "Server Error!" });
//   }
// };

// END JWT verification middleware
async function listBooks(_req, res) {
  const books = await booksCollection.find().sort({ _id: -1 }).toArray();
  res.json(books);
}

async function getLatestBooks(_req, res) {
  const books = await booksCollection
    .find()
    .sort({ _id: -1 })
    .limit(6)
    .toArray();
  res.json(books);
}

async function getBook(req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: "A valid book ID is required." });
  }

  const book = await booksCollection.findOne({ _id: new ObjectId(req.params.id) });
  if (!book) return res.status(404).json({ error: "Book not found." });
  return res.json(book);
}

async function createBook(req, res) {
  const parsed = getPayload(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const book = parsed.data;
  book.userName = req.auth.userName;
  book.userMail = req.auth.userEmail;
  const totalCopies = Number(book.totalCopies);
  if (!validCopyCount(totalCopies)) {
    return res.status(400).json({ error: "TotalCopies must be a positive whole number." });
  }

  const availableCopies =
    book.availableCopies === undefined ? totalCopies : Number(book.availableCopies);
  if (
    !Number.isInteger(availableCopies) ||
    availableCopies < 0 ||
    availableCopies > totalCopies
  ) {
    return res.status(400).json({
      error: "available Copies must be a whole number between zero and totalCopies.",
    });
  }

  const imageError = validateImageUrls(book);
  if (imageError) return res.status(400).json({ error: imageError });

  book.totalCopies = totalCopies;
  book.availableCopies = availableCopies;
  const result = await booksCollection.insertOne(book);

  return res.status(201).json({
    message: "Book created successfully.",
    insertedId: result.insertedId,
  });
}

async function updateBook(req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: "A valid book ID is required." });
  }

  const parsed = getPayload(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const editableFields = new Set([
    "bookTitle",
    "title",
    "authorName",
    "author",
    "category",
    "bookImage",
    "image",
    "cover",
    "description",
    "totalCopies",
  ]);
  const updates = Object.fromEntries(
    Object.entries(parsed.data).filter(([key]) => editableFields.has(key))
  );
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "Provide at least one editable book field." });
  }

  if (updates.totalCopies !== undefined) {
    updates.totalCopies = Number(updates.totalCopies);
    if (!validCopyCount(updates.totalCopies)) {
      return res.status(400).json({ error: "totalCopies must be a positive whole number." });
    }
  }

  const imageError = validateImageUrls(updates);
  if (imageError) return res.status(400).json({ error: imageError });

  const bookId = new ObjectId(req.params.id);
  const ownerFilter = { userMail: req.auth.userEmail };
  const existingBook = await booksCollection.findOne(
    { _id: bookId, ...ownerFilter },
    { collation: OWNER_COLLATION }
  );
  if (!existingBook) return res.status(404).json({ error: "Book not found." });

  if (updates.totalCopies !== undefined) {
    const currentTotal = Number(existingBook.totalCopies);
    const currentAvailable =
      existingBook.availableCopies === undefined
        ? currentTotal
        : Number(existingBook.availableCopies);
    if (
      !validCopyCount(currentTotal) ||
      !Number.isInteger(currentAvailable) ||
      currentAvailable < 0 ||
      currentAvailable > currentTotal
    ) {
      return res.status(409).json({ error: "This book has invalid copy information.." });
    }

    const borrowedCopies = currentTotal - currentAvailable;
    if (updates.totalCopies < borrowedCopies) {
      return res.status(409).json({
        error: `At least ${borrowedCopies} copies are currently borrowed; totalCopies cannot be lower.`,
      });
    }

    updates.availableCopies = updates.totalCopies - borrowedCopies;
  }

  const updateFilter = { _id: bookId, ...ownerFilter };
  if (updates.totalCopies !== undefined) {
    updateFilter.totalCopies = existingBook.totalCopies;
    updateFilter.availableCopies =
      existingBook.availableCopies === undefined
        ? { $exists: false }
        : existingBook.availableCopies;
  }

  const result = await booksCollection.updateOne(
    updateFilter,
    { $set: updates },
    { collation: OWNER_COLLATION }
  );
  if (result.matchedCount !== 1) {
    return res.status(409).json({
      error: "This book changed while you were editing. Refresh and try again.",
    });
  }

  return res.json({ message: "Book updated successfully." });
}

async function deleteBook(req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: "A valid book ID is required." });
  }

  const bookId = new ObjectId(req.params.id);
  const ownerFilter = { userMail: req.auth.userEmail };
  const book = await booksCollection.findOne(
    { _id: bookId, ...ownerFilter },
    { collation: OWNER_COLLATION }
  );
  if (!book) return res.status(404).json({ error: "Book not found." });

  const activeBorrow = await borrowsCollection.findOne({
    bookId: { $in: [bookId.toHexString(), bookId] },
    status: "active",
  });
  if (activeBorrow) {
    return res.status(409).json({
      error: "This book cannot be deleted while copies are borrowed.",
    });
  }

  const totalCopies = Number(book.totalCopies);
  const availableCopies =
    book.availableCopies === undefined ? totalCopies : Number(book.availableCopies);
  if (
    validCopyCount(totalCopies) &&
    Number.isInteger(availableCopies) &&
    availableCopies >= 0 &&
    availableCopies <= totalCopies &&
    availableCopies < totalCopies
  ) {
    return res.status(409).json({
      error: "This book cannot be deleted while copies are borrowed.",
    });
  }

  const copyCountFilter = {
    ...(book.totalCopies === undefined
      ? { totalCopies: { $exists: false } }
      : { totalCopies: book.totalCopies }),
    ...(book.availableCopies === undefined
      ? { availableCopies: { $exists: false } }
      : { availableCopies: book.availableCopies }),
  };
  const result = await booksCollection.deleteOne(
    {
      _id: bookId,
      ...ownerFilter,
      ...copyCountFilter,
    },
    { collation: OWNER_COLLATION }
  );
  if (result.deletedCount !== 1) {
    return res.status(409).json({
      error: "This book changed or was borrowed while you were deleting it. Refresh and try again.",
    });
  }

  return res.json({ message: "Book deleted successfully." });
}

async function listMyBorrows(req, res) {
  const borrows = await borrowsCollection
    .find({ userId: req.auth.userId, status: "active" })
    .sort({ borrowedAt: -1 })
    .toArray();

  return res.json(
    borrows.map((borrow) => ({
      id: borrow._id.toString(),
      bookId: borrow.bookId,
      bookTitle: borrow.bookTitle,
      bookImage: borrow.bookImage ?? null,
      borrowedAt: borrow.borrowedAt.toISOString(),
      dueAt: borrow.dueAt.toISOString(),
    }))
  );
}

async function createBorrow(req, res) {
  await borrowsCollection.createIndex(
    { userId: 1, bookId: 1 },
    {
      unique: true,
      partialFilterExpression: { status: "active" },
      name: "unique_active_borrow_per_user_book",
    }
  );

  if (
    !req.body ||
    typeof req.body !== "object" ||
    Array.isArray(req.body) ||
    typeof req.body.bookId !== "string" ||
    !ObjectId.isValid(req.body.bookId)
  ) {
    return res.status(400).json({ error: "A valid book ID is required." });
  }

  const bookId = new ObjectId(req.body.bookId);
  const bookIdString = bookId.toHexString();
  const alreadyBorrowed = await borrowsCollection.findOne({
    userId: req.auth.userId,
    bookId: bookIdString,
    status: "active",
  });
  if (alreadyBorrowed) {
    return res.status(409).json({ error: "You already have this book borrowed." });
  }

  const book = await booksCollection.findOne({ _id: bookId });
  if (!book) return res.status(404).json({ error: "Book not found." });

  if (typeof book.availableCopies !== "number") {
    const totalCopies = Number(book.totalCopies);
    if (!Number.isInteger(totalCopies) || totalCopies < 0) {
      return res.status(409).json({
        error: "This book does not have copy availability configured.",
      });
    }

    await booksCollection.updateOne(
      { _id: bookId, availableCopies: { $exists: false } },
      { $set: { availableCopies: totalCopies } }
    );
  }

  const copyUpdate = await booksCollection.updateOne(
    { _id: bookId, availableCopies: { $gt: 0 } },
    { $inc: { availableCopies: -1 } }
  );
  if (copyUpdate.modifiedCount !== 1) {
    return res.status(409).json({
      error: "No copies of this book are currently available.",
    });
  }

  const borrowedAt = new Date();
  const dueAt = new Date(borrowedAt.getTime() + SEVEN_DAYS_IN_MS);
  const borrowId = new ObjectId();
  const bookTitle = String(book.bookTitle || book.title || "Untitled book");

  try {
    await borrowsCollection.insertOne({
      _id: borrowId,
      userId: req.auth.userId,
      userName: req.auth.userName,
      userEmail: req.auth.userEmail,
      bookId: bookIdString,
      bookTitle,
      bookImage: book.bookImage || book.image || book.cover || undefined,
      borrowedAt,
      dueAt,
      status: "active",
      returnedAt: null,
    });
  } catch (error) {
    await booksCollection.updateOne(
      { _id: bookId },
      { $inc: { availableCopies: 1 } }
    );

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({ error: "You already have this book borrowed." });
    }

    throw error;
  }

  return res.status(201).json({
    id: borrowId.toHexString(),
    bookTitle,
    borrowedAt: borrowedAt.toISOString(),
    dueAt: dueAt.toISOString(),
  });
}

async function returnBorrow(req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: "A valid borrow ID is required." });
  }

  const borrowId = new ObjectId(req.params.id);
  const borrow = await borrowsCollection.findOne({
    _id: borrowId,
    userId: req.auth.userId,
    status: "active",
  });
  if (!borrow) {
    return res.status(404).json({ error: "Active borrow record not found." });
  }

  const returnedAt = new Date();
  const borrowUpdate = await borrowsCollection.updateOne(
    { _id: borrowId, userId: req.auth.userId, status: "active" },
    { $set: { status: "returned", returnedAt } }
  );
  if (borrowUpdate.modifiedCount !== 1) {
    return res.status(409).json({ error: "This book has already been returned." });
  }

  try {
    const copyUpdate = await booksCollection.updateOne(
      { _id: new ObjectId(borrow.bookId) },
      { $inc: { availableCopies: 1 } }
    );
    if (copyUpdate.matchedCount !== 1) {
      throw new Error("The associated book record could not be found.");
    }
  } catch (error) {
    await borrowsCollection.updateOne(
      { _id: borrowId, userId: req.auth.userId, status: "returned" },
      { $set: { status: "active", returnedAt: null } }
    );
    throw error;
  }

  return res.json({ returned: true });
}

app.get("/", (_req, res) => {
  res.send("Server is running.... :) Welcome to the BookNook API!!");
});
app.get(["/api/books", "/books", "/all-books"], listBooks);
app.get(["/api/books/latest", "/books/latest", "/latest-books"], getLatestBooks);
app.get(["/api/books/:id", "/books/:id", "/api-books/:id"], getBook);
app.post(["/api/books", "/books", "/api-books"], verifyToken, createBook);
app.patch(["/api/books/:id", "/books/:id", "/api-books/:id"], verifyToken, updateBook);
app.delete(["/api/books/:id", "/books/:id", "/api-books/:id"], verifyToken, deleteBook);
app.get(["/api/borrows", "/borrows"], verifyToken, listMyBorrows);
app.post(["/api/borrows", "/borrows"], verifyToken, createBorrow);
app.delete(["/api/borrows/:id", "/borrows/:id"], verifyToken, returnBorrow);

app.use((error, _req, res, _next) => {
  console.error("API request failed:", error);
  const status = Number.isInteger(error.status) ? error.status : 500;
  res.status(status).json({
    error: status === 500 ? "An unexpected server error occurred." : error.message,
  });
});

app.listen(port, () => {
  console.log(`BookNook API listening on port ${port}.`);
});

export default app;