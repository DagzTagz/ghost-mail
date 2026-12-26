// NIP-17 "DM inbox relays" list (kind 10050).
// Other Nostr apps, such as Amethyst, look up a recipient's kind 10050 list to learn which
// relays to deliver private messages to. If an identity has no list, or lists relays Ghost Mail
// does not read, replies from those apps may never show up here.
// Everything here talks only to the fixed Ghost Mail relays (js/relays.js), so the page's
// Content-Security-Policy connect-src list does not change.
import { getSigner, getValidatedPublicKey } from './signer.js';
import { RELAYS, getPool, queryRelays } from './relays.js';
import { isPrintableAscii } from './sanitize.js';

const NT = () => globalThis.NostrTools;
const HEX64 = /^[0-9a-f]{64}$/;

export const INBOX_RELAYS_KIND = 10050;
export const MAX_LISTED_RELAYS = 10;   // most relay URLs in one published list
export const MAX_RELAY_URL_LENGTH = 200;
export const READ_FAILED_MSG = 'the relays did not finish answering';

// The relays Ghost Mail publishes as an identity's DM inbox. Always the real public relay URLs,
// even when tests point RELAYS at a local relay.
export function ghostMailInboxRelays() {
  return ['wss://nos.lol', 'wss://relay.primal.net'];
}

