import { z } from 'zod';
import { ProviderError } from '../llm.errors';

interface PostOptions<T> {
  provider: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
  timeoutMs: number;
  schema: z.ZodType<T>;
}

/** POSTs JSON and validates the reply. Every failure becomes a ProviderError. */
export async function postJson<T>(options: PostOptions<T>): Promise<T> {
  const { provider, url, headers, body, timeoutMs, schema } = options;
  let payload: unknown;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new ProviderError(provider, `HTTP ${response.status}`, response.status);
    }
    payload = await response.json();
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    const timedOut = (error as { name?: string } | null)?.name === 'TimeoutError';
    throw new ProviderError(provider, timedOut ? `timed out after ${timeoutMs} ms` : 'request failed');
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new ProviderError(provider, 'unexpected response format');
  return parsed.data;
}
