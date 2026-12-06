import express from "express";
import { MongoClient, ObjectId } from "mongodb";
import "dotenv/config";
import cors from "cors";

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
  console.log("Connected to MongoDB.");
  return mongoClient;
}


const mongoClient = await connectToMongoDB();
const db = mongoClient.db("booknook");
const booksCollection = db.collection("books");


function getPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object." };
  }

  const entries = Object.entries(body).filter(([key]) => key !== "_id");
  if (entries.some(([key]) => key === "__proto__" || key.startsWith("$") || key.includes("."))) {
    return { error: "Book fields contain an invalid property name." };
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
  const totalCopies = Number(book.totalCopies);
  if (!validCopyCount(totalCopies)) {
    return res.status(400).json({ error: "totalCopies must be a positive whole number." });
  }

  const availableCopies =
    book.availableCopies === undefined ? totalCopies : Number(book.availableCopies);
  if (
    !Number.isInteger(availableCopies) ||
    availableCopies < 0 ||
    availableCopies > totalCopies
  ) {
    return res.status(400).json({
      error: "availableCopies must be a whole number between zero and totalCopies.",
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
  const existingBook = await booksCollection.findOne({ _id: bookId });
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
      return res.status(409).json({ error: "This book has invalid copy information." });
    }

    const borrowedCopies = currentTotal - currentAvailable;
    if (updates.totalCopies < borrowedCopies) {
      return res.status(409).json({
        error: `At least ${borrowedCopies} copies are currently borrowed; totalCopies cannot be lower.`,
      });
    }

    updates.availableCopies = updates.totalCopies - borrowedCopies;
  }

  const result = await booksCollection.updateOne({ _id: bookId }, { $set: updates });
  if (result.matchedCount !== 1) {
    return res.status(404).json({ error: "Book not found." });
  }

  return res.json({ message: "Book updated successfully." });
}

async function deleteBook(req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: "A valid book ID is required." });
  }

  const bookId = new ObjectId(req.params.id);
  const book = await booksCollection.findOne({ _id: bookId });
  if (!book) return res.status(404).json({ error: "Book not found." });

  const totalCopies = Number(book.totalCopies);
  const availableCopies =
    book.availableCopies === undefined ? totalCopies : Number(book.availableCopies);
  if (
    validCopyCount(totalCopies) &&
    Number.isInteger(availableCopies) &&
    availableCopies < totalCopies
  ) {
    return res.status(409).json({
      error: "This book cannot be deleted while copies are borrowed.",
    });
  }

  const result = await booksCollection.deleteOne({ _id: bookId });
  if (result.deletedCount !== 1) {
    return res.status(404).json({ error: "Book not found." });
  }

  return res.json({ message: "Book deleted successfully." });
}

app.get("/", (_req, res) => {
  res.send("Server is running... Welcome to the BookNook API!");
});
app.get(["/api/books", "/all-books"], listBooks);
app.get(["/api/books/latest", "/latest-books"], getLatestBooks);
app.get(["/api/books/:id", "/api-books/:id"], getBook);
app.post(["/api/books", "/api-books"], createBook);
app.patch(["/api/books/:id", "/api-books/:id"], updateBook);
app.delete(["/api/books/:id", "/api-books/:id"], deleteBook);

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