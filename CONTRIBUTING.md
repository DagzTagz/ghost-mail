# Contributing

**No payments, zaps, or wallets, by design.**

- Pull requests that add any payment, tipping or checkout feature **get closed**, including anything the CI guard flags.
- The CI guard (`scripts/check_no_payments.py`) fails the build if such code appears.
- Keep it static and browser-only: no backend, no third-party scripts, no private keys in the page or in storage.
- Use standard, published cryptography only (NIP-44 / NIP-17 as specified). Do not invent crypto.
- Run `npm test` and `npm run guard` before opening a pull request.
- Contributions are accepted under the Apache-2.0 license.
