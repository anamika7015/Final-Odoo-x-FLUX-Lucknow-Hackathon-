# Final - Odoo × FLUX Lucknow Hackathon Project

A complete walkthrough of the project, from getting started and login to the available modules and development workflow.

## Project Overview

**Final - Odoo × FLUX Lucknow Hackathon Project** is a hackathon application built to demonstrate an end-to-end user and business workflow. It brings application access, user authentication, dashboard navigation, and core project operations together in one organized system.

> **Note:** Update the environment variables, credentials, and module names below to match the final implementation before deployment.

## Key Features

- Secure user registration and login
- Role-based access to application features
- Dashboard for viewing project data and recent activity
- Organized navigation across main modules
- Responsive interface for desktop and mobile devices
- Create, view, update, and manage application records
- Clear success, validation, and error feedback
- Environment-based configuration for local and deployed use

## Application Flow

### 1. Registration

1. Open the application URL.
2. Select **Sign Up** or **Register**.
3. Enter the required name, email, and password details.
4. Submit the form to create an account.
5. You will be redirected to login or automatically signed in.

### 2. Login

1. Open the **Login** page.
2. Enter your registered email and password.
3. Submit the form.
4. After successful authentication, the application opens the dashboard.
5. Invalid credentials or inactive accounts show an appropriate error message.

### 3. Dashboard

The dashboard is the main entry point after login. It provides navigation to project modules, a summary of available records, and access to authenticated user actions.

### 4. Core Operations

Users can navigate through the application modules, add or update records, review details, and manage data according to their assigned permissions.

### 5. Logout

Use the logout action in the navigation or profile menu to end the session. Protected pages should require login again after logout.

## Permissions

Typical project permissions may include:

| Role | Access |
| --- | --- |
| Visitor | Registration and login pages |
| User | Dashboard and permitted project operations |
| Admin | User, configuration, and system-level management |

Exact permissions depend on the role and authorization logic implemented in the source code.

## Tech Stack

The final stack can be added here based on the repository implementation. A typical setup may include:

- Frontend: HTML, CSS, JavaScript, React, or another UI framework
- Backend: Django/Odoo, Node.js, or another server framework
- Database: PostgreSQL, MySQL, MongoDB, or SQLite
- Authentication: Session-based or token-based authentication
- Development tools: Git and a package/build manager

## Project Structure

```text
project-root/
├── frontend/       # User interface and client-side logic
├── backend/        # API, authentication, and business logic
├── database/       # Database scripts or migration files
├── public/         # Static assets
├── tests/          # Automated test files
├── .env.example    # Example environment variables
└── README.md       # Project documentation
```

Actual directories may differ depending on the framework used.

## Getting Started

### Prerequisites

- Git
- A supported Node.js, Python, or Odoo environment
- A compatible database
- A package manager supported by the project

### Clone the Repository

```bash
git clone <repository-url>
cd Final-Odoo-x-FLUX-Lucknow-Hackathon-
```

### Configuration

Create an environment file from the example provided in the project:

```bash
cp .env.example .env
```

Configure database credentials, server host/port, authentication secrets, and other application settings in `.env` or the framework's configuration file.

### Install Dependencies

Use the package manager and framework commands used by this repository. Common examples include:

```bash
npm install
# or
pip install -r requirements.txt
```

### Run the Application

```bash
npm run dev
# or
python manage.py runserver
# or
odoo-bin -c odoo.conf
```

Then open the local URL printed by the application, normally on `http://localhost:3000`, `http://localhost:8000`, or `http://localhost:8069`.

## Environment Variables

Example variable names:

```env
APP_URL=http://localhost
PORT=3000
DATABASE_URL=<database-connection-string>
JWT_SECRET=<your-secret-key>
```

Never commit real passwords, private keys, or production credentials.

## Testing

Run the project's test command after installing dependencies:

```bash
npm test
# or
pytest
# or
python manage.py test
```

## API and Data

If the project exposes APIs, document the endpoint, method, authentication requirement, request body, and response format for every route. This should include at least:

