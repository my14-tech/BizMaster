import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import { getBusinessReport } from '../services/reportService';
import { reportQuerySchema } from '../validators/report';

export async function readReport(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const businessId = req.businessMember?.businessId;
    if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 });
    const query = reportQuerySchema.parse(req.query);
    res.json({ success: true, data: await getBusinessReport(businessId, query) });
  } catch (error) {
    next(error);
  }
}
