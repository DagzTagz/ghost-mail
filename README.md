# Ghost Mail // Sanctuary Channel

**No payments, zaps, or wallets, by design.**

## What it is
Ghost Mail is a small, browser-only encrypted mailer for the DagzTagz cryptography puzzle game.

New here? Read [GET-STARTED.md](GET-STARTED.md) for step-by-step instructions and disclosures.
Planned work is listed in [ROADMAP.md](ROADMAP.md).
It sends and receives private messages over public Nostr relays using **NIP-17** private direct
messages, which are gift-wrapped and encrypted with **NIP-44**. It is static files only: no backend,
no accounts, and no server of ours.

- **Game lock.** The channel opens with the passphrase that decrypts the game's Ghost Protocol file.
  Only the SHA-256 hash of the passphrase is stored in the code. This is a game lock, not real security.
- **Keys stay in your extension.** Signing and NIP-44 encryption happen in a **NIP-07** browser
  extension. The recommended signer is nos2x (on Firefox, nos2x-fox). The page never sees or stores
  your private key, and it has no built-in key. New users can start with "Set up a test identity in
  nos2x (do this first)" in GET-STARTED.md.
- **Messages.** Each text DM is a NIP-17 gift wrap (kind 14 rumor, kind 13 seal, kind 1059 wrap),
  plus a copy wrapped to yourself so sent messages show up in your inbox.
- **Inbox.** Fetches kind 1059 events addressed to you, unwraps and verifies them (signatures,
  sender match, rumor id), and shows them as plain text.
- **Relays.** Two fixed public relays: `wss://nos.lol` and `wss://relay.primal.net`.
- **Inbox relays and other apps (NIP-17 kind 10050).** Other Nostr apps, such as Amethyst, check a
  recipient's kind 10050 "DM inbox relays" list to know where to deliver private messages. In the
  **1. Identity** panel, click **Publish my inbox relays** once per identity so those apps deliver
  replies to `wss://nos.lol` and `wss://relay.primal.net`. If your identity already lists other
  relays, Ghost Mail warns you first and lets you keep those relays too or cancel. On send, Ghost
  Mail also checks the recipient's kind 10050 on the two fixed relays and shows a non-blocking note
  if their list does not include either Ghost Mail relay. Ghost Mail still connects only to its two
  fixed relays.
- **Spam controls.** Unknown senders go to a collapsed Requests section (with Accept and Block). A private block list, known senders, and spam settings are stored only in `localStorage` (`ghostMailData`), never published. Each sender is capped at 20 opened messages per session. Sends add 12-bit NIP-13 proof of work on the outer wrap, with an optional off-by-default pre-decrypt PoW minimum on receive.
- **Burn and Wipe.** "Burn This Session" clears this tab's messages and lock while keeping your local block list and settings; "Clear All Ghost Mail Data on This Device" wipes everything in browser storage.

## Threat model / what relays can see
Ghost Mail protects message **content**. It does not hide all **metadata**.

Protected:
- The message text is encrypted with NIP-44.
- The sender is hidden: each gift wrap is signed by a fresh random key.
- The event timestamps are set up to 2 days in the past.

Still visible to each relay:
- the **recipient's public key** on every message,
- the **IP address** of whoever connects (sender and recipient),
- the **real time** a message arrives,
- roughly **how long** the message is.

The sender posts two wraps, one to the recipient and one to themselves. If both land on the same relay
close together, the relay can guess they are a pair. NIP-17 says relays *should* give gift wraps only
to the recipient after a login check (NIP-42), but public relays do not all do this.

Other limits:
- The page trusts the NIP-07 extension to protect the private key. A malicious extension is outside our control.
- The Ghost Protocol lock can be bypassed by reading the page code.
- A Content-Security-Policy meta tag cannot set `frame-ancestors`. Instead, `js/framebust.js` keeps the page hidden
  until it confirms the page is not shown inside another site's frame. This is a best-effort defense, not a guarantee.

## Quick start (local)
```
git clone https://github.com/DagzTagz/ghost-mail.git
cd ghost-mail
python3 -m http.server 8000
```
Then open http://localhost:8000/mailer.html in a browser with a NIP-07 extension installed.
Serve it over http; ES modules do not load reliably from `file://`.
Want to run it fully on your own machine, or with your own relay? See [LOCAL.md](LOCAL.md).

## Development & tests
```
npm ci             # installs the dev packages: ws (tests), and esbuild + nostr-tools (bundle rebuild only)
npm test           # mock NIP-07 extension + local relay on 127.0.0.1
npm run guard      # vendor hash check + no-payments guard
for f in js/*.js tests/*.mjs; do node --check "$f"; done
```
The tests never touch public relays.
npm run build-vendor   # rebuilds the minimal vendored bundle (see scripts/build-vendor/README.md)

Layout:
```
mailer.html            the page
css/mailer.css         neon/retro styling
js/framebust.js        clickjacking protection (loaded first, keeps the page hidden if framed)
js/ui.js               page logic (renders with textContent only)
js/unlock.js           Ghost Protocol lock (sessionStorage flag only)
js/signer.js           NIP-07 detection and NIP-44 capability check
js/giftwrap.js         NIP-17 send / receive
js/relays.js           fixed relay list
js/inbox-relays.js     NIP-17 kind 10050 inbox relay status, publish, and recipient check
js/pow.js              NIP-13 proof of work mining and verification
js/store.js            local-only known senders, block list, spam settings, and identity nicknames
js/identity.js         active identity label, short npub, and nickname cleaning (Privacy Alt)
js/sanitize.js         safe JSON parsing and Unicode bidi/zero-width filtering
vendor/                minimal vendored nostr-tools 2.26.1 bundle and third-party licenses
scripts/               CI guard scripts and scripts/build-vendor/ (bundle build)
tests/                 gift wrap tests
.github/               workflows, issue templates, pull request template
```

CI has two workflows: `no-payments.yml` (guards) and `ci.yml` (`npm ci`, `node --check`, `npm test`, guards).

## No-payments policy
**No payments, zaps, or wallets, by design.**
Pull requests that add payment, tipping or checkout features get closed. The CI guard
`scripts/check_no_payments.py` fails the build if payment-related code appears. The guard is a
tripwire, not proof, so pull requests still need human review. See ETHOS.md and CONTRIBUTING.md.

## Security
See SECURITY.md. Please report security problems privately.

## License
Apache-2.0 (see LICENSE and NOTICE). The vendored bundle contains nostr-tools (public domain, see
vendor/nostr-tools-LICENSE.txt) and MIT-licensed @noble and @scure packages (see vendor/THIRD-PARTY-NOTICES.md).