- Authentication endpoints
- User or profile endpoints
- Core business/module endpoints
- Create, read, update, and delete operations
- Validation and error responses

## Security

- Store passwords using a secure hashing mechanism
- Validate and sanitize all user input
- Protect protected routes on both frontend and backend
- Use secure, HTTP-only cookies or well-protected tokens
- Restrict actions using server-side authorization
- Keep secrets outside source control
- Use HTTPS for deployed applications

## Deployment

1. Build the frontend and/or prepare the backend release.
2. Set production environment variables.
3. Create and migrate the production database.
4. Configure HTTPS and domain routing.
5. Run database backups and health checks.
6. Deploy the application and verify login, navigation, and core operations.

### Backend on Vercel

For a separate backend Vercel project, set the project Root Directory to `backend`. Configure the production variables listed in `backend/.env.example`, including MongoDB URI and JWT secrets, then redeploy. The Vercel function connects to MongoDB on demand. Socket.IO and the in-process scheduler require a persistent Node server and are not started by that function entrypoint.

### Transactional email with Resend

Set `RESEND_API_KEY` and `EMAIL_FROM` in the backend deployment environment. Verify the sender domain in Resend before using a production sender address. Resend's testing sender can be restricted to permitted recipients until domain verification. Email delivery failures are logged and do not fail the related application operation. Existing SMTP configuration remains the fallback when `RESEND_API_KEY` is unset.

AI credentials must remain server-side. Do not place provider keys in frontend `VITE_` variables.

DHARTI AI can be enabled with backend `AI_PROVIDER=gemini` or `AI_PROVIDER=openai`, plus the matching `AI_API_KEY` and `AI_MODEL`. The assistant is rate-limited and only answers product guidance; it does not query private records or perform writes. Without these three settings the chat returns a clear not-configured response.

## Contribution

1. Fork or create a branch from the main repository.
2. Create a focused feature or bug-fix branch.
3. Make and test your changes.
4. Commit with a clear message.
5. Open a pull request describing the update.

## Troubleshooting

- **Application will not start:** Check runtime versions and dependency installation.
- **Database connection fails:** Verify the database URL and service status.
- **Login fails:** Check credentials, authentication configuration, and backend logs.
- **Page is not accessible:** Confirm the route and the user's assigned role.
- **Environment changes are ignored:** Restart the server after updating `.env`.

## License

Add your project's license information here.

## Hackathon Team

Add participant names, roles, and contribution details here.
# 🌾 Dharti Agri Rental

### Smart Agricultural Equipment Rental & Management Platform

**Making agricultural machinery accessible, affordable and easy to manage.**

Dharti Agri Rental is a full-stack agricultural equipment rental management platform developed to simplify the process of renting, managing and operating agricultural machinery.

The platform connects farmers, equipment rental owners, operators and administrators through a unified digital ecosystem. It eliminates manual booking processes, reduces double bookings, simplifies operator coordination and provides transparent payment and equipment management.

---

## 🏆 Hackathon Details

| Details | Information |
|---|---|
| Hackathon | Odoo X FLUX Lucknow Hackathon |
| Round | Final Round |
| Team Number | 38 |
| Team Leader | Anamika Pandey |
| Team Member | Shivanand Kumar |
| Project Name | Dharti Agri Rental |
| Project Category | Agriculture Technology |
| Project Type | Full-Stack Web Application |

---

## 📌 Problem Statement

Agricultural machinery such as tractors, harvesters, rotavators and seed drills is expensive. Purchasing equipment is not financially practical for every farmer, especially when machinery is required seasonally.

However, traditional equipment rental businesses often depend on phone calls, handwritten registers and spreadsheets.

This creates several challenges:

- Difficulty finding available agricultural equipment.
- Double bookings and scheduling conflicts.
- Manual booking and payment management.
- Poor coordination between owners and operators.
- Lack of transparent rental pricing.
- Difficulty tracking equipment availability.
- Inefficient maintenance management.
- Lack of centralized business records.

