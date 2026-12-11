import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { env } from '../config/env.js';
import { verifyToken } from '../utils/token.js';

export const requireAuth = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[env.jwtCookieName];
  if (!token) {
    throw new AppError('Authentication required', 401);
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new AppError('Session expired, please sign in again', 401);
    }
    throw new AppError('Invalid session', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError('Invalid session', 401);
  }

  req.user = user;
  next();
});
