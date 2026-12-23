// Input/output safety helpers: safe JSON parsing and Unicode bidi/zero-width neutralization.

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Bidi override/isolate/mark characters (Trojan Source / visual spoofing) and zero-width chars.
const HIDDEN_UNICODE = /[\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

// Parse JSON while dropping __proto__, constructor, and prototype keys to prevent prototype pollution.
export function safeJsonParse(str) {
  return JSON.parse(str, (key, value) => (DANGEROUS_KEYS.has(key) ? undefined : value));
}

// Strip bidi overrides and zero-width characters from untrusted text before display.
// Returns { text, hadHidden } so the UI can warn the user when characters were removed.
export function sanitizeDisplayText(input) {
  const s = String(input ?? '');
  let hadHidden = false;
  const text = s.replace(HIDDEN_UNICODE, () => {
    hadHidden = true;
    return '';
  });
  return { text, hadHidden };
}

// Check that a string contains only printable ASCII (used to reject homoglyph npub/hex inputs).
export function isPrintableAscii(input) {
  return /^[\x20-\x7E]*$/.test(String(input ?? ''));
}
