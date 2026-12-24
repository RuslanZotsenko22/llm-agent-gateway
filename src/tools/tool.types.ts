import { z } from 'zod';

export interface AgentTool<S extends z.ZodType = z.ZodType> {
  name: string;
  description: string;
  schema: S;
  execute(input: z.output<S>): Promise<string> | string;
}

/** Keeps the input type of `execute` tied to `schema`. */
export function defineTool<S extends z.ZodType>(tool: AgentTool<S>): AgentTool {
  return tool as unknown as AgentTool;
}

export const AGENT_TOOLS = Symbol('AGENT_TOOLS');
