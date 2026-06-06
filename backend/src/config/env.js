import dotenv from 'dotenv';
dotenv.config();

const required = ['MONGO_URI', 'CLERK_SECRET_KEY', 'ANTHROPIC_API_KEY'];
for (const key of required) {
  if (!process.env[key]) console.warn(`[env] Missing ${key} — some features will fail.`);
}

export const env = {
  port: process.env.PORT || 4000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI,
  anthropicKey: process.env.ANTHROPIC_API_KEY,
  models: {
    cheap: process.env.MODEL_CHEAP || 'claude-haiku-4-5-20251001',
    smart: process.env.MODEL_SMART || 'claude-sonnet-4-6',
    vision: process.env.MODEL_VISION || 'claude-sonnet-4-6',
  },
};
