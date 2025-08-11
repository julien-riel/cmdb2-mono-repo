import dotenv from 'dotenv';
import { logger } from './logger';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3000'),
  nodeEnv: process.env.NODE_ENV || 'development',
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    name: process.env.DB_NAME || 'cmdb',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    schema: process.env.DB_SCHEMA || 'cmdb',
  },
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
};

export { logger };
export { db } from './database';
export { migrationManager } from './migrations';
export { authConfig, validateAuthConfig } from './auth';
