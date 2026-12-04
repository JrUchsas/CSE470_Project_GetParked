# GetParked

A smart parking management and reservation web application built for **CSE470**. Users can browse available parking slots, register vehicles, reserve spaces, check in/out, share reservations with other drivers, manage invoices, and submit feedback, while administrators manage slots, users, violations, and platform activity.

---

## Features

- **Smart Slot Booking:** Browse available parking slots by floor, spot type, and status, and reserve spaces for custom durations.
- **Vehicle Management:** Register, update, and remove user vehicles (`Car`, `SUV`, `Motorcycle`, etc.) with distinct vehicle icons and license plates.
- **Check-In, Check-Out & Overstay Detection:** Track active stays, calculate parking fees automatically, and flag overstayed reservations hourly (`node-cron` locally, Vercel Schedules in production).
- **Reservation History, Invoices & Payments:** Browse reservation history as a clickable list, open full session & fee details, delete entries, settle pending payments, and download formatted PDF invoices (`jsPDF`).
- **Slot Sharing & Messaging:** Request or share reserved slots with other users through built-in request tracking and messaging.
- **Admin Dashboard:** Manage users, slots, reservation records, violation flags, and feedback from role-protected admin routes.

---

## Tech Stack

- **Frontend:** React 19, CRACO, React Router, Tailwind CSS, Axios, jsPDF
- **Backend:** Node.js, Express 5, Prisma ORM, MongoDB, JWT (`jsonwebtoken`), `bcryptjs`
- **Deployment:** Single-project Vercel setup (`vercel.json`) using Vercel Services & Vercel Schedules *(Beta)*

---

## Project Structure

```text
GetParked/
├── backend/                # Express API, Prisma schema, seed script, scheduler
│   ├── controllers/
│   ├── middleware/
│   ├── prisma/
│   │   ├── schema.prisma   # MongoDB + Prisma models
│   │   └── seed.js         # Default admin seeder
│   ├── routes/
│   ├── services/
│   └── server.js
├── frontend/               # React + CRACO + Tailwind client
│   └── src/
└── vercel.json             # Single-project Vercel Services & Schedules config
```

---

## Local Development

### Prerequisites

- Node.js (v18+ recommended)
- npm
- A MongoDB database (e.g., MongoDB Atlas)

### 1. Clone the repository

```bash
git clone https://github.com/JrUchsas/CSE470_Project_GetParked.git
cd CSE470_Project_GetParked
```

### 2. Configure Backend & Database

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
DATABASE_URL="your_mongodb_connection_string"
JWT_SECRET="your_jwt_secret"
CRON_SECRET="your_random_cron_secret_at_least_16_chars"
PORT=5000
```

Push the Prisma schema and seed the default admin account:

```bash
npx prisma db push
npx prisma db seed
```

> **Default Admin Account (from `backend/prisma/seed.js`):**
> - **Email:** `admin@gmail.com`
> - **Password:** `admin12345`
>
> You can override these before running the seed using `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` environment variables. Be sure to change or rotate this password for live/public deployments.

Start the backend server:

```bash
npm start
```

### 3. Configure & Run Frontend (or Run Everything Together)

From the repository root, start both backend and frontend together with one command:

```bash
npm run dev
```

Or run the frontend separately in a second terminal:

```bash
cd frontend
npm install
npm start
```

- Frontend runs on `http://localhost:3000`
- Backend runs on `http://localhost:5000`

---

## Deploying to Vercel (Single Project)

This repository includes [vercel.json](./vercel.json) configured for **Vercel Services** *(Beta)*, deploying both `frontend` and `backend` under one Vercel project (`*.vercel.app`):

1. **MongoDB Atlas Network Access:** Allow connections from Vercel (`0.0.0.0/0`) under **Security → Network Access**.
2. **Import Repo on Vercel:** Import `JrUchsas/CSE470_Project_GetParked` and keep **Root Directory** at `./` (repository root). Do not override top-level Build or Output settings.
3. **Environment Variables:** Add the following in Vercel Project Settings:
   - `DATABASE_URL` — your MongoDB Atlas URI
   - `JWT_SECRET` — secret used to sign JWT tokens
   - `CRON_SECRET` — random string (>= 16 chars) used by the hourly `/api/cron/overstay` Vercel Schedule
   - *(Leave `REACT_APP_API_URL` and `PORT` unset; the frontend automatically routes requests to same-origin `/api` in production builds.)*
4. **Deploy:** Vercel installs `backend` dependencies (running `prisma generate` via `postinstall`), builds the `frontend` bundle, routes `/api/*` to Express, and serves the React SPA on `/`.

---

## API Overview

All backend routes are mounted in [backend/server.js](./backend/server.js):

- `GET /api` — API health check
- `/api/auth` — User registration, login, and password recovery
- `/api/slots` — Parking slot CRUD and availability queries
- `/api/vehicles` — User vehicle management
- `/api/parking` — Check-in, check-out, and parking operations
- `/api/reservation-history` — Reservation records, violations, owner/admin deletion, and updates
- `/api/users` — User profile and admin user management
- `/api/payment-invoices` — Billing and invoice history
- `/api/admin` — Admin routes
- `/api/feedback` — User feedback submission and admin review
- `/api/share` — Slot sharing requests and messaging
- `POST /api/cron/overstay` — Protected hourly overstay check endpoint (`Bearer <CRON_SECRET>`)
