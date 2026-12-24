import { Injectable } from '@nestjs/common';
import { ChatMessage } from '../llm/llm.types';

const MAX_CONVERSATIONS = 1000;
const MAX_TURNS = 20;

/**
 * In-memory history. A turn is everything from one user message to the final answer,
 * and old history is dropped by whole turns so a tool call never loses its result.
 */
@Injectable()
export class ConversationStore {
  private readonly conversations = new Map<string, ChatMessage[][]>();

  history(id: string): ChatMessage[] {
    return (this.conversations.get(id) ?? []).flat();
  }

  has(id: string): boolean {
    return this.conversations.has(id);
  }

  appendTurn(id: string, turn: ChatMessage[]): void {
    const turns = [...(this.conversations.get(id) ?? []), turn].slice(-MAX_TURNS);
    this.conversations.delete(id);
    this.conversations.set(id, turns);
    if (this.conversations.size > MAX_CONVERSATIONS) {
      const leastRecent = this.conversations.keys().next().value;
      if (leastRecent !== undefined) this.conversations.delete(leastRecent);
    }
  }
}
