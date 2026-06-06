import { env } from '../config/env.js';

// The router is the cost/latency lever. A single cheap classifier call decides
// how much effort a message deserves, so we don't run the smart model (or a
// web search) on "how much did I spend on coffee".
//
// Tiers:
//   simple  -> 1-2 deterministic tool calls, cheap model, no web. (lookups, budget)
//   complex -> multi-step reasoning, smart model, web search enabled. (compare,
//              unknown-charge lookup, cut-back advice, anything ambiguous)
const CLASSIFIER_PROMPT = `You are a fast router for a personal finance assistant.
Classify the user's latest message into exactly one tier and reply with ONLY minified JSON.

simple: direct lookups answerable from the user's own data with 1-2 tool calls —
spending totals, biggest purchase, budget status, listing subscriptions, saving a fact.

complex: needs multi-step reasoning, comparison over long history, judgement, web
lookup of an unknown merchant, cut-back advice, or the question is ambiguous.

Reply: {"tier":"simple"|"complex","needsWeb":boolean}`;

export async function classify(client, message) {
  try {
    const res = await client.messages.create({
      model: env.models.cheap,
      max_tokens: 30,
      system: CLASSIFIER_PROMPT,
      messages: [{ role: 'user', content: message }],
    });
    const text = res.content.find((c) => c.type === 'text')?.text || '{}';
    const parsed = JSON.parse(text.match(/\{.*\}/s)?.[0] || '{}');
    const tier = parsed.tier === 'complex' ? 'complex' : 'simple';
    return { tier, needsWeb: tier === 'complex' && parsed.needsWeb !== false ? !!parsed.needsWeb : false };
  } catch {
    // Fail safe toward the capable path so we never under-serve a request.
    return { tier: 'complex', needsWeb: false };
  }
}
