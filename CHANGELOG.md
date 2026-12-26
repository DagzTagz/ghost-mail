# Changelog

All notable changes to Ghost Mail are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- Replaced `wss://relay.damus.io` with `wss://relay.primal.net` as the second fixed relay (final set: `wss://nos.lol` and `wss://relay.primal.net`), because `relay.damus.io` accepted kind 1059 gift wraps without serving them back on read.
- Sending now counts delivery for the recipient's copy and your own copy separately. The page only says "Sent" if the recipient's copy reached at least one relay.
- Inbox checks open each wrapped item only once per session, skip items that already failed, and open at most 200 new items per check. The status line says how many were not checked yet.
- Stricter checks on received messages: the inner message must be unsigned, have a valid time and well-formed tags, and be written by you or addressed to you.
- "Burn This Session" also clears the messages kept in memory for the session. The in-memory cache is reset if the active account in the extension changes.
- The no-payments guard scans every text file of any type, including the vendored bundle, and catches more spellings and encodings.
- GitHub Actions are pinned to full commit SHAs.
- The vendored nostr-tools 2.26.1 bundle is now a minimal build that contains only what Ghost Mail and its tests use. It no longer contains the nostr-tools modules for payments. See `scripts/build-vendor/README.md` and `vendor/THIRD-PARTY-NOTICES.md`.

### Fixed
- "Publish my inbox relays" no longer treats a failed read of your current inbox relay list (kind 10050) as "no list published". If the relays answer CLOSED, cannot be reached, or do not finish answering in time, Ghost Mail now says "Could not check your current inbox relay list, so nothing was published. Try again in a moment." and publishes nothing, so relays you set up in other apps are not replaced without asking.
- "Keep my other relays too" no longer drops relays silently when your list plus the Ghost Mail relays would be more than 10 relays. It now shows exactly which relays would not fit and asks you to confirm before publishing. Inbox relay lists longer than 10 relays are read in full.
- "Check for Messages" now says "Could not load messages. Try again in a moment." instead of "No messages yet." when no relay finishes answering the inbox request.

### Added
- Added the "Disclosures and terms of use" panel to `mailer.html`, between the main content and the footer, and the line "This is for fun and Live Action Role Play ONLY!" to the "What the relays can still see" note, matching the live game page.
- "Publish my inbox relays" control in the Identity panel (NIP-17 kind 10050): reads the active identity's list from the Ghost Mail relays, publishes `wss://nos.lol` and `wss://relay.primal.net` through the signer, asks for confirmation with a "Keep my other relays too" option before replacing a list that names other relays, and shows a non-blocking note on send if the recipient's published list does not include the Ghost Mail relays (`js/inbox-relays.js`).
- `GET-STARTED.md`, a beginner guide with step-by-step instructions and limitations.
- `ROADMAP.md`, with v0.2 spam controls marked built and future items listed as planned.
- v0.2 spam controls: collapsed Requests section with Accept/Block, private localStorage block list and Manage blocked view, optional off-by-default kind-3 follow list trust, per-sender session cap (20 messages), 12-bit NIP-13 proof of work on send, and optional off-by-default pre-decrypt NIP-13 PoW filter on receive.
- "Clear All Ghost Mail Data on This Device" button with inline confirmation (separate from "Burn This Session").
- Content hardening: Unicode bidi/zero-width removal with visible warning note, homoglyph npub rejection, prototype-pollution-safe JSON parsing, and tag-array size limits.
- Privacy Alt support: "Active identity" display in the header (optional local nickname plus short npub), detection of an account change in the signer when returning to the tab or clicking "Check Active Identity" (the previous identity's messages and cache are cleared), an optional local nickname per identity stored only in localStorage and removed by Clear All Data, and a collapsible "Privacy Alt guide" in the Identity panel.
- `GET-STARTED.md`: "Privacy Alt" section, now based on a second browser profile named "Privacy Alt" with its own nos2x and its own key, with disclosures.
- nos2x is the recommended signer in `GET-STARTED.md`, `README.md`, and the in-page Privacy Alt guide. Other NIP-07 signers that support NIP-44 may also work, but the guide covers nos2x.
- `GET-STARTED.md`: new first section "Set up a test identity in nos2x (do this first)", with beginner steps for a separate "Ghost Mail Test" browser profile, installing and pinning the signer, creating and backing up a test key, connecting, checking the active identity, naming it "Test", sending a test message to yourself, and removing the test identity afterwards.
- `ROADMAP.md`: added "Next: Amber support via NIP-46 remote signing (planned, not built)".
- Clickjacking protection: `js/framebust.js`, loaded first in the head of `mailer.html` with Subresource Integrity. The page starts hidden (`html.gm-cloaked` in `css/mailer.css`) and is shown only when it is the top-level window. If framed, it stays hidden, shows a short notice, and tries to open itself as the top-level page. With JavaScript off, a `<noscript>` message says Ghost Mail needs JavaScript.

## [0.1.0] - 2026-12-23

### Added
- Ghost Mail page (`mailer.html`) with a Ghost Protocol game lock. It compares the SHA-256 of the entered passphrase with a stored hash, and keeps the unlocked flag in sessionStorage only.
- NIP-17 private direct messages (kind 14 rumor, kind 13 seal, kind 1059 gift wrap) encrypted with NIP-44, built through a NIP-07 browser extension so the page never sees a private key.
- A copy of each sent message wrapped to the sender, so sent messages appear in the inbox.
- Inbox that fetches kind 1059 events addressed to the user, verifies wrap, seal, sender match and rumor id, and renders messages with `textContent` only.
- Clear messages when no NIP-07 extension is found, or when the extension lacks NIP-44.
- "Burn This Session" button that clears in-memory messages and locks the channel again.
- Fixed public relays: `wss://relay.damus.io` and `wss://nos.lol`.
- Content-Security-Policy meta tag; no inline scripts; vendored nostr-tools 2.26.1 pinned by SHA-384.
- CI guards: `scripts/check_no_payments.py` and `scripts/check_vendor_hash.py`.
- Tests with a mock NIP-07 extension and a local relay (`tests/giftwrap.test.mjs`).
- Project docs: README, ETHOS, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, issue and pull request templates.

[0.1.0]: https://github.com/DagzTagz/ghost-mail/releases/tag/v0.1.0
