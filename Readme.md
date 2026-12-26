# Final — Odoo × FLUX Lucknow Hackathon Project

A complete walkthrough of the project, from getting started and login to the available modules and development workflow.

## Project Overview

**Final — Odoo × FLUX Lucknow Hackathon Project** is a hackathon application built to demonstrate an end-to-end user and business workflow. It brings application access, user authentication, dashboard navigation, and core project operations together in one organized system.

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
