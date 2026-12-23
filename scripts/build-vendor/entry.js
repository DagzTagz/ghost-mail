// Entry file for the minimal vendored nostr-tools bundle used by Ghost Mail.
// Only the parts Ghost Mail and its tests use are re-exported, so unrelated
// nostr-tools modules that Ghost Mail does not need are left out.
export {
  generateSecretKey,
  getPublicKey,
  finalizeEvent,
  getEventHash,
  verifyEvent,
} from 'nostr-tools/pure';
export * as nip44 from 'nostr-tools/nip44';
export * as nip19 from 'nostr-tools/nip19';
export { SimplePool } from 'nostr-tools/pool';
// Used only by tests/giftwrap.test.mjs, to check that nostr-tools can decode our wraps.
export * as nip17 from 'nostr-tools/nip17';