Dharti Agri Rental solves these challenges by digitizing the complete agricultural equipment rental lifecycle.

---

## 💡 Our Solution

Dharti Agri Rental provides a centralized digital platform where farmers can discover and rent agricultural machinery while rental owners can efficiently manage their equipment, bookings, operators and business operations.

Unlike a traditional rental marketplace, our platform focuses on the complete rental management ecosystem, from equipment discovery to payment and maintenance.

---

## ✨ Core Features

### 1. Farmer Dashboard

- Farmer registration and authentication.
- Personalized profile management.
- Browse agricultural equipment.
- Search and filter equipment.
- Check equipment availability.
- View rental pricing.
- Request equipment bookings.
- Track booking status.
- Online payment support.
- Booking history.
- Real-time notifications.

### 2. Equipment Owner Dashboard

- Business profile management.
- Add, edit and manage equipment.
- Equipment image uploads.
- Equipment category management.
- Rental pricing configuration.
- Equipment availability management.
- Accept or reject booking requests.
- Operator management.
- Equipment maintenance scheduling.
- Revenue and booking analytics.

### 3. Operator Dashboard

- View assigned jobs.
- Access equipment and booking information.
- Manage job status.
- View upcoming work.
- Receive operational notifications.
- Update work completion status.

### 4. Admin Dashboard

- Centralized platform management.
- User management.
- Equipment owner verification.
- Equipment approval and rejection.
- Booking monitoring.
- Equipment category management.
- Payment monitoring.
- Dispute management.
- Platform analytics and reports.
- Notification management.

### 5. Agricultural Equipment Marketplace

- Public equipment marketplace.
- Category-based equipment discovery.
- Search and filtering.
- Equipment specifications.
- Transparent rental pricing.
- Equipment image gallery.
- Availability information.
- Responsive browsing experience.

### 6. Booking Management System

- Equipment availability checking.
- Double-booking prevention.
- Booking approval workflow.
- Booking cancellation.
- Operator assignment.
- Booking status tracking.
- Rental completion management.
- Booking history.

### 7. Online Payment Integration

- Razorpay payment gateway.
- Secure online payments.
- Payment verification.
- Transaction history.
- Payment status tracking.
- Refund management support.

### 8. Real-Time Notifications

- Real-time booking updates.
- Equipment approval notifications.
- Payment notifications.
- Operator assignment alerts.
- In-app notifications.
- Email notifications.

### 9. Equipment Maintenance Management

- Maintenance scheduling.
- Equipment status monitoring.
- Service history.
- Maintenance reminders.
- Equipment availability updates.

### 10. Dharti AI Assistant

Dharti AI is an integrated AI-powered assistant designed to simplify platform operations.

Its capabilities include:

- Platform-related assistance.
- Farmer profile setup.
- Equipment owner profile setup.
- Guided equipment listing.
- Structured equipment detail collection.
- Assistance with equipment image uploads.
- Booking-related guidance.
- Role-based support for farmers, owners, operators and administrators.

### 11. Analytics and Reporting

- Total bookings.
- Revenue statistics.
- Equipment utilization.
- Active equipment monitoring.
- Booking trends.
- Operational performance.

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| React.js | User interface development |
| Vite | Frontend development and build tooling |
| JavaScript | Application programming |
| Tailwind CSS | Responsive styling |
| shadcn/ui | Reusable UI components |
| React Router DOM | Client-side routing |
| React Hook Form | Form management |
| Zod | Schema validation |
| TanStack React Query | Server-state management and caching |
| Axios | API communication |
| React Icons | Interface icons |
| Lucide React | Modern iconography |
| GSAP | Animations |
| Three.js | Interactive 3D visualizations |
| Framer Motion | UI transitions |
| Recharts | Analytics and charts |
| Sonner | Toast notifications |
| Socket.IO Client | Real-time communication |

### Backend

