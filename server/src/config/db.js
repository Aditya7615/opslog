import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDB = async (uri = env.mongoUri) => {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });
  return mongoose.connection;
};

export const disconnectDB = () => mongoose.disconnect();
