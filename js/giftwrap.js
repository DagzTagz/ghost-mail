// NIP-17 private DMs (kind 14 rumor -> kind 13 seal -> kind 1059 gift wrap), using NIP-44.
// Built through the NIP-07 extension so the user's private key never enters the page.
// The only key created here is the one-time random wrapper key, which is wiped after use.
import { getSigner, getValidatedPublicKey } from './signer.js';
import { RELAYS, getPool, queryRelays } from './relays.js';
import { DEFAULT_POW_DIFFICULTY, mineEventPow, verifyPoW } from './pow.js';
import { safeJsonParse, isPrintableAscii } from './sanitize.js';

const NT = () => globalThis.NostrTools;
export const INBOX_READ_FAILED_MSG = 'Could not load messages. Try again in a moment.';
const HEX64 = /^[0-9a-f]{64}$/;

export const MAX_WRAP_CONTENT = 100000;   // refuse oversized payloads before decrypting
export const MAX_WRAPS_PER_CHECK = 200;   // cap how many not-yet-tried wraps one inbox check will open
export const MAX_RUMOR_TAGS = 100;        // refuse events with huge tag arrays
export const MAX_PER_SENDER_SESSION = 20; // stop showing more messages from one sender after this many per session
const MAX_FOLLOWS = 5000;
const TWO_DAYS_SEC = 2 * 24 * 3600;

const failedWraps = new Set();  // wrap ids that failed to unwrap this session
const openedWraps = new Set();  // wrap ids already handled this session
const seenRumors = new Map();   // messages opened this session, kept in memory only
const senderCounts = new Map(); // opened message count per sender this session
const cappedSenders = new Set();// senders who hit MAX_PER_SENDER_SESSION this session
let cacheOwner = null;          // public key the caches belong to

function randPast() {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  const offset = buf[0] % TWO_DAYS_SEC;
  return Math.floor(Date.now() / 1000) - offset;
}

async function sealAndWrap(rumorJson, target, powDifficulty = DEFAULT_POW_DIFFICULTY) {
  const n = getSigner();
  const seal = await n.signEvent({
    kind: 13, created_at: randPast(), tags: [],
    content: await n.nip44.encrypt(target, rumorJson),
  });
  if (!seal || seal.kind !== 13 || !Array.isArray(seal.tags) || seal.tags.length !== 0 || !NT().verifyEvent(seal)) {
    throw new Error('extension returned an invalid seal event');
  }
  const eph = NT().generateSecretKey();
  try {
    const ephPub = NT().getPublicKey(eph);
    const tpl = {
      kind: 1059, created_at: randPast(), tags: [['p', target]],
      content: NT().nip44.v2.encrypt(JSON.stringify(seal), NT().nip44.v2.utils.getConversationKey(eph, target)),
    };
    const mined = powDifficulty > 0 ? await mineEventPow(tpl, ephPub, powDifficulty) : tpl;
    return NT().finalizeEvent(mined, eph);
  } finally {
    eph.fill(0);
  }
}

export async function sendDM(recipientPub, text, { powDifficulty = DEFAULT_POW_DIFFICULTY } = {}) {
  if (!HEX64.test(recipientPub)) throw new Error('recipient must be a 32-byte hex public key');
  if (!text || !text.trim()) throw new Error('message is empty');
  const me = await getValidatedPublicKey();
  const rumor = {
    kind: 14, pubkey: me, created_at: Math.round(Date.now() / 1000),
    tags: [['p', recipientPub]], content: text,
  };
  rumor.id = NT().getEventHash(rumor); // rumor stays unsigned
  const json = JSON.stringify(rumor);
  const wraps = [await sealAndWrap(json, recipientPub, powDifficulty)];
  if (recipientPub !== me) wraps.push(await sealAndWrap(json, me, powDifficulty)); // copy to self
  // Count deliveries per wrap, so "sent" means the recipient's copy reached a relay.
  const deliver = async (w) => (await Promise.allSettled(getPool().publish(RELAYS, w)))
    .filter(r => r.status === 'fulfilled').length;
  const toRecipient = await deliver(wraps[0]);
  const toSelf = wraps.length > 1 ? await deliver(wraps[1]) : null;
  if (toRecipient === 0) throw new Error('no relay accepted the message for the recipient');
  return {
    id: rumor.id, accepted: toRecipient + (toSelf || 0), attempted: RELAYS.length * wraps.length,
    recipientRelays: toRecipient, selfRelays: toSelf, relayCount: RELAYS.length, powDifficulty,
  };
}

