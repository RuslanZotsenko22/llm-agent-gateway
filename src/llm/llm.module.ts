import { Module } from '@nestjs/common';
import { ENV, Env, ProviderName } from '../config/env';
import { LlmRouter } from './llm-router.service';
import { LLM_PROVIDERS, LlmProvider } from './llm.types';
import { AnthropicProvider } from './providers/anthropic.provider';
import { MockProvider } from './providers/mock.provider';
import { OpenAiProvider } from './providers/openai.provider';

function createProvider(name: ProviderName, env: Env): LlmProvider {
  const limits = { maxTokens: env.LLM_MAX_TOKENS, timeoutMs: env.LLM_TIMEOUT_MS };
  switch (name) {
    case 'anthropic':
      return new AnthropicProvider({
        ...limits,
        apiKey: env.ANTHROPIC_API_KEY!,
        model: env.ANTHROPIC_MODEL!,
        baseUrl: env.ANTHROPIC_BASE_URL,
      });
    case 'openai':
      return new OpenAiProvider({
        ...limits,
        apiKey: env.OPENAI_API_KEY!,
        model: env.OPENAI_MODEL!,
        baseUrl: env.OPENAI_BASE_URL,
      });
    case 'mock':
      return new MockProvider();
  }
}

@Module({
  providers: [
    {
      provide: LLM_PROVIDERS,
      inject: [ENV],
      useFactory: (env: Env) => env.LLM_PROVIDERS.map((name) => createProvider(name, env)),
    },
    LlmRouter,
  ],
  exports: [LlmRouter],
})
export class LlmModule {}
