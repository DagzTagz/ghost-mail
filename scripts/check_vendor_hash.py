#!/usr/bin/env python3
"""Check that the vendored minimal nostr-tools 2.26.1 bundle is the pinned file."""
import hashlib, base64, sys

EXPECTED = '5WvjVbWkg/4FMGmGuHjY5YomWozjJ8EUk4U6N7GDdFFMiOul92Y1uCCUVIu034K8'
PATH = 'vendor/nostr-tools-2.26.1.bundle.js'

def main():
    exp = base64.b64decode(EXPECTED)
    with open(PATH, 'rb') as fh:
        got = hashlib.sha384(fh.read()).digest()
    ok = got == exp
    print('vendored library hash ok' if ok else 'vendored library hash MISMATCH')
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(main())
