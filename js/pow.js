// NIP-13 Proof of Work: mining and verification for outer kind-1059 gift wraps.
// Mining uses crypto.getRandomValues for the starting nonce and yields periodically so the UI stays responsive.

const NT = () => globalThis.NostrTools;

export const DEFAULT_POW_DIFFICULTY = 12; // ~70 ms per wrap on a typical laptop
export const MAX_POW_DIFFICULTY = 24;

// Count leading zero bits in a 64-char lowercase hex event id (NIP-13 reference algorithm).
export function countLeadingZeroBits(hex) {
  if (typeof hex !== 'string' || !/^[0-9a-f]{64}$/.test(hex)) return 0;
  let count = 0;
  for (let i = 0; i < hex.length; i++) {
    const nibble = parseInt(hex[i], 16);
    if (nibble === 0) {
      count += 4;
    } else {
      count += Math.clz32(nibble) - 28;
      break;
    }
  }
  return count;
}

// Read the NIP-13 committed target difficulty from a ["nonce", "<n>", "<target>"] tag.
// Returns a non-negative integer, or null if absent or malformed.
export function getCommittedDifficulty(event) {
  if (!event || !Array.isArray(event.tags)) return null;
  for (const tag of event.tags) {
    if (Array.isArray(tag) && tag[0] === 'nonce' && typeof tag[1] === 'string' && typeof tag[2] === 'string') {
      if (/^\d+$/.test(tag[2])) {
        const n = Number(tag[2]);
        if (Number.isSafeInteger(n) && n >= 0) return n;
      }
      return null;
    }
  }
  return null;
}

// Verify NIP-13 PoW on an event against minDifficulty.
// Enforces committed target difficulty per NIP-13: both actual leading zero bits and the
// committed target must be >= minDifficulty, and actual bits must meet the committed target.
// Note: callers must also verify the event hash/signature (NT().verifyEvent) before trusting event.id.
export function verifyPoW(event, minDifficulty) {
  if (!minDifficulty || minDifficulty <= 0) return true;
  if (!event || typeof event.id !== 'string' || !/^[0-9a-f]{64}$/.test(event.id)) return false;
  const committed = getCommittedDifficulty(event);
  if (committed === null || committed < minDifficulty) return false;
  const actual = countLeadingZeroBits(event.id);
  return actual >= minDifficulty && actual >= committed;
}

function randomStartNonce() {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0];
}

// Mine NIP-13 PoW for an unsigned event template with a known pubkey.
// Keeps template.created_at unchanged (important for NIP-59 randomized wrap timestamps).
export async function mineEventPow(template, pubkey, difficulty = DEFAULT_POW_DIFFICULTY, { yieldEvery = 2000 } = {}) {
  const target = Math.floor(Number(difficulty) || 0);
  if (target <= 0) return template;
  if (target > MAX_POW_DIFFICULTY) throw new Error('PoW difficulty exceeds maximum (' + MAX_POW_DIFFICULTY + ')');
  const baseTags = (template.tags || []).filter(t => !(Array.isArray(t) && t[0] === 'nonce'));
  const nonceTag = ['nonce', '0', String(target)];
  const candidate = { ...template, pubkey, tags: [...baseTags, nonceTag] };
  let nonce = randomStartNonce();
  let tries = 0;
  while (true) {
    nonceTag[1] = String(nonce);
    const id = NT().getEventHash(candidate);
    if (countLeadingZeroBits(id) >= target) {
      return { ...template, tags: [...baseTags, ['nonce', String(nonce), String(target)]] };
    }
    nonce++;
    tries++;
    if (yieldEvery > 0 && tries % yieldEvery === 0) {
      await new Promise(r => setTimeout(r, 0));
    }
  }
}
