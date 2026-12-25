import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import { getBusinessSettings, updateBusinessSettings } from '../services/settingsService';
import { updateBusinessSettingsSchema } from '../validators/settings';

function getBusinessId(req: AuthRequest) {
  const businessId = req.businessMember?.businessId;
  if (!businessId) throw Object.assign(new Error('Business membership is required'), { status: 403 });
  return businessId;
}

export async function readSettings(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.json({ success: true, data: await getBusinessSettings(getBusinessId(req)) });
  } catch (error) {
    next(error);
  }
}

export async function saveSettings(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const input = updateBusinessSettingsSchema.parse(req.body);
    res.json({ success: true, data: await updateBusinessSettings(getBusinessId(req), input) });
  } catch (error) {
    next(error);
  }
}
