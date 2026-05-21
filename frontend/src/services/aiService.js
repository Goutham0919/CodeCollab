import api from './api';

const BASE = '/ai';

export const aiService = {
  complete:       (payload) => api.post(`${BASE}/complete`,     payload),
  detectBugs:     (payload) => api.post(`${BASE}/bugs`,         payload),
  refactor:       (payload) => api.post(`${BASE}/refactor`,     payload),
  explain:        (payload) => api.post(`${BASE}/explain`,      payload),
  generateDocs:   (payload) => api.post(`${BASE}/docs`,         payload),
  generateTests:  (payload) => api.post(`${BASE}/tests`,        payload),
  agentCreateFile:(payload) => api.post(`${BASE}/agent/file`,   payload),

  // Streaming agent — yields {type:'chunk', text} while generating,
  // then {type:'done', result:{filename,language,code,description}} at end
  async *agentStream(payload) {
    const token   = localStorage.getItem('accessToken');
    const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

    const resp = await fetch(`${baseUrl}/api/ai/agent/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!resp.ok) throw new Error(`Agent error: ${resp.status}`);

    const reader  = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          const json = JSON.parse(line.slice(6));
          if (json.type === 'error') throw new Error(json.error);
          yield json;
        } catch { /* non-JSON line */ }
      }
    }
  },

  // Streaming chat using EventSource / fetch SSE
  async *chatStream(messages, context) {
    const token = localStorage.getItem('accessToken');
    const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

    const resp = await fetch(`${baseUrl}/api/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ messages, context }),
    });

    if (!resp.ok) throw new Error(`AI chat error: ${resp.status}`);

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          const json = JSON.parse(line.slice(6));
          if (json.chunk) yield json.chunk;
          if (json.done) return;
          if (json.error) throw new Error(json.error);
        } catch { /* non-JSON line, skip */ }
      }
    }
  },
};
