# GetParked Backend

This is the backend for the GetParked application, a smart parking solution. This API is built with Node.js, Express, and Prisma, and it provides a secure and scalable backend for the GetParked frontend.

## Features

*   **User Authentication & Profile:** JWT authentication, password recovery (`forgot-password` / `reset-password`), and profile management (`/me`).
*   **Protected API Endpoints:** Role- and owner-protected endpoints for users, vehicles, parking slots (addresses, maintenance, favorites, scheduled & recurring bookings), reservations, configurable pricing, sandbox payments, slot sharing, and waitlist alerts.
*   **Database:** A robust database schema for storing all the application data.
*   **Error Handling:** A centralized error handling mechanism for handling all the API errors.

## Technologies

*   **Node.js:** A JavaScript runtime built on Chrome's V8 JavaScript engine.
*   **Express:** A fast, unopinionated, minimalist web framework for Node.js.
*   **Prisma:** A next-generation ORM for Node.js and TypeScript.
*   **MongoDB:** A cross-platform document-oriented database program.

## Getting Started

These instructions will get you a copy of the backend up and running on your local machine for development and testing purposes.

### Prerequisites

*   Node.js
*   npm
*   Prisma
*   MongoDB

### Installation

1.  Clone the repo
    ```sh
    git clone https://github.com/JrUchsas/CSE470_Project_GetParked.git
    ```
2.  Navigate to the backend directory
    ```sh
    cd CSE470_Project_GetParked/backend
    ```
3.  Install NPM packages
    ```sh
    npm install
    ```
4.  Create a `.env` file and add your `DATABASE_URL`, `JWT_SECRET`, and `CRON_SECRET`.
    ```
    DATABASE_URL="your_mongodb_connection_string"
    JWT_SECRET="your_jwt_secret"
    CRON_SECRET="your_random_cron_secret"
    ```
5.  Set up the database and seed the default admin user (`admin@gmail.com` / `admin12345`)
    ```sh
    npx prisma db push
    npx prisma db seed
    ```
6.  Start the server
    ```sh
    npm start
    ```

## API Endpoints

The API endpoints are defined in the `routes` directory and mounted in `server.js`:

*   **`GET /api`**: Health check
*   **`authRoutes.js`**: `/api/auth` (`signup`, `login`, `forgot-password`, `reset-password`, `me`)
*   **`userRoutes.js`**: `/api/users`
*   **`vehicleRoutes.js`**: `/api/vehicles`
*   **`slotRoutes.js`**: `/api/slots` (bays, addresses, maintenance, favorites, scheduled & recurring bookings)
*   **`parkingRoutes.js`**: `/api/parking`
*   **`reservationHistoryRoutes.js`**: `/api/reservation-history`
*   **`paymentInvoiceRoutes.js`**: `/api/payment-invoices`
*   **`adminRoutes.js`**: `/api/admin` (`analytics`, `pricing`)
*   **`feedbackRoutes.js`**: `/api/feedback`
*   **`shareRoutes.js`**: `/api/share`
*   **`waitlistRoutes.js`**: `/api/waitlist`
*   **`POST /api/cron/overstay`**: Scheduled overstay & expired reservation cleanup (`Bearer <CRON_SECRET>`)