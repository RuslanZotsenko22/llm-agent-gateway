import { Logger } from '@nestjs/common';
import { LlmRouter } from './llm-router.service';
import { LlmProvider, LlmRequest } from './llm.types';

const request: LlmRequest = { system: '', messages: [], tools: [] };
const env = { BREAKER_FAILURES: 2, BREAKER_COOLDOWN_MS: 60_000 };
const answer = { content: 'hi', toolCalls: [], usage: { inputTokens: 1, outputTokens: 1 } };

const provider = (name: string, complete: jest.Mock): LlmProvider => ({ name, complete });

describe('LlmRouter', () => {
  beforeAll(() => Logger.overrideLogger(false));

  it('uses the first healthy provider', async () => {
    const second = jest.fn();
    const router = new LlmRouter(
      [provider('a', jest.fn().mockResolvedValue(answer)), provider('b', second)],
      env,
    );
    await expect(router.complete(request)).resolves.toMatchObject({ provider: 'a' });
    expect(second).not.toHaveBeenCalled();
  });

  it('falls back, then stops calling a provider that keeps failing', async () => {
    const broken = jest.fn().mockRejectedValue(new Error('HTTP 500'));
    const router = new LlmRouter(
      [provider('a', broken), provider('b', jest.fn().mockResolvedValue(answer))],
      env,
    );
    for (let i = 0; i < 4; i += 1) {
      await expect(router.complete(request)).resolves.toMatchObject({ provider: 'b' });
    }
    expect(broken).toHaveBeenCalledTimes(2);
    expect(router.status()).toEqual([
      { provider: 'a', circuit: 'open' },
      { provider: 'b', circuit: 'closed' },
    ]);
  });

  it('reports every attempt when all providers fail', async () => {
    const router = new LlmRouter(
      [provider('a', jest.fn().mockRejectedValue(new Error('HTTP 429')))],
      env,
    );
    await expect(router.complete(request)).rejects.toMatchObject({
      attempts: [{ provider: 'a', reason: 'HTTP 429' }],
    });
  });
});
