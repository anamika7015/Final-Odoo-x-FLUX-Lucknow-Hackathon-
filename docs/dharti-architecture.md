# Dharti Agri Rental — Architecture & Database Relationships

## High-Level System Architecture

- **Frontend (`frontend/`)**: React 18 + Vite + Tailwind CSS + Redux Toolkit + TanStack Query + React Router DOM + Axios + Socket.IO Client + React Leaflet + Recharts + Framer Motion + Sonner.
- **Backend (`backend/`)**: Node.js + Express.js + Mongoose + Socket.IO + node-cron + Multer + Cloudinary + Razorpay + Zod + Helmet + Express Rate Limit + Nodemailer.
- **Database**: MongoDB Atlas (with GeoJSON `2dsphere` indexes, unique sparse indexes, TTL retention on `locationHistory`, and atomic unit availability checks).

## MongoDB Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o| farmerProfiles : "has profile"
    users ||--o| ownerProfiles : "has business"
    users ||--o| operatorProfiles : "operates as"
    users ||--o{ refreshTokens : "holds"
    users ||--o{ notifications : "receives"
    users ||--o{ auditLogs : "performs"

    users ||--o{ farmerFields : "owns fields"
    users ||--o{ equipmentListings : "lists (ownerId)"
    equipmentCategories ||--o{ equipmentListings : "categorizes"
    equipmentListings ||--o{ equipmentUnits : "has physical units"

    users ||--o{ bookings : "books (farmerId)"
    users ||--o{ bookings : "fulfills (ownerId)"
    equipmentListings ||--o{ bookings : "reserved"
    equipmentUnits ||--o{ bookings : "assigned unit"
    farmerFields ||--o{ bookings : "service location"

    bookings ||--o{ payments : "paid by"
    bookings ||--o| depositTransactions : "deposit settled"
    bookings ||--o{ operatorAssignments : "assigns operator"
    bookings ||--o{ jobLogs : "records work"
    bookings ||--o{ locationHistory : "tracks GPS"
    bookings ||--o{ fuelLogs : "consumes fuel"

    equipmentUnits ||--o{ maintenanceRecords : "serviced"
    equipmentUnits ||--o{ expenses : "incurs cost"
    users ||--o{ spareParts : "manages inventory"
```

## Security Controls

1. Google ID token verification via `google-auth-library` on backend.
2. Short-lived JWT access tokens + rotating HttpOnly refresh cookies (`dar_refresh_token`) stored as SHA-256 hashes.
3. Bcrypt password hashing for provisioned Super Admin, Operator, and demo accounts.
4. AES-256-GCM encryption at rest for payout account numbers; masked values returned to authorized views.
5. Multer magic-byte content validation + max 4 equipment image limit.
6. Razorpay HMAC-SHA256 payment & webhook signature verification with idempotency keys.
7. Socket.IO JWT handshake auth + booking-level room authorization.
8. NoSQL operator stripping (`sanitizeRequest`), Helmet headers, strict CORS, and rate limiting.

## Foreground GPS Limitation

Live tracking uses the browser's `navigator.geolocation.watchPosition()` API. It requires an active foreground browser tab, location permission, and connectivity. Background 24/7 tracking requires a dedicated mobile app or GPS hardware tracker.
