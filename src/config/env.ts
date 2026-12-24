import { z } from 'zod';

export const PROVIDER_NAMES = ['anthropic', 'openai', 'mock'] as const;
export type ProviderName = (typeof PROVIDER_NAMES)[number];

const optional = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const schema = z
  .object({
    PORT: z.coerce.number().int().positive().default(3000),
    API_KEY: optional,
    LLM_PROVIDERS: z
      .string()
      .default('mock')
      .transform((value) => value.split(',').map((name) => name.trim()).filter(Boolean))
      .pipe(z.array(z.enum(PROVIDER_NAMES)).min(1)),
    LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
    LLM_MAX_TOKENS: z.coerce.number().int().positive().default(1024),
    BREAKER_FAILURES: z.coerce.number().int().positive().default(3),
    BREAKER_COOLDOWN_MS: z.coerce.number().int().positive().default(30_000),
    AGENT_MAX_STEPS: z.coerce.number().int().positive().default(6),
    ANTHROPIC_API_KEY: optional,
    ANTHROPIC_MODEL: optional,
    ANTHROPIC_BASE_URL: z.string().default('https://api.anthropic.com'),
    OPENAI_API_KEY: optional,
    OPENAI_MODEL: optional,
    OPENAI_BASE_URL: z.string().default('https://api.openai.com/v1'),
  })
  .superRefine((env, ctx) => {
    for (const name of ['anthropic', 'openai'] as const) {
      if (!env.LLM_PROVIDERS.includes(name)) continue;
      const prefix = name === 'anthropic' ? 'ANTHROPIC' : 'OPENAI';
      for (const key of [`${prefix}_API_KEY`, `${prefix}_MODEL`] as const) {
        if (!env[key]) {
          ctx.addIssue({ code: 'custom', path: [key], message: `required when "${name}" is enabled` });
        }
      }
    }
  });

export type Env = z.output<typeof schema>;
export const ENV = Symbol('ENV');

/** Fails at startup, not on the first request, when the configuration is wrong. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const details = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Invalid configuration:\n${details}`);
}
