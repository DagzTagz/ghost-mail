# Security Policy

Unofficial DagzTagz project. Not an xAI, SpaceXAI, or Grok product, and not an official product of Nostr or of any relay operator.

Ghost Mail is a small, browser-only encrypted mailer for the DagzTagz puzzle game. It has no server of its own and sends no analytics. The page connects only to the public relays listed in `js/relays.js`.

**No payments, zaps, or wallets, by design.** Ghost Mail does not hold or move funds and is not financial software.

This document is not legal advice. There is no HIPAA claim, no SOC 2 claim, and no certification. Do not use Ghost Mail for emergencies or for health, clinical, financial, legal, or other regulated information.

Ghost Mail uses published cryptography only: NIP-44 encryption and secp256k1 signatures, as specified by the Nostr protocol, through the vendored nostr-tools library. This project does not implement a custom cipher. There is no unpublished algorithm.

No bounty is offered.

The work is provided **AS IS**, under Apache-2.0. There is no warranty of fitness for a particular purpose, no warranty of merchantability, and no warranty of non-infringement.

## Supported versions

| Version | Supported |
|---------|-----------|
| `main` (latest) | Yes. Fixes land here. |
| Older snapshots, forks, and copies hosted elsewhere | Best effort. Report against current `main`. |

## Reporting

Use a private report. Do not open a public issue that contains a private key (`nsec1...`), a token, or a proof of concept that still works.

### Preferred: GitHub private vulnerability report

1. Open https://github.com/DagzTagz/ghost-mail
2. Click the **Security** tab (top row, next to Issues and Pull requests), then **Advisories** in the left sidebar, then **Report a vulnerability**.
3. Direct link: https://github.com/DagzTagz/ghost-mail/security/advisories/new

### If GitHub advisories are unavailable

Email **dagztagz369@proton.me**

Subject: `[SECURITY] ghost-mail`

## Design limits

- The Ghost Protocol lock is a game lock. Anyone can read the page code.
- The page depends on the NIP-07 extension to protect the private key. A malicious or compromised extension is outside our control.
- Relays can still see metadata. See "What relays can still see" in README.md.
- Messages stored on public relays cannot be deleted or recalled by Ghost Mail.
- The vendored library is checked by hash in CI.
