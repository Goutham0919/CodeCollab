const Anthropic = require('@anthropic-ai/sdk');
const Redis     = require('ioredis');
const logger    = require('../middleware/logger');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const redis  = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

const MODEL     = 'claude-sonnet-4-6';
const CACHE_TTL = 60 * 30;

async function ask(prompt, maxTokens = 8192, temperature = 0.3) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    temperature,
    messages: [{ role: 'user', content: prompt }],
  });
  return response.content[0].text;
}

async function cachedAsk(cacheKey, prompt, maxTokens, temperature) {
  const cached = await redis.get(cacheKey);
  if (cached) { logger.debug(`AI cache hit: ${cacheKey}`); return cached; }
  const result = await ask(prompt, maxTokens, temperature);
  await redis.set(cacheKey, result, 'EX', CACHE_TTL);
  return result;
}

async function complete({ code, language }) {
  const prompt = `You are an expert ${language} developer. Complete the following code snippet.
Return ONLY the completion text, no explanation, no markdown fences.

\`\`\`${language}
${code}
\`\`\``;
  const key = `ai:complete:${Buffer.from(code).toString('base64').slice(0, 64)}`;
  const completion = await cachedAsk(key, prompt, 4096, 0.2);
  return { completion };
}

async function detectBugs({ code, language }) {
  const prompt = `Analyze this ${language} code for bugs, errors, and potential issues.
Return a JSON array only — no markdown, no explanation:
[{"line": number, "severity": "error"|"warning"|"info", "message": string, "suggestion": string}]

\`\`\`${language}
${code}
\`\`\``;
  const key = `ai:bugs:${Buffer.from(code).toString('base64').slice(0, 64)}`;
  const text = await cachedAsk(key, prompt, 64000, 0);
  try {
    const json = text.match(/\[[\s\S]*\]/)?.[0];
    return { issues: JSON.parse(json || '[]') };
  } catch { return { issues: [] }; }
}

async function refactor({ code, language, instruction }) {
  const prompt = `Refactor the following ${language} code. ${instruction || 'Improve readability, performance, and apply best practices.'}
Respond with JSON only (no markdown fences):
{"code": "...", "explanation": "...", "changes": ["..."]}

\`\`\`${language}
${code}
\`\`\``;
  const text = await ask(prompt, 64000, 0.3);
  try {
    const json = text.match(/\{[\s\S]*\}/)?.[0];
    return JSON.parse(json || '{}');
  } catch {
    return { code: text, explanation: '', changes: [] };
  }
}

async function explain({ code, language, level }) {
  const audience = level === 'beginner' ? 'a beginner programmer' : 'an experienced developer';
  const prompt = `Explain this ${language} code to ${audience}. Be concise and clear.

\`\`\`${language}
${code}
\`\`\``;
  const key = `ai:explain:${Buffer.from(code + (level || '')).toString('base64').slice(0, 64)}`;
  const explanation = await cachedAsk(key, prompt, 64000, 0.4);
  return { explanation };
}

async function generateDocs({ code, language, style }) {
  const docStyle = style || (language === 'python' ? 'Google-style docstrings' : 'JSDoc');
  const prompt = `Add ${docStyle} documentation to this ${language} code.
Return the complete documented code only — no extra explanation, no markdown fences.

\`\`\`${language}
${code}
\`\`\``;
  const text = await ask(prompt, 64000, 0.2);
  const codeBlock = text.match(/```(?:\w+)?\n([\s\S]*?)```/)?.[1] || text;
  return { documentedCode: codeBlock };
}

async function generateTests({ code, language, framework }) {
  const fw = framework || (language === 'python' ? 'pytest' : 'Jest');
  const prompt = `Generate comprehensive unit tests for this ${language} code using ${fw}.
Cover happy paths, edge cases, and error conditions. Return ONLY the test code, no explanation.

\`\`\`${language}
${code}
\`\`\``;
  const text = await ask(prompt, 64000, 0.3);
  const codeBlock = text.match(/```(?:\w+)?\n([\s\S]*?)```/)?.[1] || text;
  return { tests: codeBlock };
}

