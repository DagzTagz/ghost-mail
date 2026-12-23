// Privacy Alt helpers: which identity is active, and the optional local nickname.
// Pure functions, no storage and no network. Ghost Mail never creates, holds, or stores a private key.

export const NICKNAME_MAX = 24;

// Short form of an npub for the header, for example "npub1abcd...wxyz".
export function shortNpub(npub) {
  const s = String(npub || '');
  if (!/^npub1[0-9a-z]+$/.test(s) || s.length < 24) return '';
  return s.slice(0, 12) + '...' + s.slice(-6);
}

// Clean a nickname typed by the user: printable ASCII only (no bidi, zero-width, or control
// characters), whitespace collapsed, trimmed, and cut to NICKNAME_MAX characters.
// Returns { nickname, changed } where changed is true if anything was removed or shortened.
export function cleanNickname(input) {
  const original = String(input ?? '');
  let s = original.replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim();
  if (s.length > NICKNAME_MAX) s = s.slice(0, NICKNAME_MAX).trim();
  return { nickname: s, changed: s !== original };
}

// Compare the identity the page last connected with and the one the signer reports now.
// "initial": nothing was connected before. "same": unchanged. "changed": the signer switched accounts.
export function compareIdentity(previousPub, nextPub) {
  if (!previousPub) return 'initial';
  return previousPub === nextPub ? 'same' : 'changed';
}

// Label shown in the header and the Identity panel, for example "Privacy Alt (npub1abcd...wxyz)".
export function identityLabel(short, nickname) {
  const n = cleanNickname(nickname).nickname;
  return n ? n + ' (' + short + ')' : short;
}