export async function unwrap(wrap, { minPow = 0 } = {}) {
  const n = getSigner();
  if (!wrap || wrap.kind !== 1059) throw new Error('not a gift wrap');
  if (typeof wrap.content !== 'string' || wrap.content.length > MAX_WRAP_CONTENT) throw new Error('bad size');
  if (!Array.isArray(wrap.tags) || wrap.tags.length > MAX_RUMOR_TAGS) throw new Error('bad wrap tags');
  if (minPow > 0 && !verifyPoW(wrap, minPow)) throw new Error('insufficient pow');
  if (!NT().verifyEvent(wrap)) throw new Error('bad wrap signature');
  const seal = safeJsonParse(await n.nip44.decrypt(wrap.pubkey, wrap.content));
  if (!seal || typeof seal !== 'object') throw new Error('bad seal');
  if (seal.kind !== 13 || !Array.isArray(seal.tags) || seal.tags.length !== 0) throw new Error('bad seal');
  if (typeof seal.content !== 'string' || seal.content.length > MAX_WRAP_CONTENT) throw new Error('bad seal size');
  if (!NT().verifyEvent(seal)) throw new Error('bad seal signature');
  const rumor = safeJsonParse(await n.nip44.decrypt(seal.pubkey, seal.content));
  if (!rumor || typeof rumor !== 'object') throw new Error('bad rumor');
  if (rumor.pubkey !== seal.pubkey) throw new Error('sender mismatch'); // NIP-17 MUST check
  if (rumor.kind !== 14) throw new Error('not a chat message');
  if ('sig' in rumor) throw new Error('rumor must be unsigned'); // NIP-59: the inner event MUST be unsigned
  if (!Number.isInteger(rumor.created_at) || rumor.created_at < 0) throw new Error('bad rumor time');
  if (!Array.isArray(rumor.tags) || rumor.tags.length > MAX_RUMOR_TAGS ||
      !rumor.tags.every(t => Array.isArray(t) && t.every(v => typeof v === 'string'))) {
    throw new Error('bad rumor tags');
  }
  if (rumor.id !== NT().getEventHash(rumor)) throw new Error('bad rumor id');
  if (typeof rumor.content !== 'string' || rumor.content.length > MAX_WRAP_CONTENT) throw new Error('bad content');
  // Only show messages that were addressed to us, or written by us (our own copy).
  const me = await getValidatedPublicKey();
  const addressedToMe = rumor.tags.some(t => t[0] === 'p' && t[1] === me);
  if (rumor.pubkey !== me && !addressedToMe) throw new Error('not addressed to us');
  return rumor;
}

// Optional: read the user's public kind-3 follow list from the fixed relays.
// Only called when the user turns on "Also trust people I follow".
export async function fetchFollows(myPub) {
  if (!HEX64.test(String(myPub || ''))) return new Set();
  const events = await getPool().querySync(RELAYS, { kinds: [3], authors: [myPub], limit: 5 });
  const valid = events
    .filter(e => e && e.kind === 3 && e.pubkey === myPub && Array.isArray(e.tags) && NT().verifyEvent(e))
    .sort((a, b) => b.created_at - a.created_at);
  const follows = new Set();
  if (!valid.length) return follows;
  for (const tag of valid[0].tags) {
    if (follows.size >= MAX_FOLLOWS) break;
    if (Array.isArray(tag) && tag[0] === 'p' && typeof tag[1] === 'string' && HEX64.test(tag[1])) {
      follows.add(tag[1]);
    }
  }
  return follows;
}

