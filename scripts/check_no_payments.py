#!/usr/bin/env python3
"""Fail CI if zap/payment/wallet/Lightning code appears anywhere in the repo, including vendor/.

This is a tripwire, not proof. It scans every text file (any extension), normalizes
Unicode look-alike letters and JavaScript/JSON \\uXXXX and \\xXX escapes, and also
checks a copy of each line with spaces, quotes and "+" removed, so split words like
"za" + "p" are caught. Human review is still required.
"""
import os, re, sys, unicodedata

SKIP_DIRS = {".git", "node_modules"}
# The vendored bundle is a minimal build with no payment code, so it is scanned too.
# check_vendor_hash.py also pins it.
SKIP_FILES = {
    "scripts/check_no_payments.py",
    "package-lock.json",
}
POLICY = re.compile(r"no payments, zaps, or wallets, by design\.?", re.I)   # allowed in docs
PATTERNS = {
    "zap": re.compile(r"zap", re.I),
    "lnurl": re.compile(r"ln[\s_-]?url|\blud(?:06|16)\b", re.I),
    "bolt11": re.compile(r"bolt\s?11|\bln(?:bc|tb|bcrt|tbs)\d", re.I),
    "lightning": re.compile(r"lightning", re.I),
    "nwc/nip47": re.compile(r"\bnwc\b|nostr[\s_-]?wallet[\s_-]?connect|nostr\+walletconnect|nip[\s_-]?47\b", re.I),
    "webln": re.compile(r"webln", re.I),
    "wallet": re.compile(r"wallet", re.I),
    "invoice/sats": re.compile(r"\binvoice|\bsats?\b|\bsatoshi", re.I),
    "kind 9734/9735": re.compile(r"\b973[45]\b"),
    "nip57": re.compile(r"nip[\s_-]?57\b", re.I),
    "cashu/ecash": re.compile(r"cashu|\becash\b|\bnutzap|\b737[456]\b", re.I),
}
# Common Cyrillic and Greek look-alikes, so "z<cyrillic a>p" is still caught.
LOOKALIKE = str.maketrans({
    "\u0430": "a", "\u0435": "e", "\u043e": "o", "\u0440": "p", "\u0441": "c", "\u0443": "y",
    "\u0445": "x", "\u0456": "i", "\u0458": "j", "\u0455": "s", "\u0410": "A", "\u0412": "B",
    "\u0415": "E", "\u041a": "K", "\u041c": "M", "\u041d": "H", "\u041e": "O", "\u0420": "P",
    "\u0421": "C", "\u0422": "T", "\u0425": "X", "\u03b1": "a", "\u03bf": "o",
})
ESCAPE = re.compile(r"\\u\{?([0-9a-fA-F]{1,6})\}?|\\x([0-9a-fA-F]{2})")
JOINERS = re.compile(r"[\s'\"`+]")


def decode_escapes(text):
    def one(m):
        try:
            return chr(int(m.group(1) or m.group(2), 16))
        except (ValueError, OverflowError):
            return m.group(0)
    return ESCAPE.sub(one, text)


def normalize(text):
    text = decode_escapes(text)
    text = unicodedata.normalize("NFKC", text)
    return text.translate(LOOKALIKE)


def is_binary(data):
    return b"\x00" in data[:8192]


def scan_line(line):
    found = []
    norm = normalize(line)
    joined = JOINERS.sub("", norm)
    for name, rx in PATTERNS.items():
        if rx.search(norm) or rx.search(joined):
            found.append(name)
    return found


def main(root):
    hits = []
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for f in files:
            p = os.path.join(d, f)
            rel = os.path.relpath(p, root).replace(os.sep, "/")
            if rel in SKIP_FILES:
                continue
            with open(p, "rb") as fh:
                data = fh.read()
            if is_binary(data):
                continue
            text = POLICY.sub("", data.decode("utf-8", errors="ignore"))
            for n, line in enumerate(text.splitlines(), 1):
                for name in scan_line(line):
                    hits.append(f"{rel}:{n}: {name}: {line.strip()[:120]}")
    if hits:
        print("Payment-related terms found. This project has no payments, zaps, or wallets, by design.")
        print("\n".join(hits))
        return 1
    print("OK: guard passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "."))
