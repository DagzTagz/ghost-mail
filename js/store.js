// Local-only storage for known senders, private block list, spam settings, and an optional nickname.
// Stored under one localStorage key ("ghostMailData"), scoped per user public key.
// Never published to relays. No keys or message text are ever stored here.
import { safeJsonParse } from './sanitize.js';
import { clearUnlock } from './unlock.js';
import { cleanNickname } from './identity.js';

export const STORAGE_KEY = 'ghostMailData';
const HEX64 = /^[0-9a-f]{64}$/;
const ALLOWED_POW = new Set([0, 8, 12, 16]);

function defaultAccount() {
  return { known: new Set(), blocked: new Set(), settings: { trustFollows: false, minPow: 0 }, nickname: '' };
}

function readRaw(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    if (!raw) return { v: 1, accounts: Object.create(null) };
    const parsed = safeJsonParse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.accounts || typeof parsed.accounts !== 'object') {
      return { v: 1, accounts: Object.create(null) };
    }
    return parsed;
  } catch {
    return { v: 1, accounts: Object.create(null) };
  }
}

function writeRaw(data, storage = globalThis.localStorage) {
  try {
    if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch { /* storage blocked or full: settings apply to this page view only */ }
}

function cleanPubList(list) {
  const out = new Set();
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string' && HEX64.test(item)) out.add(item);
    }
  }
  return out;
}

export function loadAccountData(myPub, storage = globalThis.localStorage) {
  if (!HEX64.test(String(myPub || ''))) return defaultAccount();
  const raw = readRaw(storage);
  const entry = Object.prototype.hasOwnProperty.call(raw.accounts, myPub) ? raw.accounts[myPub] : null;
  if (!entry || typeof entry !== 'object') return defaultAccount();
  const known = cleanPubList(entry.known);
  const blocked = cleanPubList(entry.blocked);
  // Blocked always wins over known if both somehow exist.
  for (const b of blocked) known.delete(b);
  const s = entry.settings && typeof entry.settings === 'object' ? entry.settings : {};
  const minPow = ALLOWED_POW.has(Number(s.minPow)) ? Number(s.minPow) : 0;
  return {
    known,
    blocked,
    settings: { trustFollows: Boolean(s.trustFollows), minPow },
    // Optional local nickname for this pubkey (for example "Main" or "Privacy Alt"). Never published.
    nickname: typeof entry.nickname === 'string' ? cleanNickname(entry.nickname).nickname : '',
  };
}

function saveAccountData(myPub, acct, storage = globalThis.localStorage) {
  if (!HEX64.test(String(myPub || ''))) return;
  const raw = readRaw(storage);
  raw.v = 1;
  raw.accounts[myPub] = {
    known: [...acct.known],
    blocked: [...acct.blocked],
    settings: {
      trustFollows: Boolean(acct.settings.trustFollows),
      minPow: ALLOWED_POW.has(Number(acct.settings.minPow)) ? Number(acct.settings.minPow) : 0,
    },
  };
  const nickname = cleanNickname(acct.nickname).nickname;
  if (nickname) raw.accounts[myPub].nickname = nickname;
  writeRaw(raw, storage);
}

export function addKnown(myPub, pubkey, storage = globalThis.localStorage) {
  if (!HEX64.test(String(pubkey || ''))) return loadAccountData(myPub, storage);
  const acct = loadAccountData(myPub, storage);
  acct.blocked.delete(pubkey);
  acct.known.add(pubkey);
  saveAccountData(myPub, acct, storage);
  return acct;
}

export function addBlocked(myPub, pubkey, storage = globalThis.localStorage) {
  if (!HEX64.test(String(pubkey || ''))) return loadAccountData(myPub, storage);
  const acct = loadAccountData(myPub, storage);
  acct.known.delete(pubkey);
  acct.blocked.add(pubkey);
  saveAccountData(myPub, acct, storage);
  return acct;
}

export function removeBlocked(myPub, pubkey, storage = globalThis.localStorage) {
  const acct = loadAccountData(myPub, storage);
  acct.blocked.delete(pubkey);
  saveAccountData(myPub, acct, storage);
  return acct;
}

export function updateSettings(myPub, partial, storage = globalThis.localStorage) {
  const acct = loadAccountData(myPub, storage);
  if ('trustFollows' in partial) acct.settings.trustFollows = Boolean(partial.trustFollows);
  if ('minPow' in partial) {
    const n = Number(partial.minPow);
    acct.settings.minPow = ALLOWED_POW.has(n) ? n : 0;
  }
  saveAccountData(myPub, acct, storage);
  return acct;
}

// Save (or with an empty value, remove) the local nickname for one pubkey.
export function setNickname(myPub, nickname, storage = globalThis.localStorage) {
  const acct = loadAccountData(myPub, storage);
  acct.nickname = cleanNickname(nickname).nickname;
  saveAccountData(myPub, acct, storage);
  return acct;
}

// Wipe all Ghost Mail data stored in this browser (localStorage + sessionStorage unlock flag).
export function clearAllDeviceData(storage = globalThis.localStorage) {
  try { if (storage) storage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  clearUnlock();
}
