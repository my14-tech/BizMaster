import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth';
import { prisma } from '../config/prisma';

export const businessRoutes = Router();

businessRoutes.use(authenticate);

businessRoutes.get('/', async (req: AuthRequest, res, next) => {
  try {
    const memberships = await prisma.businessMember.findMany({
      where: { userId: req.user!.id, status: 'ACTIVE' },
      include: { business: true, role: true },
      orderBy: { joinedAt: 'desc' },
    });

    return res.json({
      success: true,
      data: memberships.map((membership) => ({
        id: membership.business.id,
        name: membership.business.name,
        category: membership.business.category,
        logoUrl: membership.business.logoUrl,
        role: membership.role.name,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

businessRoutes.get('/:businessId', async (req: AuthRequest, res, next) => {
  try {
    const businessId = Array.isArray(req.params.businessId)
      ? req.params.businessId[0]
      : req.params.businessId;

    if (!businessId) {
      return res.status(400).json({ success: false, message: 'Business ID is required' });
    }

    const membership = await prisma.businessMember.findUnique({
      where: {
        businessId_userId: {
          businessId,
          userId: req.user!.id,
        },
      },
      include: {
        business: { include: { settings: true } },
        role: { include: { permissions: { include: { permission: true } } } },
      },
    });

    if (!membership || membership.status !== 'ACTIVE') {
      return res.status(404).json({ success: false, message: 'Business not found' });
    }

    return res.json({
      success: true,
      data: {
        business: membership.business,
        role: membership.role.name,
        permissions: membership.role.permissions.map((item) => item.permission.key),
      },
    });
  } catch (error) {
    return next(error);
  }
});
