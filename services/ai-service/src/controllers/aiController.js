const ai     = require('../services/openaiService');
const logger = require('../middleware/logger');

async function complete(req, res, next) {
  try {
    const result = await ai.complete(req.body);
    res.json(result);
  } catch (err) { next(err); }
}

async function detectBugs(req, res, next) {
  try {
    const result = await ai.detectBugs(req.body);
    res.json(result);
  } catch (err) { next(err); }
}

async function refactor(req, res, next) {
  try {
    const result = await ai.refactor(req.body);
    res.json(result);
  } catch (err) { next(err); }
}

async function explain(req, res, next) {
  try {
    const result = await ai.explain(req.body);
    res.json(result);
  } catch (err) { next(err); }
}

async function generateDocs(req, res, next) {
  try {
    const result = await ai.generateDocs(req.body);
    res.json(result);
  } catch (err) { next(err); }
}

async function generateTests(req, res, next) {
  try {
    const result = await ai.generateTests(req.body);
    res.json(result);
  } catch (err) { next(err); }
}

// Streaming chat endpoint using Server-Sent Events
async function chat(req, res, next) {
  try {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const { messages, context } = req.body;
    let fullText = '';

    for await (const chunk of ai.chatStream({ messages, context })) {
      fullText += chunk;
      res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
    }

    res.write(`data: ${JSON.stringify({ done: true, fullText })}\n\n`);
    res.end();
  } catch (err) {
    logger.error(`AI chat error: ${err.message}`);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
}

async function agentCreateFile(req, res, next) {
  try {
    const result = await ai.agentCreateFile(req.body);
    res.json(result);
  } catch (err) { next(err); }
}

// Streaming agent endpoint — SSE, sends chunks then a final done event
async function agentStream(req, res, next) {
  try {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    for await (const event of ai.agentCreateFileStream(req.body)) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
    res.end();
  } catch (err) {
    logger.error(`Agent stream error: ${err.message}`);
    res.write(`data: ${JSON.stringify({ type: 'error', error: err.message })}\n\n`);
    res.end();
  }
}

module.exports = { complete, detectBugs, refactor, explain, generateDocs, generateTests, agentCreateFile, agentStream, chat };
