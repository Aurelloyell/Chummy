export const DEFAULT_FETCH_TIMEOUT_MS = 15_000;

/**
 * Fetch wrapper that always bounds network waits and still honors a caller's
 * abort signal. Without a timeout, a stalled upstream request can leave a
 * channel worker's check flag or chat loop waiting forever.
 */
export async function fetchWithTimeout(
  input: string | URL | Request,
  init: RequestInit = {},
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
  outerSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error(`Request timed out after ${timeoutMs}ms`));
  }, timeoutMs);
  timer.unref?.();

  const combinedSignal = outerSignal ?? init.signal ?? undefined;
  const onAbort = () => {
    controller.abort(combinedSignal?.reason ?? new Error('Request aborted'));
  };
  if (combinedSignal) {
    if (combinedSignal.aborted) {
      onAbort();
    } else {
      combinedSignal.addEventListener('abort', onAbort, { once: true });
    }
  }

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
    combinedSignal?.removeEventListener('abort', onAbort);
  }
}
