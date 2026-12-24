import { randomUUID } from 'node:crypto';
import { LlmProvider, LlmRequest, LlmResponse } from '../llm.types';

/** Rule-based stand-in, not a model. It lets the whole agent loop run offline without API keys. */
export class MockProvider implements LlmProvider {
  readonly name = 'mock';

  async complete({ messages, tools }: LlmRequest): Promise<LlmResponse> {
    const usage = { inputTokens: 0, outputTokens: 0 };
    const last = messages.at(-1);
    if (last?.role === 'tool') {
      return { content: `[mock] Tool result: ${last.content}`, toolCalls: [], usage };
    }

    const text = last?.content ?? '';
    const call = this.pickTool(text);
    if (call && tools.some((tool) => tool.name === call.name)) {
      return { content: '', toolCalls: [{ id: randomUUID(), ...call }], usage };
    }
    return { content: `[mock] You said: ${text}`, toolCalls: [], usage };
  }

  private pickTool(text: string): { name: string; arguments: unknown } | null {
    const expression = /[\d(][\d\s+\-*/().]*[+\-*/][\d\s+\-*/().]*[\d)]/.exec(text)?.[0];
    if (expression) return { name: 'calculator', arguments: { expression } };
    if (/\btime\b/i.test(text)) return { name: 'current_time', arguments: { timeZone: 'UTC' } };
    if (/\b(refund|shipping|delivery|warranty)\b/i.test(text)) {
      return { name: 'search_knowledge', arguments: { query: text } };
    }
    return null;
  }
}
