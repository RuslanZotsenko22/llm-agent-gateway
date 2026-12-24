import { Module } from '@nestjs/common';
import { LlmModule } from '../llm/llm.module';
import { ToolsModule } from '../tools/tools.module';
import { AgentController } from './agent.controller';
import { AgentService } from './agent.service';
import { ConversationStore } from './conversation.store';

@Module({
  imports: [LlmModule, ToolsModule],
  controllers: [AgentController],
  providers: [AgentService, ConversationStore],
})
export class AgentModule {}
