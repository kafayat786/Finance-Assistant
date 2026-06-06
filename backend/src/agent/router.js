import { env } from '../config/env.js';
import { generate } from './gemini.js';

// The router is the cost/latency lever. A single cheap classifier call decides
// how much effort a message deserves, so we don't run the smart model on
// "how much did I spend on coffee".
//
// Tiers:
//   simple  -> 1-2 deterministic tool calls, cheapest model. (lookups, budget)
//   complex -> multi-step reasoning over long history or judgement calls,
//              smarter model. (compare-over-time, cut-back advice, ambiguous,
//              unknown-merchant explanations)
const CLASSIFIER_PROMPT = `You are a fast router for a personal finance assistant.
Classify the user's latest message into exactly one tier. Reply with ONLY minified JSON.

simple: direct lookups answerable from the user's own data in 1-2 tool calls —
spending totals, biggest purchase, budget status, listing subscriptions, saving a fact.

complex: needs multi-step reasoning, comparison over long history, judgement,
explaining an unfamiliar merchant, cut-back advice, or the question is ambiguous.

Reply exactly: {"tier":"simple"} or {"tier":"complex"}`;

export async function classify(message) {
  try {
    const res = await generate({
      model: env.models.cheap,
      contents: message,
      config: { systemInstruction: CLASSIFIER_PROMPT, maxOutputTokens: 20, temperature: 0 },
    }, 2);
    const text = res.text || '{}';
    const parsed = JSON.parse(text.match(/\{.*\}/s)?.[0] || '{}');
    return { tier: parsed.tier === 'complex' ? 'complex' : 'simple' };
  } catch {
    // Fail safe toward the capable path so we never under-serve a request.
    return { tier: 'complex' };
  }
}
