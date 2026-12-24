import { createServer, IncomingHttpHeaders, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { LlmRequest } from '../llm.types';
import { AnthropicProvider } from './anthropic.provider';
import { OpenAiProvider } from './openai.provider';

const request: LlmRequest = {
  system: 'Be brief',
  messages: [
    { role: 'user', content: 'Compute' },
    {
      role: 'assistant',
      content: '',
      toolCalls: [
        { id: 'c1', name: 'calculator', arguments: { expression: '1+1' } },
        { id: 'c2', name: 'calculator', arguments: { expression: '1/0' } },
      ],
    },
    { role: 'tool', toolCallId: 'c1', content: '2', isError: false },
    { role: 'tool', toolCallId: 'c2', content: 'Division by zero', isError: true },
  ],
  tools: [{ name: 'calculator', description: 'Math', parameters: { type: 'object' } }],
};

describe('provider adapters', () => {
  let server: Server;
  let baseUrl: string;
  let reply: { status: number; body: string; delayMs?: number };
  let received: { url?: string; headers: IncomingHttpHeaders; body: Record<string, unknown> };

  beforeAll(async () => {
    server = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => (raw += chunk));
      req.on('end', () => {
        received = { url: req.url, headers: req.headers, body: JSON.parse(raw) };
        setTimeout(() => res.writeHead(reply.status).end(reply.body), reply.delayMs ?? 0);
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  const options = () => ({ apiKey: 'test-key', model: 'm', baseUrl, maxTokens: 50, timeoutMs: 200 });

  it('translates to and from the OpenAI format', async () => {
    reply = {
      status: 200,
      body: JSON.stringify({
        choices: [
          {
            message: {
              content: null,
              tool_calls: [
                { id: 'x', function: { name: 'calculator', arguments: '{"expression":"2*2"}' } },
                { id: 'y', function: { name: 'calculator', arguments: '{broken' } },
              ],
            },
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      }),
    };
    const response = await new OpenAiProvider(options()).complete(request);

    expect(response).toEqual({
      content: '',
      toolCalls: [
        { id: 'x', name: 'calculator', arguments: { expression: '2*2' } },
        { id: 'y', name: 'calculator', arguments: '{broken' },
      ],
      usage: { inputTokens: 10, outputTokens: 5 },
    });
    expect(received.url).toBe('/chat/completions');
    expect(received.headers.authorization).toBe('Bearer test-key');
    expect(received.body.messages).toMatchObject([
      { role: 'system', content: 'Be brief' },
      { role: 'user', content: 'Compute' },
      { role: 'assistant', tool_calls: [{ id: 'c1' }, { id: 'c2' }] },
      { role: 'tool', tool_call_id: 'c1', content: '2' },
      { role: 'tool', tool_call_id: 'c2' },
    ]);
  });

  it('translates to and from the Anthropic format and groups tool results', async () => {
    reply = {
      status: 200,
      body: JSON.stringify({
        content: [
          { type: 'text', text: 'Checking' },
          { type: 'tool_use', id: 'x', name: 'calculator', input: { expression: '2*2' } },
        ],
        usage: { input_tokens: 7, output_tokens: 3 },
      }),
    };
    const response = await new AnthropicProvider(options()).complete(request);

    expect(response).toEqual({
      content: 'Checking',
      toolCalls: [{ id: 'x', name: 'calculator', arguments: { expression: '2*2' } }],
      usage: { inputTokens: 7, outputTokens: 3 },
    });
    expect(received.url).toBe('/v1/messages');
    expect(received.headers['x-api-key']).toBe('test-key');
    expect(received.body.system).toBe('Be brief');
    expect(received.body.messages).toMatchObject([
      { role: 'user', content: [{ type: 'text' }] },
      { role: 'assistant', content: [{ type: 'tool_use', id: 'c1' }, { type: 'tool_use', id: 'c2' }] },
      {
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: 'c1', is_error: false },
          { type: 'tool_result', tool_use_id: 'c2', is_error: true },
        ],
      },
    ]);
  });

  it.each([
    ['an HTTP error', { status: 429, body: '{}' }, 'HTTP 429'],
    ['an unexpected body', { status: 200, body: '{"foo":1}' }, 'unexpected response format'],
    ['a slow response', { status: 200, body: '{}', delayMs: 400 }, 'timed out after 200 ms'],
  ])('turns %s into a ProviderError', async (_name, nextReply, message) => {
    reply = nextReply;
    await expect(new OpenAiProvider(options()).complete(request)).rejects.toMatchObject({
      name: 'ProviderError',
      message,
    });
  });
});
