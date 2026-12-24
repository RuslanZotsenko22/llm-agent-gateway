import { ConversationStore } from './conversation.store';

describe('ConversationStore', () => {
  it('keeps the latest 20 turns', () => {
    const store = new ConversationStore();
    for (let i = 0; i < 25; i += 1) store.appendTurn('a', [{ role: 'user', content: String(i) }]);
    expect(store.history('a')).toHaveLength(20);
    expect(store.history('a')[0]?.content).toBe('5');
  });

  it('drops the least recently used conversation when full', () => {
    const store = new ConversationStore();
    for (let i = 0; i < 1000; i += 1) store.appendTurn(`c${i}`, []);
    store.appendTurn('c0', []);
    store.appendTurn('new', []);
    expect(store.has('c0')).toBe(true);
    expect(store.has('c1')).toBe(false);
  });
});
