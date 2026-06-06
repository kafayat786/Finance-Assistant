import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

// Single shared Gemini client + helpers for retrying transient failures and
// turning raw API errors into messages a user can actually understand.
export const ai = new GoogleGenAI({ apiKey: env.geminiKey });

// 5xx = Gemini busy/overloaded. These are worth a quick retry.
const TRANSIENT = new Set([500, 502, 503, 504]);

// 429 + "quota" = the daily/usage free-tier limit is exhausted. Retrying won't
// help (and just burns more attempts), so we treat it separately.
export function isQuota(e) {
  return e?.status === 429 && /quota|exceeded your current quota|billing/i.test(e?.message || '');
}

export function isTransient(e) {
  if (isQuota(e)) return false;
  return TRANSIENT.has(e?.status) || e?.status === 429 || /UNAVAILABLE|overloaded|high demand|try again/i.test(e?.message || '');
}

// generateContent with a few automatic retries on transient errors (small
// backoff). Quota / non-transient errors throw immediately.
export async function generate(params, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      return await ai.models.generateContent(params);
    } catch (e) {
      last = e;
      if (!isTransient(e) || i === tries - 1) throw e;
      await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    }
  }
  throw last;
}

// A short, human message for the frontend (no stack traces / internal codes).
export function friendlyAIError(e) {
  if (isQuota(e)) return "You've hit the free Gemini usage limit for now. The free tier resets daily — try again later, or enable billing on your API key for higher limits.";
  if (isTransient(e)) return 'The AI is busy right now (high demand). Please try again in a moment.';
  if (e?.status === 401 || e?.status === 403) return 'AI access is not configured correctly (check the API key).';
  if (e?.status === 400) return "The AI couldn't process that input. Try a different file or question.";
  return 'Something went wrong talking to the AI. Please try again.';
}
