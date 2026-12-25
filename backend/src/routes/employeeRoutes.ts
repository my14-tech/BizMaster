import { Router } from 'express';
import {
  createEmployee,
  getEmployee,
  listAttendance,
  listEmployees,
  listLeaves,
  listSalaryPayments,
  recordAttendance,
  recordSalaryPayment,
  requestLeave,
  updateEmployee,
  updateLeaveStatus,
} from '../controllers/employeeController';
import { authenticate, requirePermission } from '../middleware/auth';

export const employeeRoutes = Router({ mergeParams: true });

employeeRoutes.use(authenticate);
employeeRoutes.get('/', requirePermission('employees:read'), listEmployees);
employeeRoutes.post('/', requirePermission('employees:write'), createEmployee);
employeeRoutes.get('/:employeeId', requirePermission('employees:read'), getEmployee);
employeeRoutes.patch('/:employeeId', requirePermission('employees:write'), updateEmployee);
employeeRoutes.get('/:employeeId/attendance', requirePermission('attendance:read'), listAttendance);
employeeRoutes.post('/:employeeId/attendance', requirePermission('attendance:write'), recordAttendance);
employeeRoutes.get('/:employeeId/leaves', requirePermission('attendance:read'), listLeaves);
employeeRoutes.post('/:employeeId/leaves', requirePermission('attendance:write'), requestLeave);
employeeRoutes.patch('/:employeeId/leaves/:leaveId', requirePermission('attendance:write'), updateLeaveStatus);
employeeRoutes.get('/:employeeId/salaries', requirePermission('employees:read'), listSalaryPayments);
employeeRoutes.post('/:employeeId/salaries', requirePermission('payroll:write'), recordSalaryPayment);
