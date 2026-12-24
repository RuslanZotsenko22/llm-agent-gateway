import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { LlmRouter } from '../llm/llm-router.service';

@ApiTags('health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly router: LlmRouter) {}

  @Get()
  check(): { status: string; providers: { provider: string; circuit: string }[] } {
    return { status: 'ok', providers: this.router.status() };
  }
}
