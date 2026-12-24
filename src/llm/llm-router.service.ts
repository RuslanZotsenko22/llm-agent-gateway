import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV, Env } from '../config/env';
import { CircuitBreaker } from './circuit-breaker';
import { AllProvidersFailedError } from './llm.errors';
import { LLM_PROVIDERS, LlmProvider, LlmRequest, LlmResponse } from './llm.types';

export type RoutedResponse = LlmResponse & { provider: string };

/** Tries providers in the configured order and skips those whose circuit is open. */
@Injectable()
export class LlmRouter {
  private readonly logger = new Logger(LlmRouter.name);
  private readonly routes: { provider: LlmProvider; breaker: CircuitBreaker }[];

  constructor(
    @Inject(LLM_PROVIDERS) providers: LlmProvider[],
    @Inject(ENV) env: Pick<Env, 'BREAKER_FAILURES' | 'BREAKER_COOLDOWN_MS'>,
  ) {
    this.routes = providers.map((provider) => ({
      provider,
      breaker: new CircuitBreaker(env.BREAKER_FAILURES, env.BREAKER_COOLDOWN_MS),
    }));
  }

  async complete(request: LlmRequest): Promise<RoutedResponse> {
    const attempts: { provider: string; reason: string }[] = [];

    for (const { provider, breaker } of this.routes) {
      if (!breaker.tryAcquire()) {
        attempts.push({ provider: provider.name, reason: 'circuit open' });
        continue;
      }
      try {
        const response = await provider.complete(request);
        breaker.onSuccess();
        return { ...response, provider: provider.name };
      } catch (error) {
        breaker.onFailure();
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`${provider.name} failed: ${reason}`);
        attempts.push({ provider: provider.name, reason });
      }
    }
    throw new AllProvidersFailedError(attempts);
  }

  status(): { provider: string; circuit: string }[] {
    return this.routes.map(({ provider, breaker }) => ({
      provider: provider.name,
      circuit: breaker.state,
    }));
  }
}
