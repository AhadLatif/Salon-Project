interface Pending<Value> {
  controller: AbortController;
  promise: Promise<Value>;
  callers: number;
}

/** Bounded process-local cache. The last disconnect cancels shared upstream work. */
export class LookupCache<Value> {
  private readonly values = new Map<string, { value: Value; expires: number }>();
  private readonly pending = new Map<string, Pending<Value>>();

  constructor(
    private readonly ttlMs: number,
    private readonly limit: number,
  ) {}

  async get(key: string, load: (signal: AbortSignal) => Promise<Value>, signal?: AbortSignal) {
    signal?.throwIfAborted();
    const cached = this.values.get(key);
    if (cached && cached.expires > Date.now()) return cached.value;
    this.values.delete(key);

    let request = this.pending.get(key);
    if (!request) {
      const controller = new AbortController();
      const promise = load(controller.signal).then((value) => {
        controller.signal.throwIfAborted();
        this.values.set(key, { value, expires: Date.now() + this.ttlMs });
        const oldest = this.values.keys().next().value;
        if (this.values.size > this.limit && oldest !== undefined) this.values.delete(oldest);
        return value;
      });
      request = { controller, promise, callers: 0 };
      this.pending.set(key, request);
      const current = request;
      const finish = () => {
        if (this.pending.get(key) === current) this.pending.delete(key);
      };
      void promise.then(finish, finish);
    }

    request.callers++;
    let cancel: (() => void) | undefined;
    try {
      if (!signal) return await request.promise;
      return await Promise.race([
        request.promise,
        new Promise<never>((_resolve, reject) => {
          cancel = () => reject(signal.reason);
          signal.addEventListener('abort', cancel, { once: true });
        }),
      ]);
    } finally {
      if (signal && cancel) signal.removeEventListener('abort', cancel);
      request.callers--;
      if (!request.callers && this.pending.get(key) === request) {
        this.pending.delete(key);
        request.controller.abort();
      }
    }
  }
}
