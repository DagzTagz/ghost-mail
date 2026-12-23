# Third-party notices for the vendored bundle

`vendor/nostr-tools-2.26.1.bundle.js` is a minimal build of nostr-tools 2.26.1.
It is produced by `scripts/build-vendor/` and bundles code from these packages:

| Package | Version | License | License file |
|---|---|---|---|
| nostr-tools | 2.26.1 | Unlicense (public domain) | `vendor/nostr-tools-LICENSE.txt` |
| @noble/ciphers | 2.1.1 | MIT | `vendor/THIRD-PARTY-MIT-LICENSE.txt` (second text) |
| @noble/curves | 2.0.1 | MIT | `vendor/THIRD-PARTY-MIT-LICENSE.txt` (first text) |
| @noble/hashes | 2.0.1 | MIT | `vendor/THIRD-PARTY-MIT-LICENSE.txt` (first text) |
| @scure/base | 2.0.0 | MIT | `vendor/THIRD-PARTY-MIT-LICENSE.txt` (second text) |

The MIT packages are by Paul Miller (https://paulmillr.com). `@noble/ciphers` and `@scure/base` also
carry a copyright line for Thomas Pornin. Both license texts are copied unchanged into
`vendor/THIRD-PARTY-MIT-LICENSE.txt`, separated by a line of dashes.

The bundle contains only these nostr-tools modules: `pure`, `nip44`, `nip19`, `pool` (with the relay
and pool code it needs), and `nip17` (used only by the tests). It does not contain the nostr-tools
modules for payments or deprecated encryption.
