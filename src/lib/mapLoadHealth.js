// Detect an authorization/limit failure immediately; tolerate an isolated
// transient tile failure, but do not continue requesting a failing service.
export const MAP_LOAD_TIMEOUT_MS = 20_000;
export const MAP_ERROR_WINDOW_MS = 10_000;
export const MAP_ERROR_LIMIT = 4;
export function trackMapError(previous, error, now = Date.now()) {
  const status = Number(error?.status ?? error?.statusCode);
  const history = [...previous.filter(time => now - time <= MAP_ERROR_WINDOW_MS && now >= time), now];
  return {
    history,
    failed: [401, 403, 429].includes(status) || history.length >= MAP_ERROR_LIMIT,
  };
}
