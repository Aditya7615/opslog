import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signToken, cookieOptions } from '../utils/token.js';
import { env } from '../config/env.js';

const issueSession = (res, userId) => {
  const token = signToken(userId);
  res.cookie(env.jwtCookieName, token, cookieOptions);
};

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.exists({ email });
  if (existing) {
    throw new AppError('An account with that email already exists', 409);
  }

  const user = await User.create({ name, email, passwordHash: password });
  issueSession(res, user._id);

  res.status(201).json({ user: user.toSafeJSON() });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const matches = await user.comparePassword(password);
  if (!matches) {
    throw new AppError('Invalid email or password', 401);
  }

  issueSession(res, user._id);
  res.json({ user: user.toSafeJSON() });
});

export const logout = asyncHandler(async (req, res) => {
  const { maxAge, ...clearOptions } = cookieOptions;
  res.clearCookie(env.jwtCookieName, clearOptions);
  res.status(204).send();
});

export const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});
