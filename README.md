# Business Master

Business Master is a full-stack business management platform for small businesses.

## Structure

- `frontend/` - React, TypeScript, Vite and Tailwind CSS application
- `backend/` - Express, TypeScript, Prisma and PostgreSQL API
- `backend/prisma/schema.prisma` - Database models and relationships

## Requirements

- Node.js 20 or newer
- PostgreSQL 14 or newer

## Setup

1. Install dependencies:

   ```powershell
   npm --prefix frontend install
   npm --prefix backend install
   ```

2. Create a PostgreSQL database named `bizmanager`.

3. Configure the backend:

   ```powershell
   Copy-Item backend/.env.example backend/.env
   ```

   Update `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and JWT secrets in `backend/.env`.
   For a local PostgreSQL setup, both database URLs can use the same local connection string.

4. Generate Prisma Client and run migrations:

   ```powershell
   npm --prefix backend run prisma:generate
   npm --prefix backend run prisma:migrate
   ```

5. Start both applications:

   ```powershell
   npm run backend
   npm run frontend
   ```

Frontend: `http://127.0.0.1:5174`

Backend: `http://localhost:5000`

Health check: `http://localhost:5000/health`

## Implemented

- JWT registration and login
- Refresh-token cookie support
- Password hashing with bcrypt
- Business registration
- Owner role and business membership
- Business-scoped protected API middleware
- Permission-ready role model
- Audit logging foundation
- Protected React routes
- Responsive dashboard shell
- Login and registration interfaces
- Product catalogue and stock adjustments
- Business-scoped customer directory with search, pagination and CRUD
- Business-scoped income and expense transactions with date/category/type filters,
  sorting, pagination, customer linking and database-derived totals
- Supplier directory management
- Supplier purchase history with product and quantity snapshots
- Invoice creation, payment history and atomic stock deduction
- Invoice-backed receivables with partial/full payments and due statuses
- Purchase-backed payables with partial/full payments and atomic stock intake
- Database-derived overdue and upcoming payment reminders
- Employee management, attendance, leave requests and salary payments
- Business settings and database-derived currency display across financial screens
- Database-derived dashboard, sales, expense, profit and inventory reports
- CSV report export and invoice printing

## Screenshots

### Dashboard
![Business Dashboard](screenshots/dashboard.png)

### Authentication
![Login Page](screenshots/login.png)

### Product Management
![Product Catalogue](screenshots/products.png)

### Inventory Management
![Inventory Management](screenshots/inventory.png)

### Customer Management
![Customer Directory](screenshots/customers.png)

### Transactions
![Income and Expense Transactions](screenshots/transactions.png)

### Invoice Management
![Invoice Management](screenshots/invoices.png)

### Reports and Analytics
![Business Reports](screenshots/reports.png)

### Customer API

All customer routes require a valid access token and active membership in the business:

- `GET /api/v1/businesses/:businessId/customers` — search and paginate (`search`, `page`, `pageSize`)
- `POST /api/v1/businesses/:businessId/customers` — create
- `GET /api/v1/businesses/:businessId/customers/:customerId` — read
- `PATCH /api/v1/businesses/:businessId/customers/:customerId` — update
- `DELETE /api/v1/businesses/:businessId/customers/:customerId` — delete; linked manual transactions are retained without their customer link

### Transaction API

- `GET /api/v1/businesses/:businessId/transactions` — filter by `search`, `type`,
  `category`, inclusive `from`/`to` dates; sort with `sortBy` and `sortOrder`; paginate
  with `page` and `pageSize`
- `POST /api/v1/businesses/:businessId/transactions` — record income or expense
- `GET /api/v1/businesses/:businessId/transactions/:transactionId` — read
- `PATCH /api/v1/businesses/:businessId/transactions/:transactionId` — update
- `DELETE /api/v1/businesses/:businessId/transactions/:transactionId` — delete

The expense screen uses the transaction API with `type=EXPENSE`. Request and response
bodies use JSON; transaction `type` is `INCOME` or `EXPENSE`, `amount` must be positive,
`category` is required, and `transactionDate` uses `YYYY-MM-DD`. An optional `customerId`
must belong to the same business.

### Additional business APIs

All routes below require authentication and the corresponding business permission:

- Suppliers: `GET/POST /api/v1/businesses/:businessId/suppliers`,
  `GET/PATCH/DELETE /api/v1/businesses/:businessId/suppliers/:supplierId`,
  `GET /api/v1/businesses/:businessId/suppliers/:supplierId/purchases`
- Invoices: `GET/POST /api/v1/businesses/:businessId/invoices`,
  `GET /api/v1/businesses/:businessId/invoices/:invoiceId`,
  `POST /api/v1/businesses/:businessId/invoices/:invoiceId/payments`
- Receivables: `GET /api/v1/businesses/:businessId/receivables`,
  `POST /api/v1/businesses/:businessId/receivables/:invoiceId/payments`
- Purchases/payables: `GET/POST /api/v1/businesses/:businessId/purchases`,
  `GET /api/v1/businesses/:businessId/purchases/:purchaseId`,
  `POST /api/v1/businesses/:businessId/purchases/:purchaseId/payments`
- Dashboard and due reminders: `GET /api/v1/businesses/:businessId/dashboard`
- Employees: `GET/POST /api/v1/businesses/:businessId/employees`,
  `GET/PATCH /api/v1/businesses/:businessId/employees/:employeeId`; employee-scoped
  attendance, leave and salary endpoints are under `/:employeeId/attendance`,
  `/:employeeId/leaves` and `/:employeeId/salaries`
- Reports: `GET /api/v1/businesses/:businessId/reports`
- Settings: `GET/PATCH /api/v1/businesses/:businessId/settings`

Invoice creation checks business ownership and stock, then creates the invoice, items,
initial payment and stock changes in one database transaction. Salary payments and
their expense transactions are also recorded atomically.

Run all Prisma migrations after configuring the database:

```powershell
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate
```

The migrations add business-scoped customer, transaction, supplier, invoice, employee,
attendance, leave, salary-payment and purchase/payable tables. Invoice and purchase
payments update outstanding balances transactionally. Currency selection changes
display formatting only; stored monetary values are not converted.