// A relay URL from someone's list is accepted only if it is a plain wss:// URL with a host,
// no spaces, no user name or password, printable ASCII only, and not too long.
export function isValidRelayUrl(url) {
  if (typeof url !== 'string' || !url || url.length > MAX_RELAY_URL_LENGTH) return false;
  if (!isPrintableAscii(url) || /\s/.test(url)) return false;
  if (!/^wss:\/\/[^/?#@]+/i.test(url)) return false;
  if (/[<>"'`\\{}|^]/.test(url)) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'wss:' && Boolean(u.hostname) && !u.username && !u.password;
  } catch {
    return false;
  }
}

// Compare relay URLs loosely: ignore case in the scheme and host, and a trailing slash.
export function normalizeRelayUrl(url) {
  const s = String(url || '').trim();
  try {
    const u = new URL(s);
    const path = u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '');
    return u.protocol.toLowerCase() + '//' + u.host.toLowerCase() + path + u.search;
  } catch {
    return s.toLowerCase().replace(/\/+$/, '');
  }
}

function uniqueRelays(list) {
  const seen = new Set();
  const out = [];
  for (const r of list) {
    const k = normalizeRelayUrl(r);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}

// Relay URLs listed in a kind 10050 event: valid wss:// ones only, de-duplicated.
// Every listed relay is kept, so a long list is never silently cut short when it is read.
export function relayUrlsFromEvent(ev) {
  const urls = [];
  for (const t of (ev && Array.isArray(ev.tags)) ? ev.tags : []) {
    if (Array.isArray(t) && t[0] === 'relay' && isValidRelayUrl(t[1])) urls.push(t[1]);
  }
  return uniqueRelays(urls);
}

// Read the newest valid kind 10050 for a public key from the Ghost Mail relays.
// Returns null when none is found.
// Throws if no Ghost Mail relay finished the read (CLOSED, connection failure, or timeout),
// so a failed read is never mistaken for "no list published".
export async function fetchInboxRelayList(pubkey) {
  if (!HEX64.test(String(pubkey || ''))) return null;
  const read = await queryRelays({ kinds: [INBOX_RELAYS_KIND], authors: [pubkey] });
  if (!read.ok) throw new Error(READ_FAILED_MSG);
  const valid = read.events
    .filter(e => e && e.kind === INBOX_RELAYS_KIND && e.pubkey === pubkey && Array.isArray(e.tags) && NT().verifyEvent(e))
    // Newest wins. On a tie, NIP-01 keeps the event with the lowest id.
    .sort((a, b) => (b.created_at - a.created_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!valid.length) return null;
  return { event: valid[0], relays: relayUrlsFromEvent(valid[0]) };
}

// Status of the signed-in identity's own list.
// 'none'  : no kind 10050 found on the Ghost Mail relays
// 'match' : a list exists and names exactly the Ghost Mail relays
// 'other' : a list exists but names different relays (missing ones, extra ones, or both)
// 'error' : the list could not be read, so it is unknown whether one exists
export async function getInboxRelayStatus(pubkey) {
  const ours = ghostMailInboxRelays();
  let found;
  try {
    found = await fetchInboxRelayList(pubkey);
  } catch {
    return { state: 'error', relays: [], extra: [], missing: [] };
  }
  if (!found) return { state: 'none', relays: [], extra: [], missing: [...ours] };
  const listed = new Set(found.relays.map(normalizeRelayUrl));
  const ourSet = new Set(ours.map(normalizeRelayUrl));
  const missing = ours.filter(r => !listed.has(normalizeRelayUrl(r)));
  const extra = found.relays.filter(r => !ourSet.has(normalizeRelayUrl(r)));
  const state = (!missing.length && !extra.length) ? 'match' : 'other';
  return { state, relays: found.relays, extra, missing };
}

// Replacing is safe without asking only when no existing list would lose relays.
export function needsReplaceConfirm(status) {
  return Boolean(status && status.state === 'other' && status.extra && status.extra.length);
}

// Plan for "Keep my other relays too": the Ghost Mail relays first, then the existing listed relays.
// relays: the ones that fit in the published list (at most MAX_LISTED_RELAYS).
// dropped: existing relays that would not fit. They are reported so they are never dropped silently.
export function planInboxRelayMerge(status) {
  const ours = ghostMailInboxRelays();
  const existing = status && Array.isArray(status.relays) ? status.relays : [];
  const all = uniqueRelays([...ours, ...existing]);
  return { relays: all.slice(0, MAX_LISTED_RELAYS), dropped: all.slice(MAX_LISTED_RELAYS) };
}

// Relay URLs for the new list. mode 'replace' uses only the Ghost Mail relays.
// mode 'merge' keeps the existing listed relays too (Ghost Mail relays first), cut to the cap.
// Use planInboxRelayMerge to also learn which relays would not fit.
export function planInboxRelays(status, mode = 'replace') {
  if (mode === 'merge') return planInboxRelayMerge(status).relays;
  return [...ghostMailInboxRelays()];
}

export function buildInboxRelaysTemplate(relays, now = Math.floor(Date.now() / 1000)) {
  return { kind: INBOX_RELAYS_KIND, created_at: now, tags: relays.map(r => ['relay', r]), content: '' };
}

function sameTags(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
    a.every((t, i) => Array.isArray(t) && Array.isArray(b[i]) && t.length === b[i].length &&
      t.every((v, j) => v === b[i][j]));
}

// Check the event the extension signed before it is published.
export function validateSignedInboxRelays(signed, expectedTags, pubkey) {
  if (!signed || typeof signed !== 'object') throw new Error('extension returned no signed event');
  if (signed.kind !== INBOX_RELAYS_KIND) throw new Error('extension returned an event of the wrong kind');
  if (String(signed.pubkey || '').toLowerCase() !== pubkey) throw new Error('extension signed with a different identity');
  if (signed.content !== '') throw new Error('extension changed the event content');
  if (!sameTags(signed.tags, expectedTags)) throw new Error('extension changed the relay list');
  // Verify a plain copy, so a cached "verified" flag on the extension's object cannot skip the check.
  const copy = {
    id: signed.id, pubkey: signed.pubkey, created_at: signed.created_at, kind: signed.kind,
    tags: signed.tags, content: signed.content, sig: signed.sig,
  };
  if (typeof copy.id !== 'string' || typeof copy.sig !== 'string' || !NT().verifyEvent(copy)) {
    throw new Error('extension returned an invalid signature');
  }
  return true;
}

// Build, sign (in the extension), check, and publish the kind 10050 list to the Ghost Mail relays.
export async function publishInboxRelays(relays) {
  const list = uniqueRelays((relays || []).filter(isValidRelayUrl));
  if (!list.length) throw new Error('no valid relay URLs to publish');
  // Never cut a list quietly: the caller must decide what to leave out and confirm it.
  if (list.length > MAX_LISTED_RELAYS) throw new Error('the list has more than ' + MAX_LISTED_RELAYS + ' relays');
  const me = await getValidatedPublicKey();
  const tpl = buildInboxRelaysTemplate(list);
  const expectedTags = tpl.tags.map(t => [...t]);
  const signed = await getSigner().signEvent(tpl);
  validateSignedInboxRelays(signed, expectedTags, me);
  const results = await Promise.allSettled(getPool().publish(RELAYS, signed));
  const accepted = results.filter(r => r.status === 'fulfilled').length;
  return { id: signed.id, relays: list, accepted, attempted: RELAYS.length };
}

// Look up a recipient's kind 10050 on the Ghost Mail relays only.
// note is true only when they publish a list that names none of the Ghost Mail relays.
// Someone with no list gets no note: their app may fall back to other relays, and we cannot tell.
// If the read fails, this throws; the send flow ignores that and shows no note.
export async function checkRecipientInboxRelays(recipientPub) {
  const found = await fetchInboxRelayList(recipientPub);
  if (!found) return { published: false, relays: [], note: false };
  const ours = new Set(ghostMailInboxRelays().map(normalizeRelayUrl));
  const includesOurs = found.relays.some(r => ours.has(normalizeRelayUrl(r)));
  return { published: true, relays: found.relays, note: !includesOurs };
}

export const RECIPIENT_NOTE =
  " Note: this recipient's published inbox relay list (kind 10050) does not include the Ghost Mail relays, so their app may not see this message.";
