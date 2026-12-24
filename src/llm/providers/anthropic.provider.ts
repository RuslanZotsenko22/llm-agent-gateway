import { z } from 'zod';
import { ChatMessage, LlmProvider, LlmRequest, LlmResponse, ToolCall } from '../llm.types';
import { postJson } from './post-json';
import { ProviderOptions } from './provider-options';

const responseSchema = z.object({
  content: z.array(
    z.looseObject({
      type: z.string(),
      text: z.string().optional(),
      id: z.string().optional(),
      name: z.string().optional(),
      input: z.unknown().optional(),
    }),
  ),
  usage: z.object({ input_tokens: z.number(), output_tokens: z.number() }),
});

type Block = Record<string, unknown>;

export class AnthropicProvider implements LlmProvider {
  readonly name = 'anthropic';

  constructor(private readonly options: ProviderOptions) {}

  async complete(request: LlmRequest): Promise<LlmResponse> {
    const { apiKey, baseUrl, model, maxTokens, timeoutMs } = this.options;
    const data = await postJson({
      provider: this.name,
      url: `${baseUrl}/v1/messages`,
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      timeoutMs,
      schema: responseSchema,
      body: {
        model,
        max_tokens: maxTokens,
        system: request.system,
        messages: toAnthropic(request.messages),
        ...(request.tools.length > 0 && {
          tools: request.tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            input_schema: tool.parameters,
          })),
        }),
      },
    });

    const toolCalls: ToolCall[] = [];
    let content = '';
    for (const block of data.content) {
      if (block.type === 'text') content += block.text ?? '';
      if (block.type === 'tool_use' && block.id && block.name) {
        toolCalls.push({ id: block.id, name: block.name, arguments: block.input ?? {} });
      }
    }
    return {
      content,
      toolCalls,
      usage: { inputTokens: data.usage.input_tokens, outputTokens: data.usage.output_tokens },
    };
  }
}

/** The Messages API takes tool results as blocks of one user message, so neighbours are merged. */
function toAnthropic(messages: ChatMessage[]): { role: string; content: Block[] }[] {
  const result: { role: string; content: Block[] }[] = [];
  for (const message of messages) {
    const role = message.role === 'assistant' ? 'assistant' : 'user';
    const last = result.at(-1);
    if (last?.role === role) last.content.push(...toBlocks(message));
    else result.push({ role, content: toBlocks(message) });
  }
  return result;
}

function toBlocks(message: ChatMessage): Block[] {
  switch (message.role) {
    case 'user':
      return [{ type: 'text', text: message.content }];
    case 'tool':
      return [
        {
          type: 'tool_result',
          tool_use_id: message.toolCallId,
          content: message.content,
          is_error: message.isError,
        },
      ];
    case 'assistant':
      return [
        ...(message.content ? [{ type: 'text', text: message.content }] : []),
        ...message.toolCalls.map((call) => ({
          type: 'tool_use',
          id: call.id,
          name: call.name,
          input: isObject(call.arguments) ? call.arguments : {},
        })),
      ];
  }
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
