import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma';

export interface AuthRequest extends Request {
  user?: { id: string; email: string };
  businessMember?: {
    id: string;
    businessId: string;
    role: { name: string };
  };
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : req.cookies?.accessToken;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET as string) as {
      userId: string;
      email: string;
    };
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid or inactive account' });
    }

    req.user = { id: user.id, email: user.email };
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired access token' });
  }
}

export function requirePermission(permission: string) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const businessId = req.params.businessId ?? req.headers['x-business-id'];

    if (!req.user || typeof businessId !== 'string') {
      return res.status(403).json({ success: false, message: 'Business context required' });
    }

    const membership = await prisma.businessMember.findUnique({
      where: { businessId_userId: { businessId, userId: req.user.id } },
      include: {
        role: {
          include: { permissions: { include: { permission: true } } },
        },
      },
    });

    if (!membership || membership.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: 'No active membership for this business' });
    }

    const allowed =
      membership.role.name === 'OWNER' ||
      membership.role.permissions.some(({ permission: item }) => item.key === permission);

    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Insufficient permission' });
    }

    req.businessMember = {
      id: membership.id,
      businessId: membership.businessId,
      role: { name: membership.role.name },
    };
    return next();
  };
}
