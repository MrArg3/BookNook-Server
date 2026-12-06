# BookNook API

The API stores books in the `booknook.books` MongoDB collection. Configure
`MONGODB_URI` in the server environment before starting the API.


## API URL

- **Backend API:** https://booknook-backend-tan.vercel.app/

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/books` | List books |
| GET | `/api/books/latest` | Get the six newest books |
| GET | `/api/books/:id` | Get one book |
| POST | `/api/books` | Create a book |
| PATCH | `/api/books/:id` | Update book fields |
| DELETE | `/api/books/:id` | Delete a book |

The legacy `GET /all-books`, `GET /latest-books`, `POST /api-books`, and
`/api-books/:id` routes remain available for existing clients. Create and
update requests use JSON. Set `bookImage` to an image URL in the JSON body.

The client can set `NEXT_PUBLIC_BOOKS_API_URL` to the API base URL; it defaults
to `http://localhost:7000`.

Successful requests return JSON. Errors include an `error` message and an
appropriate HTTP status. A book cannot be deleted while copies are borrowed,
and reducing `totalCopies` below the number borrowed is rejected.
