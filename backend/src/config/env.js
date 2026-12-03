import dotenv from 'dotenv';
dotenv.config();

const required = ['MONGO_URI', 'CLERK_SECRET_KEY', 'GEMINI_API_KEY'];
for (const key of required) {
  if (!process.env[key]) console.warn(`[env] Missing ${key} — some features will fail.`);
}

export const env = {
  port: process.env.PORT || 4000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI,
  geminiKey: process.env.GEMINI_API_KEY,
  models: {
    // All on Gemini's free tier. Cheap = routing + simple lookups,
    // smart = multi-step reasoning, vision = receipt extraction.
    cheap: process.env.MODEL_CHEAP || 'gemini-2.5-flash-lite',
    smart: process.env.MODEL_SMART || 'gemini-2.5-flash',
    vision: process.env.MODEL_VISION || 'gemini-2.5-flash',
    embedding: process.env.MODEL_EMBEDDING || 'gemini-embedding-001',
  },
};
