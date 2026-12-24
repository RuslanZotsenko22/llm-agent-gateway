import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { ApiKeyGuard } from '../common/api-key.guard';
import { ChatRequestDto, ChatResponseDto } from './agent.dto';
import { AgentService } from './agent.service';

@ApiTags('agent')
@ApiSecurity('api-key')
@UseGuards(ApiKeyGuard)
@Controller('agent')
export class AgentController {
  constructor(private readonly agent: AgentService) {}

  @Post('chat')
  @HttpCode(200)
  @ApiOkResponse({ type: ChatResponseDto })
  chat(@Body() body: ChatRequestDto): Promise<ChatResponseDto> {
    return this.agent.chat(body.message, body.conversationId);
  }
}
