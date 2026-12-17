import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase } from '../server/db.js';
import { seedDatabase } from '../server/seed.js';
import { getAgentStatus, handleAgentChat } from '../server/agent.js';

describe('CRM Agent', () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = createDatabase(':memory:');
    seedDatabase(db);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    db.close();
  });

  it('rejects empty messages', async () => {
    await expect(handleAgentChat(db, { message: '   ', provider: 'local' })).rejects.toThrow(
      'Message is required'
    );
  });

  it('answers pipeline briefing and overdue follow-ups in local mode', async () => {
    const briefing = await handleAgentChat(db, {
      message: 'Give me a pipeline briefing',
      provider: 'local',
    });
    expect(briefing.mode).toBe('local');
    expect(briefing.reply).toContain('Open Pipeline');

    const overdue = await handleAgentChat(db, {
      message: 'What follow-ups are overdue?',
      provider: 'local',
    });
    expect(overdue.mode).toBe('local');
    expect(overdue.reply.length).toBeGreaterThan(0);
  });

  it('reports env status including OPENROUTER_API_KEY', () => {
    vi.stubEnv('OPENAI_API_KEY', '');
    vi.stubEnv('OPENROUTER_API_KEY', 'sk-or-v1-test');
    vi.stubEnv('GEMINI_API_KEY', '');
    expect(getAgentStatus()).toEqual({
      localAvailable: true,
      envOpenAI: true,
      envGemini: false,
    });
  });

  it('routes sk-or- keys to OpenRouter with strict CRM-only system prompt', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Here is your CRM summary.' } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await handleAgentChat(db, {
      message: 'Give me a summary',
      provider: 'auto',
      apiKey: 'sk-or-v1-mock-key',
    });

    expect(res.reply).toBe('Here is your CRM summary.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    const body = JSON.parse(String(init.body)) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
    };
    expect(body.model).toBe('openai/gpt-4o-mini');
    expect(body.messages[0].content).toContain('STRICT SCOPE');
  });

  it('routes standard sk- keys to OpenAI', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'OpenAI CRM response.' } }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await handleAgentChat(db, {
      message: 'Give me a summary',
      provider: 'auto',
      apiKey: 'sk-proj-mock-key',
    });

    expect(res.reply).toBe('OpenAI CRM response.');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    const body = JSON.parse(String(init.body)) as { model: string };
    expect(body.model).toBe('gpt-4o-mini');
  });
});
