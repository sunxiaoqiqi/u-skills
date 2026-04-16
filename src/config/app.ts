import dotenv from 'dotenv';

dotenv.config();

export const appConfig = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  apiKey: process.env.API_KEY || '',
  baseUrl: process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
};

export const cleanupConfig = {
  expireDays: parseInt(process.env.CLEANUP_EXPIRE_DAYS || '7', 10),
  maxStorageGB: parseInt(process.env.MAX_OUTPUT_STORAGE_GB || '10', 10),
};
