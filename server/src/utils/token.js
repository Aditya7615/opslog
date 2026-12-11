import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const signToken = (userId) =>
  jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
    issuer: 'opslog',
  });

export const verifyToken = (token) =>
  jwt.verify(token, env.jwtSecret, { issuer: 'opslog' });

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: env.isProduction,
  path: '/',
  maxAge: 12 * 60 * 60 * 1000,
};
