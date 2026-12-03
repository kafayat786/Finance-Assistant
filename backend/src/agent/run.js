import { env } from '../config/env.js';
import { generate } from './gemini.js';
import { toolSchemas, runTool } from './tools.js';
import { classify } from './router.js';
import { UserMemory } from '../models/UserMemory.js';
import { overview } from '../services/analytics.js';

function systemPrompt(memories, ov) {
  const facts = memories.length ? memories.map((m) => `- ${m.fact}`).join('\n') : '- (none yet)';
  const range = ov.from ? `${new Date(ov.from).toISOString().slice(0, 10)} to ${new Date(ov.to).toISOString().slice(0, 10)}` : 'no data yet';
  return `You are a personal finance assistant. Today is ${new Date().toISOString().slice(0, 10)}.
The user has ${ov.transactions} transactions on file (${range}).

Use the tools to fetch real numbers — never invent figures. For questions about the
content of the user's uploaded documents, call search_documents and cite the source file.
After tools return,
answer concisely in plain English with the actual numbers. Currency is USD.

Things the user has told you to remember (apply them):
${facts}

Rules:
- If the question is ambiguous, ask one short clarifying question instead of guessing.
- If the data can't answer it, say so plainly. Do not fabricate.
- If you explain an unfamiliar merchant from general knowledge, say it's a best guess.
- Keep answers tight. Lead with the number, then one line of context.`;
}

const tools = [{ functionDeclarations: toolSchemas }];

// Convert the client's plain {role, content} history into Gemini's contents.
function toContents(history, message) {
  const contents = history
    .filter((m) => typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  contents.push({ role: 'user', parts: [{ text: message }] });
  return contents;
}

// Runs one assistant turn end to end: route -> tool loop -> final text.
export async function runAgent(userId, message, history = []) {
  const { tier } = await classify(message);
  const model = tier === 'complex' ? env.models.smart : env.models.cheap;

  const [memories, ov] = await Promise.all([UserMemory.find({ userId }).lean(), overview(userId)]);
  const config = { systemInstruction: systemPrompt(memories, ov), tools, maxOutputTokens: 1024 };

  const contents = toContents(history, message);
  const maxSteps = tier === 'complex' ? 6 : 3; // bound work => bound cost/latency
  const trace = [];

  for (let step = 0; step < maxSteps; step++) {
    const res = await generate({ model, contents, config });
    const calls = res.functionCalls || [];

    if (calls.length === 0) {
      return { reply: (res.text || '').trim() || "I'm not sure how to answer that.", tier, model, trace };
    }

    // Echo the model's function-call turn, then run each tool and feed results back.
    contents.push({ role: 'model', parts: calls.map((fc) => ({ functionCall: fc })) });
    const parts = [];
    for (const fc of calls) {
      const out = await runTool(fc.name, userId, fc.args);
      trace.push({ tool: fc.name, input: fc.args });
      parts.push({ functionResponse: { name: fc.name, response: { result: out } } });
    }
    contents.push({ role: 'user', parts });
  }

  return { reply: "I couldn't complete that in a reasonable number of steps. Try narrowing the question.", tier, model, trace };
}

// Vision: extract structured receipt data. Low confidence => caller asks the
// user to confirm rather than silently recording a wrong expense.
export async function extractReceipt(base64, mediaType) {
  const res = await generate({
    model: env.models.vision,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: mediaType, data: base64 } },
          { text: 'Extract this receipt.' },
        ],
      },
    ],
    config: {
      systemInstruction: `Extract receipt data. Reply ONLY minified JSON:
{"merchant":string,"date":"YYYY-MM-DD"|null,"total":number|null,"items":[{"name":string,"price":number}],"confidence":"high"|"low"}
Use "low" confidence if the image is blurry, rotated, cut off, foreign-language, or fields are unclear.`,
      responseMimeType: 'application/json',
      maxOutputTokens: 512,
    },
  });
  try {
    return JSON.parse((res.text || '{}').match(/\{.*\}/s)?.[0] || '{}');
  } catch {
    return { confidence: 'low', merchant: null, total: null, items: [] };
  }
}
