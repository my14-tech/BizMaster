import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma';

function signAccessToken(userId: string, email: string) {
  return jwt.sign(
    { userId, email },
    process.env.JWT_ACCESS_SECRET as string,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
  );
}

function signRefreshToken(userId: string) {
  return jwt.sign(
    { userId },
    process.env.JWT_REFRESH_SECRET as string,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
  );
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  business: {
    name: string;
    category: string;
    ownerName: string;
    phone: string;
    email: string;
    address: string;
    gstin?: string;
  };
}) {
  const existingUser = await prisma.user.findUnique({ where: { email: input.email } });
  if (existingUser) {
    const error = new Error('An account with this email already exists');
    Object.assign(error, { status: 409 });
    throw error;
  }

  if (input.business.gstin) {
    const existingBusiness = await prisma.business.findUnique({
      where: { gstin: input.business.gstin },
    });
    if (existingBusiness) {
      const error = new Error('A business with this GSTIN already exists');
      Object.assign(error, { status: 409 });
      throw error;
    }
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash,
      },
    });

    const ownerRole = await tx.role.upsert({
      where: { name: 'OWNER' },
      update: {},
      create: { name: 'OWNER', description: 'Full access to the business' },
    });

    const business = await tx.business.create({
      data: {
        ...input.business,
        gstin: input.business.gstin || null,
        settings: { create: {} },
      },
    });

    await tx.businessMember.create({
      data: { businessId: business.id, userId: user.id, roleId: ownerRole.id },
    });

    await tx.auditLog.create({
      data: {
        businessId: business.id,
        userId: user.id,
        action: 'CREATE',
        entityType: 'Business',
        entityId: business.id,
        newValues: { name: business.name, category: business.category },
      },
    });

    return { user, business };
  });

  return {
    user: { id: result.user.id, name: result.user.name, email: result.user.email },
    business: result.business,
    accessToken: signAccessToken(result.user.id, result.user.email),
    refreshToken: signRefreshToken(result.user.id),
  };
}

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      memberships: {
        where: { status: 'ACTIVE' },
        include: { business: true, role: true },
      },
    },
  });

  if (!user || !user.isActive) {
    const error = new Error('Invalid email or password');
    Object.assign(error, { status: 401 });
    throw error;
  }

  if (!(await bcrypt.compare(password, user.passwordHash))) {
    const error = new Error('Invalid email or password');
    Object.assign(error, { status: 401 });
    throw error;
  }

  return {
    user: { id: user.id, name: user.name, email: user.email },
    businesses: user.memberships.map((membership) => ({
      id: membership.business.id,
      name: membership.business.name,
      role: membership.role.name,
    })),
    accessToken: signAccessToken(user.id, user.email),
    refreshToken: signRefreshToken(user.id),
  };
}

export async function refreshSession(refreshToken: string) {
  const payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET as string) as {
    userId: string;
  };
  const user = await prisma.user.findUnique({ where: { id: payload.userId } });
  if (!user || !user.isActive) {
    const error = new Error('Invalid refresh token');
    Object.assign(error, { status: 401 });
    throw error;
  }
  return {
    accessToken: signAccessToken(user.id, user.email),
    refreshToken: signRefreshToken(user.id),
  };
}
