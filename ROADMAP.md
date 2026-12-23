# Roadmap

**No payments, zaps, or wallets, by design.**

## v0.2 spam controls (built)

The spam controls below are built in the current codebase:

- **Separate Requests area.** Messages from unknown senders go to a collapsed Requests section below
  the main inbox. Senders count as known if you have messaged them through Ghost Mail or clicked
  Accept (plus an optional, off-by-default setting to also trust people in your kind 3 follow list).
- **Private block list.** You can block a sender from Requests or the inbox, and unblock them under
  Manage blocked. Stored only in localStorage on this device (scoped per account), never published.
- **Per-sender session limit.** Stops showing more than 20 opened messages from any single sender per
  session and notes it in the UI.
- **NIP-13 proof of work.** Ghost Mail adds 12-bit NIP-13 proof of work on the outer kind 1059 gift
  wrap when sending, and offers an optional, off-by-default pre-decrypt minimum PoW setting on receive
  (checking both leading zero bits and the NIP-13 committed target).

### Explicit exclusions (permanent)

These will never be part of Ghost Mail:

- **No pay-to-message or postage.** Ghost Mail has no payments, zaps, or wallets, by design.
- **No public block lists or reports.**
- **No automatic replies.**

## Privacy Alt (built)

Privacy Alt is a separate Nostr identity. With nos2x, the recommended signer, it is a second browser
profile named "Privacy Alt" with its own nos2x and its own key. Ghost Mail still
never creates, holds, or stores a private key. It only guides the user and shows which identity is active.

- **Active identity in the header.** Shows the optional local nickname and a short npub.
- **Account change detection.** Ghost Mail re-checks the signer's public key when you connect, send,
  check messages, click Check Active Identity, or come back to the tab. If the identity changed, the
  previous identity's in-memory messages and cache are cleared and a note says so.
- **Optional local nickname** per identity (for example "Main" or "Privacy Alt"), stored only in
  localStorage inside `ghostMailData`, removed by Clear All Data, never published.
- **Privacy Alt guide** in the Identity panel, with the IP address and timing limitation and a
  suggestion to use a separate browser profile. Full nos2x steps are in GET-STARTED.md, which also
  starts with "Set up a test identity in nos2x (do this first)".

## Next: Amber support via NIP-46 remote signing (planned, not built)

- **Amber support.** Amber is a signer that does not work as a browser extension. It signs through
  NIP-46 remote signing, where the page sends requests to the signer over a relay. Supporting it would
  mean adding a NIP-46 connection (for example a `bunker://` link or QR code).
- **Own audit required.** NIP-46 support needs its own security audit before release, including how
  the connection's session key is created, held, and cleared.
- **Main key stays out of Ghost Mail.** Ghost Mail will never hold the user's main private key. The
  user's key stays in Amber.

## Planned, not built

- **Kind 10050 inbox relay awareness.** Built: Ghost Mail can check and publish your own kind 10050
  DM inbox relay list and note when a recipient's list on the Ghost Mail relays does not include
  them, without opening the CSP to arbitrary unknown relays.
- **NIP-42 relay authentication.** Support relays that require NIP-42 AUTH before serving kind 1059
  gift wraps.
- **Encrypted backup of local lists.** Optional encrypted export/import of your private block list
  and known senders so they survive clearing browser data.
