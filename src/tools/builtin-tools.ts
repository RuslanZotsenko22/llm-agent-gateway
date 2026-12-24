import { z } from 'zod';
import { evaluateExpression } from './evaluate-expression';
import { KnowledgeBase } from './knowledge-base';
import { AgentTool, defineTool } from './tool.types';

export const calculatorTool = defineTool({
  name: 'calculator',
  description: 'Evaluates an arithmetic expression with + - * / and parentheses.',
  schema: z.object({ expression: z.string().min(1).max(200) }),
  execute: ({ expression }) => String(evaluateExpression(expression)),
});

export const currentTimeTool = defineTool({
  name: 'current_time',
  description: 'Returns the current date and time in an IANA time zone, for example Europe/Prague.',
  schema: z.object({ timeZone: z.string().default('UTC') }),
  execute: ({ timeZone }) =>
    new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'long', timeZone }).format(),
});

export const knowledgeTool = (knowledge: KnowledgeBase): AgentTool =>
  defineTool({
    name: 'search_knowledge',
    description: 'Searches the company knowledge base. Use it before answering policy questions.',
    schema: z.object({ query: z.string().min(1).max(500) }),
    execute: ({ query }) => {
      const passages = knowledge.search(query);
      if (passages.length === 0) return 'Nothing found.';
      return passages.map(({ source, text }) => `[${source}]\n${text}`).join('\n\n');
    },
  });
