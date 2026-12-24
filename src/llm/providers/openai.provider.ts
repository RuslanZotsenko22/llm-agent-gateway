import { z } from 'zod';
import { ChatMessage, LlmProvider, LlmRequest, LlmResponse } from '../llm.types';
import { postJson } from './post-json';
import { ProviderOptions } from './provider-options';

const responseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullish(),
          tool_calls: z
            .array(
              z.object({
                id: z.string(),
                function: z.object({ name: z.string(), arguments: z.string() }),
              }),
            )
            .nullish(),
        }),
      }),
    )
    .min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }).nullish(),
});

/** Works with OpenAI and with servers that implement its Chat Completions API. */
export class OpenAiProvider implements LlmProvider {
  readonly name = 'openai';

  constructor(private readonly options: ProviderOptions) {}

  async complete(request: LlmRequest): Promise<LlmResponse> {
    const { apiKey, baseUrl, model, maxTokens, timeoutMs } = this.options;
    const data = await postJson({
      provider: this.name,
      url: `${baseUrl}/chat/completions`,
      headers: { authorization: `Bearer ${apiKey}` },
      timeoutMs,
      schema: responseSchema,
      body: {
        model,
        max_completion_tokens: maxTokens,
        messages: [{ role: 'system', content: request.system }, ...request.messages.map(toOpenAi)],
        ...(request.tools.length > 0 && {
          tools: request.tools.map((tool) => ({ type: 'function', function: tool })),
        }),
      },
    });

    const message = data.choices[0]!.message;
    return {
      content: message.content ?? '',
      toolCalls: (message.tool_calls ?? []).map((call) => ({
        id: call.id,
        name: call.function.name,
        arguments: parseArguments(call.function.arguments),
      })),
      usage: {
        inputTokens: data.usage?.prompt_tokens ?? 0,
        outputTokens: data.usage?.completion_tokens ?? 0,
      },
    };
  }
}

function toOpenAi(message: ChatMessage): Record<string, unknown> {
  switch (message.role) {
    case 'user':
      return { role: 'user', content: message.content };
    case 'tool':
      return { role: 'tool', tool_call_id: message.toolCallId, content: message.content };
    case 'assistant':
      return {
        role: 'assistant',
        content: message.content || null,
        ...(message.toolCalls.length > 0 && {
          tool_calls: message.toolCalls.map((call) => ({
            id: call.id,
            type: 'function',
            function: { name: call.name, arguments: JSON.stringify(call.arguments) },
          })),
        }),
      };
  }
}

/** Models sometimes emit broken JSON. The raw text then fails tool validation,
 *  and the model gets that error back and can correct itself. */
function parseArguments(raw: string): unknown {
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}