| Technology | Purpose |
|---|---|
| Node.js | Server-side runtime |
| Express.js | REST API development |
| MongoDB Atlas | Cloud database |
| Mongoose | Database modeling and validation |
| JWT | Authentication and authorization |
| Google OAuth | Social authentication |
| Socket.IO | Real-time communication |
| Node Cron | Automated scheduled tasks |

### Third-Party Services

| Service | Purpose |
|---|---|
| Cloudinary | Image upload and management |
| Razorpay | Online payment processing |
| Resend | Transactional email notifications |
| Google OAuth | Google-based authentication |
| AI Provider API | Dharti AI assistant |

---

## 🏗️ System Architecture

```text id="caw5h1"
                 +------------------------+
                 |       Frontend         |
                 |  React.js + Vite       |
                 +-----------+------------+
                             |
                          REST API
                             |
                 +-----------v------------+
                 |       Backend          |
                 |   Node.js + Express    |
                 +-----------+------------+
                             |
          +------------------+------------------+
          |                  |                  |
 +--------v-------+  +-------v-------+  +-------v-------+
 | MongoDB Atlas  |  |  Cloudinary   |  |   Razorpay    |
 |    Database    |  | Image Storage |  |   Payments    |
 +----------------+  +---------------+  +---------------+
          |                  |                  |
 +--------v-------+  +-------v-------+  +-------v-------+
 |   Socket.IO    |  |    Resend     |  |  Dharti AI    |
 | Real-time Data |  |    Emails     |  |  Assistant    |
 +----------------+  +---------------+  +---------------+
```

---

## 🔄 Application Workflow

1. Equipment owners register and create their business profiles.
2. Owners list agricultural equipment with pricing, specifications and images.
3. Farmers browse and search for available equipment.
4. Farmers submit equipment rental requests.
5. Equipment owners review and approve bookings.
6. Operators are assigned to the required jobs.
7. Farmers complete rental payments.
8. Equipment is rented and work is performed.
9. Booking and payment records are updated.
10. Equipment becomes available for future rentals.

---

## 📂 Project Structure

```text id="1sx8o5"
Dharti-Agri-Rental/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── context/
│   │   ├── routes/
│   │   ├── lib/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middlewares/
│   ├── services/
│   ├── utils/
│   ├── jobs/
│   ├── server.js
│   ├── .env
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

Make sure the following are installed:

- Node.js
- npm
- Git
- MongoDB Atlas account
- Cloudinary account
- Razorpay account
- Google Cloud Console account
- Resend account
- Supported AI provider account

### 1. Clone the Repository

```bash id="6o0eon"
git clone https://github.com/shivanand91/YOUR_REPOSITORY_NAME.git
cd YOUR_REPOSITORY_NAME
```

### 2. Backend Setup

Navigate to the backend directory:

```bash id="d54m2f"
cd backend
```

Install dependencies:

```bash id="guhw4c"
npm install
```

Create an environment file:

```bash id="ib05vp"
cp .env.example .env
```

Configure your environment variables.

Start the backend server:

```bash id="twz3d9"
npm run dev
```

Backend runs at:

```text id="6bgsvf"
http://localhost:5000
```

### 3. Frontend Setup

Open a new terminal and navigate to the frontend directory:

```bash id="41hngl"
cd frontend
```

Install dependencies:

```bash id="qpnjwf"
npm install
```

Create the frontend environment file:

```bash id="xiw8i6"
cp .env.example .env
```

Start the frontend development server:

```bash id="64m67x"
npm run dev
```

Frontend runs at:

```text id="6c4pgl"
http://localhost:5173
```

---

## 🔐 Environment Variables

### Backend Configuration

Create a `.env` file inside the backend directory.

```env id="5c5k0h"
NODE_ENV=development
PORT=5000

MONGODB_URI=your_mongodb_connection_string

CLIENT_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173

JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

GOOGLE_CLIENT_ID=your_google_client_id

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

RAZORPAY_KEY_ID=your_razorpay_key
RAZORPAY_KEY_SECRET=your_razorpay_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=your_verified_sender_email

