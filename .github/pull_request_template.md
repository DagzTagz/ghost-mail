## What does this change?


## Why?


## Checklist
- [ ] `npm ci && npm test` passes.
- [ ] `node --check` passes on every file in `js/` and `tests/`.
- [ ] `python3 scripts/check_no_payments.py .` prints `OK: guard passed.`
- [ ] `python3 scripts/check_vendor_hash.py` prints `vendored library hash ok` (or the vendored library was intentionally updated and the pinned hash changed in the same PR).
- [ ] No private keys are stored or handled by the page; signing stays in the NIP-07 extension.
- [ ] No keys or messages are written to localStorage, sessionStorage or cookies (only the unlock flag in sessionStorage and `ghostMailData` lists/settings in localStorage).
- [ ] Message and user data is rendered with `textContent` only, never `innerHTML`.
- [ ] No inline scripts were added, and the CSP still fits.
- [ ] No payment, tipping or checkout feature is added (No payments, zaps, or wallets, by design).
- [ ] CHANGELOG.md is updated if the change is user-facing.
