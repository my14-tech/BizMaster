import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { authRoutes } from './routes/authRoutes';
import { dashboardRoutes } from './routes/dashboardRoutes';
import { businessRoutes } from './routes/businessRoutes';
import { customerRoutes } from './routes/customerRoutes';
import { employeeRoutes } from './routes/employeeRoutes';
import { invoiceRoutes } from './routes/invoiceRoutes';
import { purchaseRoutes } from './routes/purchaseRoutes';
import { receivableRoutes } from './routes/receivableRoutes';
import { productRoutes } from './routes/productRoutes';
import { reportRoutes } from './routes/reportRoutes';
import { supplierRoutes } from './routes/supplierRoutes';
import { transactionRoutes } from './routes/transactionRoutes';
import { settingsRoutes } from './routes/settingsRoutes';
import { errorHandler } from './middleware/error';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ?? 'http://127.0.0.1:5174',
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  }),
);

app.get('/health', (_req, res) => {
  res.json({ success: true, status: 'ok' });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/businesses/:businessId/customers', customerRoutes);
app.use('/api/v1/businesses/:businessId/dashboard', dashboardRoutes);
app.use('/api/v1/businesses/:businessId/employees', employeeRoutes);
app.use('/api/v1/businesses/:businessId/invoices', invoiceRoutes);
app.use('/api/v1/businesses/:businessId/products', productRoutes);
app.use('/api/v1/businesses/:businessId/purchases', purchaseRoutes);
app.use('/api/v1/businesses/:businessId/receivables', receivableRoutes);
app.use('/api/v1/businesses/:businessId/reports', reportRoutes);
app.use('/api/v1/businesses/:businessId/suppliers', supplierRoutes);
app.use('/api/v1/businesses/:businessId/transactions', transactionRoutes);
app.use('/api/v1/businesses/:businessId/settings', settingsRoutes);
app.use('/api/v1/businesses', businessRoutes);

app.use(errorHandler);

const port = Number(process.env.PORT ?? 5000);
app.listen(port, () => {
  console.log(`BizManager API listening on http://localhost:${port}`);
});
