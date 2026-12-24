import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';
import { ENV, loadEnv } from '../src/config/env';
import { LLM_PROVIDERS, LlmProvider, LlmResponse } from '../src/llm/llm.types';
import { MockProvider } from '../src/llm/providers/mock.provider';

const usage = { inputTokens: 5, outputTokens: 2 };
const text = (content: string): LlmResponse => ({ content, toolCalls: [], usage });
const callTool = (name: string, args: unknown): LlmResponse => ({
  content: '',
  toolCalls: [{ id: 'call', name, arguments: args }],
  usage,
});

describe('POST /agent/chat', () => {
  let app: INestApplication;

  async function start(providers: LlmProvider[], env: NodeJS.ProcessEnv = {}): Promise<void> {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ENV)
      .useValue(loadEnv(env))
      .overrideProvider(LLM_PROVIDERS)
      .useValue(providers)
      .compile();
    app = module.createNestApplication();
    setupApp(app);
    await app.init();
  }

  const chat = (body: object) => request(app.getHttpServer()).post('/agent/chat').send(body);

  beforeAll(() => Logger.overrideLogger(false));
  afterEach(() => app.close());

  it('runs a tool and answers', async () => {
    await start([new MockProvider()]);
    const { body } = await chat({ message: 'What is (1200 - 300) * 2?' }).expect(200);
    expect(body.steps).toEqual([
      { tool: 'calculator', input: { expression: '(1200 - 300) * 2' }, output: '1800', isError: false },
    ]);
    expect(body.answer).toContain('1800');
  });

  it('switches provider in the middle of a turn and keeps the tool result', async () => {
    const first = jest
      .fn()
      .mockResolvedValueOnce(callTool('calculator', { expression: '2+2' }))
      .mockRejectedValue(new Error('HTTP 500'));
    const second = jest.fn().mockResolvedValue(text('It is 4'));
    await start([
      { name: 'first', complete: first },
      { name: 'second', complete: second },
    ]);

    const { body } = await chat({ message: '2+2?' }).expect(200);
    expect(body).toMatchObject({
      answer: 'It is 4',
      providers: ['first', 'second'],
      usage: { inputTokens: 10, outputTokens: 4 },
    });
    expect(second.mock.calls[0][0].messages.at(-1)).toMatchObject({ role: 'tool', content: '4' });
  });

  it('remembers the conversation', async () => {
    const complete = jest.fn().mockResolvedValue(text('ok'));
    await start([{ name: 'a', complete }]);
    const { body } = await chat({ message: 'My name is Eva' }).expect(200);
    await chat({ message: 'Who am I?', conversationId: body.conversationId }).expect(200);
    expect(complete.mock.calls[1][0].messages.map((m: { content: string }) => m.content)).toEqual([
      'My name is Eva',
      'ok',
      'Who am I?',
    ]);
  });

  it('rejects a second message while the first is still running', async () => {
    let finish!: (value: LlmResponse) => void;
    let started!: () => void;
    const running = new Promise<void>((resolve) => (started = resolve));
    const complete = jest
      .fn()
      .mockResolvedValueOnce(text('ok'))
      .mockImplementationOnce(() => {
        started();
        return new Promise<LlmResponse>((resolve) => (finish = resolve));
      });
    await start([{ name: 'a', complete }]);
    const { body } = await chat({ message: 'hi' });
    const slow = chat({ message: 'one', conversationId: body.conversationId }).then((r) => r.status);
    await running;
    await chat({ message: 'two', conversationId: body.conversationId }).expect(409);
    finish(text('done'));
    await expect(slow).resolves.toBe(200);
  });

  it('stops an agent that never finishes', async () => {
    const complete = jest.fn().mockResolvedValue(callTool('calculator', { expression: '1+1' }));
    await start([{ name: 'loop', complete }], { AGENT_MAX_STEPS: '3' });
    await chat({ message: 'go' }).expect(422);
    expect(complete).toHaveBeenCalledTimes(3);
  });

  it('answers 503 without leaking provider details', async () => {
    await start([{ name: 'a', complete: jest.fn().mockRejectedValue(new Error('secret detail')) }]);
    const { body } = await chat({ message: 'hi' }).expect(503);
    expect(JSON.stringify(body)).not.toContain('secret');
  });

  it('validates input and unknown conversations', async () => {
    await start([new MockProvider()]);
    await chat({ message: '' }).expect(400);
    await chat({ message: 'hi', extra: 1 }).expect(400);
    await chat({ message: 'hi', conversationId: 'e58ed763-928c-4155-bee9-fdbaaadc15f3' }).expect(404);
  });

  it('requires the API key when one is configured', async () => {
    await start([new MockProvider()], { API_KEY: 'k' });
    await chat({ message: 'hi' }).expect(401);
    await chat({ message: 'hi' }).set('x-api-key', 'k').expect(200);
    await request(app.getHttpServer()).get('/health').expect(200);
  });
});