export async function fetchDMs({ blocked = new Set(), minPow = 0, maxPerSender = MAX_PER_SENDER_SESSION } = {}) {
  const me = await getValidatedPublicKey();
  // The extension's active account can change without a reload. Never show one account's
  // cached messages to another account.
  if (cacheOwner !== me) { clearDMCache(); cacheOwner = me; }
  const read = await queryRelays({ kinds: [1059], '#p': [me] });
  // If no relay finished the read (CLOSED, unreachable, or timed out), say so instead of 'No messages yet'.
  if (!read.ok) throw new Error(INBOX_READ_FAILED_MSG);
  const wraps = read.events;
  // The same wrap can arrive from both relays: open each wrap id once.
  const unique = [...new Map(wraps.filter(w => w && typeof w.id === 'string').map(w => [w.id, w])).values()];
  // Wrap created_at is randomized up to 2 days back, so it says nothing about arrival order.
  // Skip wraps this session already tried so junk is not decrypted again.
  const untried = unique.filter(w => !failedWraps.has(w.id) && !openedWraps.has(w.id));
  // Pre-decrypt PoW check: drop wraps below minPow before any decryption, without marking them failed
  // so lowering minPow later still lets the user open them.
  let powSkipped = 0;
  const eligible = [];
  for (const w of untried) {
    if (minPow > 0 && !verifyPoW(w, minPow)) { powSkipped++; continue; }
    eligible.push(w);
  }
  const todo = eligible.slice(0, MAX_WRAPS_PER_CHECK);
  let blockedDropped = 0;
  for (const w of todo) {
    try {
      const r = await unwrap(w, { minPow });
      openedWraps.add(w.id);
      if (r.pubkey !== me && blocked.has(r.pubkey)) {
        blockedDropped++;
        continue;
      }
      if (r.pubkey !== me) {
        if (!seenRumors.has(r.id)) {
          const count = senderCounts.get(r.pubkey) || 0;
          if (count >= maxPerSender) {
            cappedSenders.add(r.pubkey);
            continue;
          }
          senderCounts.set(r.pubkey, count + 1);
          seenRumors.set(r.id, r);
        }
      } else {
        seenRumors.set(r.id, r);
      }
    } catch {
      failedWraps.add(w.id); /* not ours, corrupt, or unsupported: skip */
    }
  }
  // Include messages opened on earlier checks, excluding anyone currently blocked.
  const all = [...seenRumors.values()]
    .filter(r => r.pubkey === me || !blocked.has(r.pubkey))
    .sort((a, b) => a.created_at - b.created_at);
  all.skippedWraps = eligible.length - todo.length;
  all.powSkipped = powSkipped;
  all.blockedDropped = blockedDropped;
  all.cappedSenders = [...cappedSenders].filter(p => !blocked.has(p));
  return all;
}

// Route opened messages into main inbox (known senders + own messages) vs Requests (unknown senders).
export function classifyMessages(messages, { myPub, known = new Set(), blocked = new Set(), follows = new Set() } = {}) {
  const inbox = [];
  const requests = [];
  for (const m of messages) {
    if (m.pubkey === myPub) { inbox.push(m); continue; }
    if (blocked.has(m.pubkey)) continue;
    if (known.has(m.pubkey) || follows.has(m.pubkey)) inbox.push(m);
    else requests.push(m);
  }
  return { inbox, requests };
}

// Forget everything this module cached for the session. Called by "Burn This Session".
export function clearDMCache() {
  failedWraps.clear();
  openedWraps.clear();
  seenRumors.clear();
  senderCounts.clear();
  cappedSenders.clear();
  cacheOwner = null;
}

// Accepts npub1... or 64-char hex. Rejects non-ASCII / homoglyph input. Returns lowercase hex.
export function parsePubkey(input) {
  const s = String(input || '').trim();
  if (!s) throw new Error('recipient must be an npub1... or 64-character hex public key');
  if (!isPrintableAscii(s)) {
    throw new Error('recipient contains non-ASCII or look-alike characters; paste a plain npub1... or hex key');
  }
  if (/^[0-9a-fA-F]{64}$/.test(s)) return s.toLowerCase();
  if (s.toLowerCase().startsWith('npub1')) {
    const d = NT().nip19.decode(s.toLowerCase());
    if (d.type === 'npub') return d.data;
  }
  throw new Error('recipient must be an npub1... or 64-character hex public key');
}

export function toNpub(hex) {
  return NT().nip19.npubEncode(hex);
}
