import dotenv from 'dotenv';

dotenv.config();

const fallback = (value, defaultValue) => (value === undefined || value === '' ? defaultValue : value);

const JWT_SECRET = fallback(process.env.JWT_SECRET, process.env.NODE_ENV === 'production' ? '' : 'opslog-dev-secret-do-not-use-in-production');

if (process.env.NODE_ENV === 'production' && JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production');
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(fallback(process.env.PORT, 5000)),
  mongoUri: fallback(process.env.MONGO_URI, 'mongodb://127.0.0.1:27017/opslog'),
  jwtSecret: JWT_SECRET,
  jwtExpiresIn: fallback(process.env.JWT_EXPIRES_IN, '12h'),
  jwtCookieName: fallback(process.env.JWT_COOKIE_NAME, 'opslog_token'),
  clientUrl: fallback(process.env.CLIENT_URL, 'http://localhost:5173'),
};
