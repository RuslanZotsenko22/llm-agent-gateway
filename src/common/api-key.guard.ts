import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { ENV, Env } from '../config/env';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/** Checks the x-api-key header. Without API_KEY in the environment the check is off. */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Pick<Env, 'API_KEY'>) {}

  canActivate(context: ExecutionContext): boolean {
    if (!this.env.API_KEY) return true;
    const provided = context.switchToHttp().getRequest<Request>().header('x-api-key') ?? '';
    if (timingSafeEqual(digest(provided), digest(this.env.API_KEY))) return true;
    throw new UnauthorizedException('Missing or wrong x-api-key');
  }
}
