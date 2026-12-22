# NexusHub — Projects & Analytics Backend

REST API backend for the **Projects & Analytics Hub** platform (Advanced Frontend course), built with **NestJS 12**, **PostgreSQL**, **Prisma 7**, **JWT Authentication**, and **OpenAPI / Swagger**.

---

## Implemented Endpoints (Assignment 1)

Interactive API documentation is served at **`http://localhost:4000/api/docs`** (OpenAPI JSON at `/api/docs-json`).

| Module | Endpoints | Description |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | API and PostgreSQL (`SELECT 1`) connectivity check |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login` | Account registration & email/username login returning JWT + user profile |
| **Users** | `GET /api/users/me`, `PATCH /api/users/me`, `PATCH /api/users/me/settings`, `PATCH /api/users/me/password` | Authenticated user profile, workspace settings, unread count, password change |
| **Projects** | `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/:id` | CRUD for projects with computed task/budget/progress stats and auto-notifications |
| **Tasks** | `GET /api/tasks/ledger`, `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id` | Paginated & filterable CRUD + bulk ledger endpoint (`2,500+` records) for performance profiling |
| **Notifications** | `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`, `DELETE /api/notifications/:id` | User notification center with unread filtering and read state management |
| **Analytics** | `GET /api/analytics/dashboard` (`?projectId=`) | KPI summary, status/priority distributions, project budget comparisons, 14-day timeline, recent tasks |

---

## Prerequisites

- **Node.js** `>= 20` (tested on `v24.11.0`)
- **PostgreSQL** `>= 14` with a database named `projects-and-analytics`

---

## Installation & Execution

### 1. Clone and install dependencies
```bash
git clone https://github.com/Vintohlet/projects-and-analytics-backend.git
cd projects-and-analytics-backend
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and set your PostgreSQL credentials:
```bash
cp .env.example .env
```
Example `.env`:
```env
PORT=4000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:1234@localhost:5432/projects-and-analytics?schema=public"
JWT_SECRET="dev-jwt-secret-change-in-production"
JWT_EXPIRES_IN="7d"
CORS_ORIGINS="http://localhost:5173,http://localhost:3000"
```

### 3. Generate Prisma Client, run migrations, and seed demo data
```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

Seeded demo account (idempotent — safe to re-run):
- **Email:** `demo@nexus.dev` (username: `demo`)
- **Password:** `Password123!`
- **Seeded dataset:** 4 projects (`PRJ-WEB`, `PRJ-MOB`, `PRJ-DAT`, `PRJ-DSG`), 26 tasks across 14 days, and 6 notifications (4 unread).

### 4. Start the server
```bash
npm run start:dev
```
- API base URL: **`http://localhost:4000/api`**
- Swagger UI: **`http://localhost:4000/api/docs`**

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run start:dev` | Start NestJS in watch mode |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start:prod` | Run compiled production build (`node dist/main`) |
| `npm run lint` | Run `oxlint` across `src/` and `test/` |
| `npm test` | Run Vitest unit tests |
| `npm run prisma:generate` | Generate Prisma 7 Client |
| `npm run prisma:migrate` | Apply Prisma migrations (`prisma migrate dev`) |
| `npm run prisma:seed` | Seed demo user, projects, tasks, and notifications |
| `npm run prisma:seed:ledger` | Seed 2,500 realistic task ledger records for Assignment 2 profiling |
