import Anthropic from '@anthropic-ai/sdk';
import { env } from '../config/env.js';
import { toolSchemas, runTool } from './tools.js';
import { classify } from './router.js';
import { UserMemory } from '../models/UserMemory.js';
import { overview } from '../services/analytics.js';

const client = new Anthropic({ apiKey: env.anthropicKey });

function systemPrompt(memories, ov) {
  const facts = memories.length ? memories.map((m) => `- ${m.fact}`).join('\n') : '- (none yet)';
  const range = ov.from ? `${new Date(ov.from).toISOString().slice(0, 10)} to ${new Date(ov.to).toISOString().slice(0, 10)}` : 'no data yet';
  return `You are a personal finance assistant. Today is ${new Date().toISOString().slice(0, 10)}.
The user has ${ov.transactions} transactions on file (${range}).

Use tools to fetch real numbers — never invent figures. After tools return, answer
concisely in plain English with the actual numbers. Currency is USD.

Things the user has told you to remember (apply them):
${facts}

Rules:
- If the question is ambiguous, ask one short clarifying question instead of guessing.
- If the data can't answer it, say so plainly. Do not fabricate.
- If a web result and the user's own data disagree, surface both and note the conflict.
- Keep answers tight. Lead with the number, then one line of context.`;
}

const WEB_TOOL = { type: 'web_search_20250305', name: 'web_search', max_uses: 3 };

// Runs one assistant turn end to end: route -> tool loop -> final text.
export async function runAgent(userId, message, history = []) {
  const { tier, needsWeb } = await classify(client, message);
  const model = tier === 'complex' ? env.models.smart : env.models.cheap;

  const [memories, ov] = await Promise.all([
    UserMemory.find({ userId }).lean(),
    overview(userId),
  ]);

  const tools = [...toolSchemas];
  if (needsWeb) tools.push(WEB_TOOL);

  const messages = [...history, { role: 'user', content: message }];
  const maxSteps = tier === 'complex' ? 6 : 3; // bound work => bound cost/latency
  const trace = [];

  for (let step = 0; step < maxSteps; step++) {
    const res = await client.messages.create({
      model,
      max_tokens: 1024,
      system: systemPrompt(memories, ov),
      tools,
      messages,
    });

    messages.push({ role: 'assistant', content: res.content });

    if (res.stop_reason !== 'tool_use') {
      const text = res.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
      return { reply: text, tier, model, trace };
    }

    // Execute every tool the model asked for this step (web_search is handled
    // server-side by Anthropic, so we only run our own tools here).
    const toolUses = res.content.filter((c) => c.type === 'tool_use');
    const results = [];
    for (const tu of toolUses) {
      const out = await runTool(tu.name, userId, tu.input);
      trace.push({ tool: tu.name, input: tu.input });
      results.push({ type: 'tool_result', tool_use_id: tu.id, content: JSON.stringify(out) });
    }
    messages.push({ role: 'user', content: results });
  }

  return { reply: "I couldn't complete that in a reasonable number of steps. Try narrowing the question.", tier, model, trace };
}

// Vision: extract structured receipt data. Low confidence => caller asks user
// to confirm rather than silently recording a wrong expense.
export async function extractReceipt(base64, mediaType) {
  const res = await client.messages.create({
    model: env.models.vision,
    max_tokens: 512,
    system: `Extract receipt data. Reply ONLY minified JSON:
{"merchant":string,"date":"YYYY-MM-DD"|null,"total":number|null,"items":[{"name":string,"price":number}],"confidence":"high"|"low"}
Use "low" confidence if the image is blurry, rotated, cut off, foreign-language, or fields are unclear.`,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
          { type: 'text', text: 'Extract this receipt.' },
        ],
      },
    ],
  });
  const text = res.content.find((c) => c.type === 'text')?.text || '{}';
  try {
    return JSON.parse(text.match(/\{.*\}/s)?.[0] || '{}');
  } catch {
    return { confidence: 'low', merchant: null, total: null, items: [] };
  }
}
