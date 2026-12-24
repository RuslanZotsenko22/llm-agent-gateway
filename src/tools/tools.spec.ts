import { join } from 'node:path';
import { calculatorTool, currentTimeTool } from './builtin-tools';
import { evaluateExpression } from './evaluate-expression';
import { KnowledgeBase } from './knowledge-base';
import { ToolRegistry } from './tool-registry.service';

describe('evaluateExpression', () => {
  it.each([
    ['2 + 3 * 4', 14],
    ['(2 + 3) * 4', 20],
    ['10 - 4 - 3', 3],
    ['-(1.5 + .5) * 2', -4],
    ['2 * -3', -6],
  ])('%s = %d', (expression, expected) => {
    expect(evaluateExpression(expression)).toBe(expected);
  });

  it.each(['1 / 0', '2 +', '(1 + 2', '1 2', 'process.exit()', '1.2.3', ''])('rejects "%s"', (expression) => {
    expect(() => evaluateExpression(expression)).toThrow();
  });
});

describe('KnowledgeBase', () => {
  const knowledge = KnowledgeBase.fromDirectory(join(__dirname, '../../knowledge'));

  it('ranks the matching section first', () => {
    expect(knowledge.search('How long is the warranty?')[0]?.text).toContain('24 month');
  });

  it('returns nothing for unknown words', () => {
    expect(knowledge.search('xylophone')).toEqual([]);
  });
});

describe('ToolRegistry', () => {
  const registry = new ToolRegistry([calculatorTool, currentTimeTool]);

  it('describes tools with JSON Schema', () => {
    expect(registry.definitions()[0]).toMatchObject({
      name: 'calculator',
      parameters: { type: 'object', required: ['expression'] },
    });
  });

  it('does not require arguments that have a default', async () => {
    expect(registry.definitions()[1]?.parameters.required).toBeUndefined();
    await expect(
      registry.execute({ id: '1', name: 'current_time', arguments: {} }),
    ).resolves.toMatchObject({ isError: false });
  });

  it.each([
    ['unknown tool', { name: 'rm', arguments: {} }, 'Unknown tool'],
    ['invalid arguments', { name: 'calculator', arguments: '{broken' }, 'Invalid arguments'],
    ['failing tool', { name: 'calculator', arguments: { expression: '1/0' } }, 'Division by zero'],
  ])('returns an error result for: %s', async (_name, call, message) => {
    const result = await registry.execute({ id: '1', ...call });
    expect(result.isError).toBe(true);
    expect(result.content).toContain(message);
  });
});