async function agentCreateFile({ prompt, language, context }) {
  const lang = language || 'javascript';
  const extMap = {
    javascript: 'js', typescript: 'ts', python: 'py', java: 'java',
    cpp: 'cpp', c: 'c', go: 'go', rust: 'rs', ruby: 'rb',
    php: 'php', kotlin: 'kt', csharp: 'cs', bash: 'sh',
  };
  const ext = extMap[lang] || lang;

  const systemPrompt =
    `You are an expert ${lang} developer. Your job is to generate COMPLETE, fully working ${lang} files. ` +
    `Never truncate code. Never use placeholders like "// ... rest of implementation". ` +
    `Always write the full implementation from top to bottom.`;

  const userPrompt = `${prompt}

Generate a complete, production-ready ${lang} file. Requirements:
- Write EVERY line of code — no truncation, no placeholders, no "TODO" stubs
- The file must be immediately runnable / importable without any edits
- Include all necessary imports, exports, error handling, and edge cases

Respond in EXACTLY this format (nothing before METADATA, nothing after the closing fence):

METADATA: {"filename":"example.${ext}","language":"${lang}","description":"one sentence description"}

CODE:
\`\`\`${lang}
<full file contents here>
\`\`\``;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 8192,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  });

  const text = response.content[0].text;

  // Extract metadata line
  let filename = `generated.${ext}`;
  let description = '';
  const metaMatch = text.match(/METADATA:\s*(\{[^\n]+\})/);
  if (metaMatch) {
    try {
      const meta = JSON.parse(metaMatch[1]);
      filename    = meta.filename    || filename;
      description = meta.description || '';
    } catch {}
  }

  // Extract code from fence
  const codeMatch = text.match(/```(?:\w+)?\n([\s\S]*?)```/);
  const code = codeMatch ? codeMatch[1] : text.replace(/METADATA:[^\n]*\n?/, '').replace(/CODE:\s*/, '').trim();

  return { filename, language: lang, code, description };
}

// Streaming version of agentCreateFile — no hard token ceiling, yields text chunks
// then a final {done, result} event with parsed filename/code/description.
async function* agentCreateFileStream({ prompt, language }) {
  const lang = language || 'javascript';
  const extMap = {
    javascript: 'js', typescript: 'ts', python: 'py', java: 'java',
    cpp: 'cpp', c: 'c', go: 'go', rust: 'rs', ruby: 'rb',
    php: 'php', kotlin: 'kt', csharp: 'cs', bash: 'sh',
  };
  const ext = extMap[lang] || lang;

  const systemPrompt =
    `You are an expert ${lang} developer. Generate COMPLETE, fully working ${lang} files. ` +
    `Never truncate. Never use placeholders. Write every single line of the implementation.`;

  const userPrompt = `${prompt}

Generate a complete, production-ready ${lang} file. Write EVERY line — no truncation, no placeholders, no TODO stubs.

Respond in EXACTLY this format:

METADATA: {"filename":"example.${ext}","language":"${lang}","description":"one sentence description"}

CODE:
\`\`\`${lang}
<full implementation here>
\`\`\``;

  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  });

  let fullText = '';
  for await (const chunk of stream) {
    if (chunk.type === 'content_block_delta' && chunk.delta?.type === 'text_delta') {
      fullText += chunk.delta.text;
      yield { type: 'chunk', text: chunk.delta.text };
    }
  }

  // Parse and yield the structured result
  let filename = `generated.${ext}`;
  let description = '';
  const metaMatch = fullText.match(/METADATA:\s*(\{[^\n]+\})/);
  if (metaMatch) {
    try {
      const meta = JSON.parse(metaMatch[1]);
      filename    = meta.filename    || filename;
      description = meta.description || '';
    } catch {}
  }
  const codeMatch = fullText.match(/```(?:\w+)?\n([\s\S]*?)```/);
  const code = codeMatch ? codeMatch[1] : fullText.replace(/METADATA:[^\n]*\n?/, '').replace(/CODE:\s*/, '').trim();

  yield { type: 'done', result: { filename, language: lang, code, description } };
}

async function* chatStream({ messages, context }) {
  const systemMsg = context
    ? `You are an expert coding assistant. Current code context:\n\`\`\`\n${context}\n\`\`\``
    : 'You are an expert coding assistant helping developers write better code.';

  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    system: systemMsg,
    messages,
  });

  for await (const chunk of stream) {
    if (chunk.type === 'content_block_delta' && chunk.delta?.type === 'text_delta') {
      yield chunk.delta.text;
    }
  }
}

module.exports = { complete, detectBugs, refactor, explain, generateDocs, generateTests, agentCreateFile, agentCreateFileStream, chatStream };
