import { CircuitBreaker } from './circuit-breaker';

describe('CircuitBreaker', () => {
  let time: number;
  let breaker: CircuitBreaker;

  beforeEach(() => {
    time = 0;
    breaker = new CircuitBreaker(2, 1000, () => time);
  });

  it('opens after the configured number of consecutive failures', () => {
    breaker.onFailure();
    expect(breaker.tryAcquire()).toBe(true);
    breaker.onFailure();
    expect(breaker.tryAcquire()).toBe(false);
  });

  it('forgets earlier failures after a success', () => {
    breaker.onFailure();
    breaker.onSuccess();
    breaker.onFailure();
    expect(breaker.state).toBe('closed');
  });

  it('allows one trial call after the cooldown and closes when it succeeds', () => {
    breaker.onFailure();
    breaker.onFailure();
    time = 1000;
    expect(breaker.tryAcquire()).toBe(true);
    expect(breaker.tryAcquire()).toBe(false);
    breaker.onSuccess();
    expect(breaker.state).toBe('closed');
  });

  it('reopens when the trial call fails', () => {
    breaker.onFailure();
    breaker.onFailure();
    time = 1000;
    breaker.tryAcquire();
    breaker.onFailure();
    expect(breaker.state).toBe('open');
  });
});
