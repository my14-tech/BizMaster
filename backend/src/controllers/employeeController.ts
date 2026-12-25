import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import {
  createEmployee as createEmployeeService,
  getEmployee as getEmployeeService,
  listAttendance as listAttendanceService,
  listEmployees as listEmployeesService,
  listLeaves as listLeavesService,
  listSalaryPayments as listSalaryPaymentsService,
  recordAttendance as recordAttendanceService,
  recordSalaryPayment as recordSalaryPaymentService,
  requestLeave as requestLeaveService,
  updateEmployee as updateEmployeeService,
  updateLeaveStatus as updateLeaveStatusService,
} from '../services/employeeService';
import {
  attendanceSchema,
  createEmployeeSchema,
  employeeIdSchema,
  leaveSchema,
  listEmployeesQuerySchema,
  recordIdSchema,
  salaryPaymentSchema,
  updateEmployeeSchema,
  updateLeaveSchema,
} from '../validators/employee';

function getBusinessId(req: AuthRequest) {
  const businessId = req.businessMember?.businessId;
  if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 });
  return businessId;
}

function getParam(req: AuthRequest, key: string, schema = employeeIdSchema) {
  const value = req.params[key];
  return schema.parse(Array.isArray(value) ? value[0] : value);
}

export async function listEmployees(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      data: await listEmployeesService(
        getBusinessId(req),
        listEmployeesQuerySchema.parse(req.query),
      ),
    });
  } catch (error) { next(error); }
}

export async function getEmployee(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      data: await getEmployeeService(getBusinessId(req), getParam(req, 'employeeId')),
    });
  } catch (error) { next(error); }
}

export async function createEmployee(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.status(201).json({
      success: true,
      data: await createEmployeeService(
        getBusinessId(req),
        createEmployeeSchema.parse(req.body),
      ),
    });
  } catch (error) { next(error); }
}

export async function updateEmployee(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      data: await updateEmployeeService(
        getBusinessId(req),
        getParam(req, 'employeeId'),
        updateEmployeeSchema.parse(req.body),
      ),
    });
  } catch (error) { next(error); }
}

export async function listAttendance(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      data: await listAttendanceService(getBusinessId(req), getParam(req, 'employeeId')),
    });
  } catch (error) { next(error); }
}

export async function recordAttendance(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.status(201).json({
      success: true,
      data: await recordAttendanceService(
        getBusinessId(req),
        getParam(req, 'employeeId'),
        attendanceSchema.parse(req.body),
      ),
    });
  } catch (error) { next(error); }
}

export async function listLeaves(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      data: await listLeavesService(getBusinessId(req), getParam(req, 'employeeId')),
    });
  } catch (error) { next(error); }
}

export async function requestLeave(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.status(201).json({
      success: true,
      data: await requestLeaveService(
        getBusinessId(req),
        getParam(req, 'employeeId'),
        leaveSchema.parse(req.body),
      ),
    });
  } catch (error) { next(error); }
}

export async function updateLeaveStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { status } = updateLeaveSchema.parse(req.body);
    res.json({
      success: true,
      data: await updateLeaveStatusService(
        getBusinessId(req),
        getParam(req, 'employeeId'),
        getParam(req, 'leaveId', recordIdSchema),
        status,
      ),
    });
  } catch (error) { next(error); }
}

export async function listSalaryPayments(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      data: await listSalaryPaymentsService(getBusinessId(req), getParam(req, 'employeeId')),
    });
  } catch (error) { next(error); }
}

export async function recordSalaryPayment(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.status(201).json({
      success: true,
      data: await recordSalaryPaymentService(
        getBusinessId(req),
        getParam(req, 'employeeId'),
        salaryPaymentSchema.parse(req.body),
      ),
    });
  } catch (error) { next(error); }
}
