import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class ChatRequestDto {
  @ApiProperty({ example: 'What is (1200 - 300) * 1.21?', maxLength: 4000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  message: string;

  @ApiPropertyOptional({ description: 'Returned by the previous call; omit to start a new conversation' })
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}

export class AgentStepDto {
  @ApiProperty() tool: string;
  @ApiProperty({ type: Object }) input: unknown;
  @ApiProperty() output: string;
  @ApiProperty() isError: boolean;
}

export class UsageDto {
  @ApiProperty() inputTokens: number;
  @ApiProperty() outputTokens: number;
}

export class ChatResponseDto {
  @ApiProperty() conversationId: string;
  @ApiProperty() answer: string;
  @ApiProperty({ type: [String], description: 'Providers used, in order' }) providers: string[];
  @ApiProperty({ type: [AgentStepDto] }) steps: AgentStepDto[];
  @ApiProperty() usage: UsageDto;
}
