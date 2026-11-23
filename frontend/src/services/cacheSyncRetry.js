const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

/** Retry read requests while the backend is finishing its startup sheet sync. */
export default async function withCacheSyncRetry(request, { maxRetries = 12, delayMs = 2000, shouldRetry = () => true } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await request();
    } catch (error) {
      const message = error.response?.data?.message || '';
      const cacheStillSyncing = error.response?.status === 503 && /sync/i.test(message);
      if (!cacheStillSyncing || attempt >= maxRetries || !shouldRetry()) throw error;
      await wait(delayMs);
      if (!shouldRetry()) throw error;
    }
  }
}
