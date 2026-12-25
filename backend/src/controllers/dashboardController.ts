import type { NextFunction, Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { getDashboard as getDashboardService } from '../services/dashboardService'

export async function getDashboard(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const businessId = req.businessMember?.businessId
    if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 })
    res.json({ success: true, data: await getDashboardService(businessId) })
  } catch (error) {
    next(error)
  }
}
