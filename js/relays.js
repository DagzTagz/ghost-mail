// Fixed public relays. We run no relay of our own.
export const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net'];

// How long to wait for a relay to finish answering a read before treating that relay as failed.
export const READ_TIMEOUT_MS = 8000;
// nostr-tools calls oneose by itself when a relay stays silent for maxWait (4.4 s by default).
// A much larger maxWait keeps that fake "end of stored events" from looking like a real EOSE.
const LIBRARY_EOSE_TIMEOUT_MS = 10 * 60 * 1000;
// A relay that answers CLOSED can still trigger oneose just before onclose, so wait this long
// after oneose to see whether the relay closed the request.
const CLOSE_GRACE_MS = 50;

let pool = null;
export function getPool() {
  if (!pool) pool = new globalThis.NostrTools.SimplePool();
  return pool;
}
export function closePool() {
  if (pool) { pool.close(RELAYS); pool = null; }
}

// Read one relay and report whether the read really finished.
// ok is true only when the relay sent EOSE and did not answer CLOSED, drop the connection, or time out.
function readOneRelay(url, filter, timeoutMs) {
  return new Promise((resolve) => {
    const events = [];
    let settled = false;
    let sub = null;
    let graceTimer = null;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(graceTimer);
      try { if (sub) sub.close(); } catch { /* already closed */ }
      resolve({ ok, events });
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    try {
      sub = getPool().subscribeMany([url], filter, {
        maxWait: LIBRARY_EOSE_TIMEOUT_MS,
        onevent: (ev) => { events.push(ev); },
        oneose: () => {
          graceTimer = setTimeout(() => finish(true), CLOSE_GRACE_MS);
        },
        onclose: () => {
          // Closed by the relay (CLOSED), by a connection failure, or by us after settling.
          if (!settled) finish(false);
        },
      });
    } catch {
      finish(false);
    }
  });
}

// Read from every fixed relay. ok is true if at least one relay delivered EOSE without CLOSED.
// Unlike querySync, a refused, failed, or timed-out read is reported instead of looking like "no events".
export async function queryRelays(filter, { timeoutMs = READ_TIMEOUT_MS } = {}) {
  const urls = [...new Set(RELAYS)];
  const results = await Promise.all(urls.map((url) => readOneRelay(url, filter, timeoutMs)));
  const events = [];
  const seen = new Set();
  for (const r of results) {
    for (const ev of r.events) {
      if (ev && typeof ev.id === 'string' && !seen.has(ev.id)) { seen.add(ev.id); events.push(ev); }
    }
  }
  return { ok: results.some((r) => r.ok), events, relaysOk: results.filter((r) => r.ok).length };
}
