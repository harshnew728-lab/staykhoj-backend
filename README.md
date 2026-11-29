# StayKhoj Backend — V1

A straightforward Express + MongoDB backend built to match the frontend team's `API_CONTRACT.md`.

## 1. Requirements

- Node.js 18 or newer
- MongoDB running locally, or a MongoDB Atlas connection string

## 2. Setup

Open a terminal inside this folder:

```bash
npm install
```

Copy `.env.example` to a new file named `.env`, then update:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/staykhoj
JWT_SECRET=put_a_long_random_secret_here
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173
```

Start the backend:

```bash
npm run dev
```

The API runs at `http://localhost:5000`. A successful startup prints the MongoDB and server connection messages.

## 3. Frontend connection

In the frontend `.env` file:

```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:5000
```

The frontend should append `/api/...` paths. Do not add `/api` to `VITE_API_BASE_URL`.

## 4. Main API routes

All routes use the `/api` prefix.

| Feature | Routes |
|---|---|
| Auth/profile | `POST /auth/register`, `POST /auth/login`, `GET /users/me`, `PATCH /users/me` |
| Public listings | `GET /listings`, `GET /listings/near`, `GET /listings/:id`, `GET /listings/:id/reviews` |
| Owner listings | `GET /listings/mine`, `POST /listings`, `PUT /listings/:id`, `DELETE /listings/:id` |
| Shortlist | `POST /shortlist/:listingId`, `GET /shortlist`, `DELETE /shortlist/:listingId` |
| Inquiries | `POST /inquiries`, `GET /inquiries/sent`, `GET /inquiries/received`, `PATCH /inquiries/:id/status` |
| Reviews | `POST /reviews`, `PATCH /reviews/:id`, `DELETE /reviews/:id` |
| Admin | `GET /admin/overview`, `GET /admin/listings/pending`, `GET /admin/listings`, `PATCH /admin/listings/:id/review`, `GET /admin/users`, `PATCH /admin/users/:id/status` |

Protected routes require:

```http
Authorization: Bearer YOUR_JWT
```

## 5. Create the first admin

There is intentionally no public admin registration endpoint. To create an admin for local development, run:

```bash
node scripts/create-admin.js admin@example.com StrongPassword123 "Admin Name" 9876543210
```

The command creates the admin only if that email does not already exist.

## 6. Listing image uploads

Listing create/update requests use `multipart/form-data`:
- `images`: repeat this field for each new image (maximum 6 total).
- `keepImages`: repeat this field with each existing image URL to retain when updating.
- Allowed file types: JPEG, PNG and WebP.
- Maximum file size: 5 MB per image.

Uploaded images are saved in `uploads/` and returned as URLs such as `/uploads/image-name.jpg`. For local development, the frontend can prefix these paths with the backend origin.

## 7. Important behavior

- Registration accepts only `seeker` and `owner`; it does not log the user in.
- Public listing search returns active listings only.
- Listing edits return the listing to `pending` review.
- The server takes the user identity from the JWT; clients must not send owner/seeker IDs.
- Shortlist, inquiry and review actions require active listings.
- Review create/edit/delete recalculates the listing's average rating and review count.
- Reports are not included because they are deferred in the V1 contract.

## 8. Response format

Success:

```json
{ "success": true, "data": {} }
```

Paginated success responses also include `meta`.

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the submitted information."
  }
}
```

## 9. Notes

This is a student-project V1 backend, not a production deployment. Before deployment, configure persistent image storage, HTTPS, stronger operational monitoring, backups and production secrets.