AI_PROVIDER=your_ai_provider
AI_API_KEY=your_ai_api_key
AI_MODEL=your_ai_model

DATA_ENCRYPTION_KEY=your_secure_encryption_key

MAX_EQUIPMENT_IMAGES=4
MAX_IMAGE_SIZE_MB=5
BOOKING_HOLD_MINUTES=15
HOURLY_REMINDER_MINUTES=30
ENABLE_CRON=true
ALLOW_LOCAL_ADMIN_SEED=false
```

### Frontend Configuration

Create a `.env` file inside the frontend directory.

```env id="hq6zq4"
VITE_API_URL=http://localhost:5000/api
VITE_GOOGLE_CLIENT_ID=your_google_client_id
VITE_RAZORPAY_KEY_ID=your_razorpay_key
```

**Security Note:** Never commit actual API keys, passwords, database credentials or `.env` files to GitHub.

---

## 🔌 API Modules

| Module | Endpoint |
|---|---|
| Authentication | `/api/auth` |
| User Management | `/api/users` |
| Farmer Management | `/api/farmers` |
| Owner Management | `/api/owners` |
| Equipment | `/api/equipment` |
| Categories | `/api/categories` |
| Bookings | `/api/bookings` |
| Payments | `/api/payments` |
| Notifications | `/api/notifications` |
| Operator Management | `/api/operators` |
| Maintenance | `/api/maintenance` |
| Administration | `/api/admin` |
| Dharti AI | `/api/ai` |

---

## 💻 Implementation Highlights

### Authentication & Authorization

- JWT-based authentication.
- Secure access and refresh tokens.
- Role-based access control.
- Google OAuth authentication.
- Protected frontend routes.
- Secure backend middleware.

### Database Management

- MongoDB Atlas cloud database.
- Mongoose schema validation.
- User and equipment relationships.
- Booking and payment records.
- Equipment availability management.
- Database indexing for optimized queries.

### Image Management

- Cloudinary integration.
- Multiple equipment image uploads.
- Image size and file validation.
- Optimized image delivery.

### Real-Time Communication

- Socket.IO integration.
- Real-time booking updates.
- Instant notifications.
- Operator assignment updates.

### Security

- Environment-based secret management.
- Input validation and sanitization.
- Protected API endpoints.
- Role-based permissions.
- Secure payment verification.
- CORS configuration.
- Rate limiting.

### Performance Optimization

- Route-level code splitting.
- Lazy loading.
- React Query caching.
- Optimized API requests.
- Cloudinary image optimization.
- Responsive layouts.
- Production build optimization.

---

## 📦 Production Build

### Build Frontend

```bash id="8zwivd"
cd frontend
npm run build
```

Preview the production build:

```bash id="d60g2u"
npm run preview
```

### Start Backend in Production

```bash id="am5a22"
cd backend
npm start
```

---

## 🎯 Future Scope

- Android and iOS mobile applications.
- Multilingual support for Indian farmers.
- Voice-based AI assistant.
- GPS-based equipment tracking.
- AI-based equipment recommendations.
- Weather-based agricultural recommendations.
- Predictive equipment maintenance.
- Demand-based equipment scheduling.
- Offline-friendly access.
- Digital rental agreements.
- Advanced agricultural business analytics.

---

## 🌱 Vision

Our vision is to make agricultural machinery accessible to every farmer through technology while empowering equipment owners to manage their rental businesses efficiently.

Dharti Agri Rental aims to bridge the gap between agriculture and technology by creating a transparent, reliable and scalable digital rental ecosystem.

---

## 👥 Meet Our Team

### Team 30 - Odoo X FLUX Lucknow Hackathon Final Round

| Name | Role |
|---|---|
| Anamika Pandey | Team Leader |
| Shivanand Kumar | Team Member |

---

## ❤️ Built With Passion

Built by **Team 38 - Anamika Pandey and Shivanand Kumar** for the Odoo X FLUX Lucknow Hackathon Final Round.

**Dharti Agri Rental - Empowering Farmers Through Technology.**