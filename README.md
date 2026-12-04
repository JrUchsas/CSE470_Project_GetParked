# GetParked

A smart parking management and reservation web application built for **CSE470**. Users can browse available parking slots, register vehicles, reserve spaces, check in/out, share reservations with other drivers, manage invoices, and submit feedback, while administrators manage slots, users, violations, and platform activity.

---

## Features

- **Smart Slot Booking & Scheduled Windows:** Browse available bays by vehicle type and status, reserve with atomic double-booking protection, schedule non-overlapping future windows (`Book later time`) with automatic promotion when the active stay ends, and jump straight to active sessions from the Occupied bays card.
- **Bay Availability Waitlist Alerts (`Notify me`):** Watch any vehicle type (`Car`, `SUV`, `Bike`, `Van`, `Minibus`), get notified immediately when a matching bay is free (or when one opens up), and click the notification to jump straight to that bay's reservation popup.
- **Account Profile & Password Recovery:** Manage driver details, change passwords, view trip/spend stats, and cancel scheduled bookings on `/profile`, plus recover forgotten passwords via 15-minute reset codes on `/auth`.
- **Vehicle Management:** Register, update, and remove user vehicles (`Car`, `SUV`, `Motorcycle`, etc.) with distinct vehicle icons and license plates.
- **Check-In, Check-Out & Automated Maintenance:** Track active stays, calculate parking fees automatically via shared pricing rules, open an instant post-checkout payment modal (with PDF invoice download and inline star-rating feedback after payment), flag overstayed reservations, and auto-release expired no-show reservations (`node-cron` locally, Vercel Schedules in production).
- **Sandbox Checkout, Invoices & Payments:** Settle pending fees using `Card`, `bKash / Nagad`, or `Gate Wallet` sandbox methods with transaction reference tracking (`TXN-...`), unified violation penalty calculation, and formatted PDF invoices (`jsPDF`).
- **Slot Sharing & Notifications:** Request a share on another driver's reserved bay (`Share slot`, with matching vehicle validation and pre-filled reservation times), notify the current reservation holder in real time via header bell alerts and popups, track incoming/sent requests and chat messages, and automatically remove the previous reservation and reassign the bay to the requester when accepted.
- **Admin Dashboard, Analytics & CSV Export:** Monitor revenue trends, bay occupancy, feedback rating distribution, vehicle-type usage (`Recharts`), recent reviews, top bays, manage users/slots/reservations/violations/feedback from role-protected admin routes, and export payment invoices, reservations, and summary reports to CSV.

---

## Tech Stack

- **Frontend:** React 19, CRACO, React Router, Tailwind CSS, Axios, Recharts, jsPDF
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
│   ├── tests/              # Automated Node test suite (`npm test`)
│   ├── utils/              # Shared pricing and slot lifecycle helpers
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

Start the backend server (or run `npm test` to execute the backend test suite):

```bash
npm start
npm test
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

## API Overview

All backend routes are mounted in [backend/server.js](./backend/server.js):

- `GET /api` — API health check
- `/api/auth` — User registration, login, password recovery, and profile management (`/me`)
- `/api/slots` — Parking bay CRUD, atomic reservation, and scheduled future bookings
- `/api/vehicles` — User vehicle management (protected by ownership/admin)
- `/api/parking` — Check-in, check-out, and parking session operations
- `/api/reservation-history` — Reservation records, sandbox checkout, violations, and owner/admin management
- `/api/users` — Admin user management
- `/api/payment-invoices` — Billing, transaction receipts, and invoice history
- `/api/admin` — Admin analytics routes
- `/api/feedback` — User feedback submission and admin review
- `/api/share` — Slot sharing requests and messaging
- `/api/waitlist` — Bay availability waitlist alerts (`Notify me`)
- `POST /api/cron/overstay` — Protected hourly overstay & expired reservation cleanup (`Bearer <CRON_SECRET>`)
