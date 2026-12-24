import { Inject, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { ToolCall, ToolDefinition } from '../llm/llm.types';
import { AGENT_TOOLS, AgentTool } from './tool.types';

export interface ToolResult {
  content: string;
  isError: boolean;
}

@Injectable()
export class ToolRegistry {
  private readonly logger = new Logger(ToolRegistry.name);
  private readonly tools: Map<string, AgentTool>;

  constructor(@Inject(AGENT_TOOLS) tools: AgentTool[]) {
    this.tools = new Map(tools.map((tool) => [tool.name, tool]));
  }

  definitions(): ToolDefinition[] {
    return [...this.tools.values()].map(({ name, description, schema }) => {
      const parameters: Record<string, unknown> = { ...z.toJSONSchema(schema, { io: 'input' }) };
      delete parameters.$schema;
      return { name, description, parameters };
    });
  }

  /** Never throws: the model receives the error as a tool result and can react to it. */
  async execute(call: ToolCall): Promise<ToolResult> {
    const tool = this.tools.get(call.name);
    if (!tool) return { content: `Unknown tool "${call.name}"`, isError: true };

    const input = tool.schema.safeParse(call.arguments);
    if (!input.success) {
      return { content: `Invalid arguments: ${z.prettifyError(input.error)}`, isError: true };
    }
    try {
      return { content: await tool.execute(input.data), isError: false };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Tool ${call.name} failed: ${reason}`);
      return { content: `Tool failed: ${reason}`, isError: true };
    }
  }
}
