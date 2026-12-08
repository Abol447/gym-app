import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 4000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'development-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  demoPhone: process.env.DEMO_PHONE || '09123456789',
  demoPassword: process.env.DEMO_PASSWORD || '12345678',
  sms: {
    apiKey: process.env.FARAZ_SMS_API_KEY || '',
    lineNumber: process.env.FARAZ_SMS_LINE_NUMBER || '50002178584000',
  },
  database: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    name: process.env.DB_NAME || 'gym_app',
    user: process.env.DB_USER || 'gym_user',
    password: process.env.DB_PASSWORD || '',
  },
};

