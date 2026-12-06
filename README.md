# 📚 BookNook Backend — RESTful API

**Powering BookNook with a Reliable Book Management API.**

BookNook Backend is a RESTful API built to manage the book library system. It provides endpoints for retrieving, creating, updating, and deleting book records stored in MongoDB.

The API supports book listings, latest arrivals, individual book details, and book management operations while maintaining borrowing-related data integrity.

## 🌐 Live API

- **Backend API:** https://booknook-backend-tan.vercel.app/
- **Client Website:** https://book-nook-client-alpha.vercel.app/

## ✨ Key Features

- **Book Collection:** Retrieve and manage books stored in MongoDB.
- **Get All Books:** Fetch the complete collection of available books.
- **Latest Arrivals:** Retrieve the six most recently added books.
- **Book Details:** Get individual book information using its unique ID.
- **Create Books:** Add new books to the library through POST requests.
- **Update Books:** Modify existing book information using PATCH requests.
- **Delete Books:** Remove books from the library with borrowing-related validation.
- **Data Integrity:** Prevent deletion of books that currently have borrowed copies.
- **Borrowing Validation:** Prevent reducing the total number of copies below the number currently borrowed.
- **Legacy Route Support:** Maintain compatibility with previously implemented API endpoints.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | REST API framework |
| MongoDB | NoSQL database |
| JavaScript | Backend development |
| Vercel | API deployment |

## 🔗 API Endpoints

Base URL:

```text
https://booknook-backend-tan.vercel.app
```

### Books API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/books` | Retrieve all books |
| GET | `/api/books/latest` | Retrieve the six newest books |
| GET | `/api/books/:id` | Retrieve a single book |
| POST | `/api/books` | Create a new book |
| PATCH | `/api/books/:id` | Update book information |
| DELETE | `/api/books/:id` | Delete a book |

### Legacy Endpoints

The API also supports the following legacy routes for backward compatibility:

| Method | Endpoint | Description |
|---|---|---|
| GET | `/all-books` | Retrieve all books |
| GET | `/latest-books` | Retrieve the latest books |
| POST | `/api-books` | Create a book |
| PATCH / DELETE | `/api-books/:id` | Update or delete a book |

## 📦 API Request Examples

### 1. Get All Books

```http
GET /api/books
```

Retrieves all books from the MongoDB collection.

### 2. Get Latest Books

```http
GET /api/books/latest
```

Returns the six most recently added books.

### 3. Get a Single Book

```http
GET /api/books/:id
```

Example:

```http
GET /api/books/674abc123456789
```

### 4. Create a New Book

```http
POST /api/books
Content-Type: application/json
```

Example request body:

```json
{
  "bookName": "The Great Gatsby",
  "author": "F. Scott Fitzgerald",
  "bookImage": "https://example.com/book.jpg",
  "category": "Classic",
  "description": "A classic American novel."
}
```

**Note:** The request body must follow the book schema implemented by the server. The example above illustrates the JSON format; adjust the fields to match your actual schema.

### 5. Update a Book

```http
PATCH /api/books/:id
Content-Type: application/json
```

Send the fields you want to update in the JSON request body.

### 6. Delete a Book

```http
DELETE /api/books/:id
```

A book cannot be deleted while copies are borrowed.

## 🚀 Getting Started

Follow these steps to run the backend locally.

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- MongoDB database
- Git

### Installation

**1. Clone the repository**

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

**2. Navigate to the server directory**

```bash
cd BookNook-Server
```

**3. Install dependencies**

```bash
npm install
```

**4. Configure environment variables**

Create a `.env` file in the project root:

```env
MONGODB_URI=your_mongodb_connection_string
PORT=7000
```

**5. Start the server**

Use the start command configured in your `package.json`. If your project uses `index.js`, you can run:

```bash
node index.js
```

For development with Nodemon:

```bash
npx nodemon index.js
```

The API will be available at:

```text
http://localhost:7000
```

## ⚙️ Environment Variables

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `PORT` | Local server port (default: 7000) |

**Important:** Keep database credentials and other sensitive configuration values inside environment variables. Never commit your `.env` file to GitHub.

## 🗄️ Database Structure

The API stores book records in the following MongoDB collection:

```text
Database: booknook
Collection: books
```

MongoDB collection reference:

```text
booknook.books
```

The `MONGODB_URI` environment variable must be configured before starting the API.

## 🔒 Data Validation & Error Handling

The API includes validation to maintain database consistency:

- Prevents deleting books with currently borrowed copies.
- Rejects reducing `totalCopies` below the number of borrowed copies.
- Uses appropriate HTTP status codes for successful and unsuccessful requests.
- Returns JSON responses for API operations.
- Provides an `error` message in unsuccessful responses.

### Response Format

Successful requests return JSON data.

Error responses follow this general structure:

```json
{
  "error": "Error message"
}
```

## 🔌 Client Integration

The BookNook frontend connects to this backend API through the following environment variable:

```env
NEXT_PUBLIC_BOOKS_API_URL=https://booknook-backend-tan.vercel.app
```

For local development:

```env
NEXT_PUBLIC_BOOKS_API_URL=http://localhost:7000
```

If this variable is not configured, the client defaults to `http://localhost:7000`.

## 🚀 Deployment

The backend API is deployed using **Vercel**.

For production deployment:

1. Import the backend repository into Vercel.
2. Configure the `MONGODB_URI` environment variable.
3. Verify the deployment and database connection.
4. Update the frontend API environment variable with the production API URL.
5. Test the API endpoints after deployment.

---

## 👨‍💻 Developer

**BookNook Backend** — A RESTful API designed to power the BookNook online library platform.

---

<p align="center">
  Built with ❤️ using Node.js, Express.js & MongoDB
  <br />
  <strong>BookNook — Your Library, Anywhere.</strong>
</p>