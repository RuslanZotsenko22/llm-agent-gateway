import { loadEnv } from './env';

describe('loadEnv', () => {
  it('starts offline with no configuration', () => {
    expect(loadEnv({}).LLM_PROVIDERS).toEqual(['mock']);
  });

  it('names the missing variables of an enabled provider', () => {
    expect(() => loadEnv({ LLM_PROVIDERS: 'anthropic', ANTHROPIC_API_KEY: '' })).toThrow(
      /ANTHROPIC_API_KEY[\s\S]*ANTHROPIC_MODEL/,
    );
  });

  it('rejects unknown providers', () => {
    expect(() => loadEnv({ LLM_PROVIDERS: 'openai,nope' })).toThrow(/LLM_PROVIDERS/);
  });
});
