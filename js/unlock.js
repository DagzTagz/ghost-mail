// Ghost Protocol game lock. Not real security: anyone can read this code.
// Only the SHA-256 of the passphrase is stored here, never the passphrase itself.
export const PASSPHRASE_SHA256 = '7c8dead2d7529d1b83b09e3f5d79292b4a7918c7930e6cb23106ede06cc4aac8';
const FLAG = 'ghostMailUnlocked'; // sessionStorage only; cleared when the tab closes

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

export async function checkPassphrase(input) {
  return (await sha256Hex(String(input).trim())) === PASSPHRASE_SHA256;
}

export function isUnlocked() {
  try { return sessionStorage.getItem(FLAG) === '1'; } catch { return false; }
}

export function setUnlocked() {
  try { sessionStorage.setItem(FLAG, '1'); } catch { /* storage blocked: unlock lasts for this page view only */ }
}

export function clearUnlock() {
  try { sessionStorage.removeItem(FLAG); } catch { /* ignore */ }
}
