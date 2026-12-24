export class ProviderError extends Error {
  constructor(
    readonly provider: string,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export class AllProvidersFailedError extends Error {
  constructor(readonly attempts: { provider: string; reason: string }[]) {
    super('No LLM provider could answer the request');
    this.name = 'AllProvidersFailedError';
  }
}
