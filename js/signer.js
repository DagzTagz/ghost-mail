// NIP-07 extension access. The page never sees or stores a private key.
export const NO_EXTENSION_MSG =
  'No Nostr signer extension found. Install a NIP-07 extension such as nos2x, then reload this page.';
export const NO_NIP44_MSG =
  'Your Nostr extension does not support NIP-44 encryption, which Ghost Mail needs. Update the extension or try nos2x.';

const HEX64_ANY = /^[0-9a-fA-F]{64}$/;

export function signerStatus(win = globalThis.window) {
  const n = win && win.nostr;
  if (!n || typeof n.getPublicKey !== 'function' || typeof n.signEvent !== 'function') {
    return { ok: false, reason: 'no-extension', message: NO_EXTENSION_MSG };
  }
  if (!n.nip44 || typeof n.nip44.encrypt !== 'function' || typeof n.nip44.decrypt !== 'function') {
    return { ok: false, reason: 'no-nip44', message: NO_NIP44_MSG };
  }
  return { ok: true, reason: 'ok', message: 'Nostr extension with NIP-44 found.' };
}

export function getSigner(win = globalThis.window) {
  const s = signerStatus(win);
  if (!s.ok) throw new Error(s.message);
  return win.nostr;
}

export async function getValidatedPublicKey(win = globalThis.window) {
  const raw = await getSigner(win).getPublicKey();
  if (typeof raw !== 'string' || !HEX64_ANY.test(raw)) {
    throw new Error('extension returned an invalid public key');
  }
  return raw.toLowerCase();
}
