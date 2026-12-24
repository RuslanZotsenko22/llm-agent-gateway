/**
 * Opens after `threshold` consecutive failures and rejects calls for `cooldownMs`.
 * After that it lets exactly one trial call through: success closes it, failure reopens it.
 */
export class CircuitBreaker {
  private failures = 0;
  private openedAt: number | null = null;
  private trialRunning = false;

  constructor(
    private readonly threshold: number,
    private readonly cooldownMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get state(): 'closed' | 'open' | 'half-open' {
    if (this.openedAt === null) return 'closed';
    return this.now() - this.openedAt >= this.cooldownMs ? 'half-open' : 'open';
  }

  tryAcquire(): boolean {
    const state = this.state;
    if (state === 'closed') return true;
    if (state === 'open' || this.trialRunning) return false;
    this.trialRunning = true;
    return true;
  }

  onSuccess(): void {
    this.failures = 0;
    this.openedAt = null;
    this.trialRunning = false;
  }

  onFailure(): void {
    this.failures += 1;
    if (this.trialRunning || this.failures >= this.threshold) this.openedAt = this.now();
    this.trialRunning = false;
  }
}
