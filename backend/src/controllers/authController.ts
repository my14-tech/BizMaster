import { Request, Response, NextFunction } from 'express';
import { loginSchema, registerSchema } from '../validators/auth';
import { loginUser, refreshSession, registerUser } from '../services/authService';

function setRefreshCookie(res: Response, token: string) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input);
    setRefreshCookie(res, result.refreshToken);
    return res.status(201).json({
      success: true,
      data: {
        user: result.user,
        business: result.business,
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const input = loginSchema.parse(req.body);
    const result = await loginUser(input.email, input.password);
    setRefreshCookie(res, result.refreshToken);
    return res.json({
      success: true,
      data: {
        user: result.user,
        businesses: result.businesses,
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Refresh token missing' });
    }
    const result = await refreshSession(token);
    setRefreshCookie(res, result.refreshToken);
    return res.json({ success: true, data: { accessToken: result.accessToken } });
  } catch (error) {
    return next(error);
  }
}

export function logout(_req: Request, res: Response) {
  res.clearCookie('refreshToken');
  return res.json({ success: true, message: 'Logged out successfully' });
}
