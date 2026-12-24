import { Module } from '@nestjs/common';
import { join } from 'node:path';
import { calculatorTool, currentTimeTool, knowledgeTool } from './builtin-tools';
import { KnowledgeBase } from './knowledge-base';
import { ToolRegistry } from './tool-registry.service';
import { AGENT_TOOLS } from './tool.types';

@Module({
  providers: [
    {
      provide: AGENT_TOOLS,
      useFactory: () => [
        calculatorTool,
        currentTimeTool,
        knowledgeTool(KnowledgeBase.fromDirectory(join(process.cwd(), 'knowledge'))),
      ],
    },
    ToolRegistry,
  ],
  exports: [ToolRegistry],
})
export class ToolsModule {}
