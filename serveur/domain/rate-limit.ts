/** Sliding-window limit, one instance per connection and per action. */
export class RateLimit {
  readonly #max: number;
  readonly #windowMs: number;
  #hits: number[] = [];

  constructor(max: number, windowMs: number) {
    this.#max = max;
    this.#windowMs = windowMs;
  }

  allow(now: number): boolean {
    this.#hits = this.#hits.filter((hit) => now - hit < this.#windowMs);
    if (this.#hits.length >= this.#max) return false;
    this.#hits.push(now);
    return true;
  }
}
