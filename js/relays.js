// Fixed public relays. We run no relay of our own.
export const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net'];

let pool = null;
export function getPool() {
  if (!pool) pool = new globalThis.NostrTools.SimplePool();
  return pool;
}
export function closePool() {
  if (pool) { pool.close(RELAYS); pool = null; }
}
