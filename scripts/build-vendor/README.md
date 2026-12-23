# Rebuilding the vendored nostr-tools bundle

`vendor/nostr-tools-2.26.1.bundle.js` is a minimal build of nostr-tools 2.26.1. It contains only
what Ghost Mail and its tests use, so unrelated nostr-tools modules are left out.

## What is included

`entry.js` re-exports:

| From | Exports | Used by |
|---|---|---|
| `nostr-tools/pure` | `generateSecretKey`, `getPublicKey`, `finalizeEvent`, `getEventHash`, `verifyEvent` | `js/giftwrap.js`, tests |
| `nostr-tools/nip44` | `nip44.v2.encrypt`, `nip44.v2.decrypt`, `nip44.v2.utils.getConversationKey` | `js/giftwrap.js`, tests |
| `nostr-tools/nip19` | `nip19.decode`, `nip19.npubEncode` | `js/giftwrap.js`, tests |
| `nostr-tools/pool` | `SimplePool` | `js/relays.js` |
| `nostr-tools/nip17` | `nip17.unwrapEvent` | tests only |

The output is an IIFE that sets the global `NostrTools`, the same global the full bundle set.

## Pinned tools

- nostr-tools 2.26.1 (exact version in `package.json` devDependencies)
- esbuild 0.28.2 (exact version in `package.json` devDependencies)

The build script refuses to run if either installed version is different.

## Rebuild

From the repo root:

```
npm ci
npm run build-vendor
```

The equivalent esbuild command is:

```
esbuild scripts/build-vendor/entry.js --bundle --format=iife --global-name=NostrTools --platform=browser --target=es2020 --minify --legal-comments=none --charset=utf8 --outfile=vendor/nostr-tools-2.26.1.bundle.js
```

## Re-verify

```
python3 scripts/check_vendor_hash.py
python3 scripts/check_no_payments.py .
```

The first command prints `vendored library hash ok` if the file matches the SHA-384 pinned in
`scripts/check_vendor_hash.py`. If you intentionally rebuild or update the bundle, put the new
SHA-384 (printed by `npm run build-vendor`, base64) into `EXPECTED` in the same change.
The second command scans the bundle too, because the bundle is no longer exempt from the guard.

See `vendor/THIRD-PARTY-NOTICES.md` for the licenses of the bundled code.
