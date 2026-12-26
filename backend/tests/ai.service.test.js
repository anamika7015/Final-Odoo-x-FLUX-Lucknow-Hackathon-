import { env } from '../src/config/env.js';
import { askDhartiAI } from '../src/services/ai.service.js';

describe('DHARTI AI provider integration', () => {
  const originalEnv = {
    aiProvider: env.aiProvider,
    aiApiKey: env.aiApiKey,
    aiModel: env.aiModel,
  };
  const originalFetch = global.fetch;

  afterEach(() => {
    Object.assign(env, originalEnv);
    global.fetch = originalFetch;
  });

  test('sends the Gemini key in a header and parses the structured response', async () => {
    env.aiProvider = 'gemini';
    env.aiApiKey = 'test-secret';
    env.aiModel = 'gemini-2.5-flash';
    let request;
    global.fetch = async (url, options) => {
      request = { url, options };
      return {
        ok: true,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{ text: JSON.stringify({ answer: 'Hello', action: null }) }],
            },
          }],
        }),
      };
    };

    await expect(askDhartiAI({
      role: 'GUEST',
      messages: [{ role: 'user', content: 'Hello' }],
    })).resolves.toEqual({ answer: 'Hello', action: null });
    expect(request.url).not.toContain('test-secret');
    expect(request.options.headers['x-goog-api-key']).toBe('test-secret');
    expect(JSON.parse(request.options.body).generationConfig.responseMimeType).toBe('application/json');
  });
});
