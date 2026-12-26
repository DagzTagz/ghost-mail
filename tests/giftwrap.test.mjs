// Ghost Mail tests: mock NIP-07 extension + local relay (127.0.0.1 only).
// Run: npm test   (needs devDependency "ws": npm install)
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');

// Load the vendored browser bundle the same way the page does (sets globalThis.NostrTools).
vm.runInThisContext(fs.readFileSync(path.join(root, 'vendor/nostr-tools-2.26.1.bundle.js'), 'utf8'), { filename: 'nostr.bundle.js' });
const NT = globalThis.NostrTools;

// ---- local relay (127.0.0.1 only) ----
const PORT = 7791;
const stored = [];
// 'normal', 'closed' (answer every REQ with CLOSED), or 'silent' (never answer a REQ).
let readMode = 'normal';
const wss = new WebSocketServer({ port: PORT, host: '127.0.0.1' });
wss.on('connection', (sock) => {
  sock.on('message', (d) => {
    const m = JSON.parse(d.toString());
    if (m[0] === 'EVENT') { stored.push(m[1]); sock.send(JSON.stringify(['OK', m[1].id, true, ''])); }
    if (m[0] === 'REQ') {
      const [, sub, f] = m;
      if (readMode === 'closed') { sock.send(JSON.stringify(['CLOSED', sub, 'auth-required: login required'])); return; }
      if (readMode === 'silent') return;
      let sent = 0;
      for (const e of stored) {
        if (f.kinds && !f.kinds.includes(e.kind)) continue;
        if (f.authors && !f.authors.includes(e.pubkey)) continue;
        if (f['#p'] && !e.tags.some(t => t[0] === 'p' && f['#p'].includes(t[1]))) continue;
        sock.send(JSON.stringify(['EVENT', sub, e]));
        sent++;
        if (f.limit && sent >= f.limit) break;
      }
      sock.send(JSON.stringify(['EOSE', sub]));
    }
  });
});
await new Promise(r => wss.on('listening', r));

const relays = await import(pathToFileURL(path.join(root, 'js/relays.js')));
relays.RELAYS.splice(0, relays.RELAYS.length, 'ws://127.0.0.1:' + PORT);
const gm = await import(pathToFileURL(path.join(root, 'js/giftwrap.js')));
const signer = await import(pathToFileURL(path.join(root, 'js/signer.js')));
const pow = await import(pathToFileURL(path.join(root, 'js/pow.js')));
const store = await import(pathToFileURL(path.join(root, 'js/store.js')));
const sanitize = await import(pathToFileURL(path.join(root, 'js/sanitize.js')));

// ---- mock NIP-07 extension: it holds the key; the page only calls these methods ----
let decryptCalls = 0;
function mockExtension(sk) {
  const ck = (pk) => NT.nip44.v2.utils.getConversationKey(sk, pk);
  return {
    getPublicKey: async () => NT.getPublicKey(sk),
    signEvent: async (tpl) => NT.finalizeEvent({ ...tpl }, sk),
    nip44: {
      encrypt: async (pk, pt) => NT.nip44.v2.encrypt(pt, ck(pk)),
      decrypt: async (pk, ct) => { decryptCalls++; return NT.nip44.v2.decrypt(ct, ck(pk)); },
    },
  };
}
function mockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    _map: map,
  };
}

const keys = { A: NT.generateSecretKey(), B: NT.generateSecretKey(), C: NT.generateSecretKey(), D: NT.generateSecretKey() };
const pub = Object.fromEntries(Object.entries(keys).map(([k, sk]) => [k, NT.getPublicKey(sk)]));
const as = (who) => { globalThis.window = { nostr: mockExtension(keys[who]) }; };

let passed = 0;
let total = 0;
async function test(name, fn) {
  total++;
  try { await fn(); passed++; console.log('PASS', name); }
  catch (e) { console.log('FAIL', name, '-', e.message); process.exitCode = 1; }
}

const TEXT = 'Ghost Protocol unlocked. Meet at the Sanctuary. <img src=x onerror=alert(1)>';
let sentId;

await test('A -> B: send stores two kind-1059 wraps with random outer keys, NIP-13 PoW, no plaintext', async () => {
  as('A');
  const r = await gm.sendDM(pub.B, TEXT);
  sentId = r.id;
  assert.equal(stored.length, 2);
  assert.ok(stored.every(e => e.kind === 1059));
  assert.ok(stored.every(e => e.pubkey !== pub.A && e.pubkey !== pub.B));
  assert.ok(!JSON.stringify(stored).includes('Sanctuary'));
  assert.deepEqual(stored.map(e => e.tags[0][1]).sort(), [pub.A, pub.B].sort());
  assert.ok(stored.every(e => pow.verifyPoW(e, pow.DEFAULT_POW_DIFFICULTY)));
  console.log('     stored kinds:', stored.map(e => e.kind).join(','), '| relay deliveries accepted:', r.accepted + '/' + r.attempted);
});

await test('compatibility: nostr-tools nip17.unwrapEvent (raw key) decodes our wrap for B', async () => {
  const w = stored.find(e => e.tags[0][1] === pub.B);
  const rumor = NT.nip17.unwrapEvent(w, keys.B);
  assert.equal(rumor.kind, 14);
  assert.equal(rumor.content, TEXT);
  assert.equal(rumor.pubkey, pub.A);
});

await test('B receives the message from A', async () => {
  as('B');
  const msgs = await gm.fetchDMs();
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].content, TEXT);
  assert.equal(msgs[0].pubkey, pub.A);
  assert.equal(msgs[0].id, sentId);
});

await test('A sees the self copy', async () => {
  as('A');
  const msgs = await gm.fetchDMs();
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].content, TEXT);
  assert.equal(msgs[0].pubkey, pub.A);
});

await test('third key C gets 0 messages', async () => {
  as('C');
  const msgs = await gm.fetchDMs();
  assert.equal(msgs.length, 0);
  const w = stored.find(e => e.tags[0][1] === pub.B);
  await assert.rejects(() => gm.unwrap(w));
});

await test('tampered wrap fails', async () => {
  as('B');
  const w = stored.find(e => e.tags[0][1] === pub.B);
  const flipped = structuredClone(w);
  flipped.content = flipped.content.slice(0, -4) + (flipped.content.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  await assert.rejects(() => gm.unwrap(flipped), /bad wrap signature/);
  const i = 30;
  const altered = w.content.slice(0, i) + (w.content[i] === 'A' ? 'B' : 'A') + w.content.slice(i + 1);
  const resigned = NT.finalizeEvent({ kind: 1059, created_at: w.created_at, tags: w.tags, content: altered }, NT.generateSecretKey());
  await assert.rejects(() => gm.unwrap(resigned), /invalid MAC|mac/i);
});

await test('sender mismatch fails (seal signed by C, rumor claims to be from A)', async () => {
  const rumor = { kind: 14, pubkey: pub.A, created_at: Math.round(Date.now() / 1000), tags: [['p', pub.B]], content: 'forged' };
  rumor.id = NT.getEventHash(rumor);
  const enc = (sk, pk, obj) => NT.nip44.v2.encrypt(JSON.stringify(obj), NT.nip44.v2.utils.getConversationKey(sk, pk));
  const seal = NT.finalizeEvent({ kind: 13, created_at: rumor.created_at, tags: [], content: enc(keys.C, pub.B, rumor) }, keys.C);
  const eph = NT.generateSecretKey();
  const wrap = NT.finalizeEvent({ kind: 1059, created_at: rumor.created_at, tags: [['p', pub.B]], content: enc(eph, pub.B, seal) }, eph);
  as('B');
  await assert.rejects(() => gm.unwrap(wrap), /sender mismatch/);
  stored.push(wrap);
  const msgs = await gm.fetchDMs();
  assert.equal(msgs.length, 1, 'forged message must not appear in inbox');
  stored.pop();
});

await test('signer checks: no extension, and extension without nip44', async () => {
  globalThis.window = {};
  let s = signer.signerStatus();
  assert.equal(s.reason, 'no-extension');
  globalThis.window = { nostr: { getPublicKey: async () => '', signEvent: async (x) => x } };
  s = signer.signerStatus();
  assert.equal(s.reason, 'no-nip44');
  as('A');
  assert.equal(signer.signerStatus().ok, true);
});

await test('npub / hex parsing and homoglyph rejection', async () => {
  assert.equal(gm.parsePubkey(NT.nip19.npubEncode(pub.B)), pub.B);
  assert.equal(gm.parsePubkey(pub.B.toUpperCase()), pub.B);
  assert.throws(() => gm.parsePubkey('nsec1notapublickey'));
  // Cyrillic small 'a' (U+0430) disguised inside an npub
  const encB = NT.nip19.npubEncode(pub.B);
  const badNpub = encB.slice(0, 10) + '\u0430' + encB.slice(11);
  assert.throws(() => gm.parsePubkey(badNpub), /non-ASCII|look-alike/i);
});

await test('routing: known senders and follows go to inbox, unknown go to requests, blocked are hidden', async () => {
  const sample = [
    { id: '1', pubkey: pub.B, created_at: 10, content: 'my own' },
    { id: '2', pubkey: pub.A, created_at: 20, content: 'from known A' },
    { id: '3', pubkey: pub.C, created_at: 30, content: 'from unknown C' },
    { id: '4', pubkey: pub.D, created_at: 40, content: 'from blocked D' },
  ];
  const r1 = gm.classifyMessages(sample, { myPub: pub.B, known: new Set([pub.A]), blocked: new Set([pub.D]) });
  assert.deepEqual(r1.inbox.map(m => m.id), ['1', '2']);
  assert.deepEqual(r1.requests.map(m => m.id), ['3']);
  // Enabling follows routes C to inbox when C is followed
  const r2 = gm.classifyMessages(sample, { myPub: pub.B, known: new Set([pub.A]), blocked: new Set([pub.D]), follows: new Set([pub.C]) });
  assert.deepEqual(r2.inbox.map(m => m.id), ['1', '2', '3']);
  assert.equal(r2.requests.length, 0);
});

await test('store: accept, block, unblock, settings persistence, account isolation, and full wipe', async () => {
  const ls = mockStorage();
  store.addKnown(pub.B, pub.A, ls);
  store.addBlocked(pub.B, pub.C, ls);
  store.updateSettings(pub.B, { trustFollows: true, minPow: 12 }, ls);
  const loaded = store.loadAccountData(pub.B, ls);
  assert.equal(loaded.known.has(pub.A), true);
  assert.equal(loaded.blocked.has(pub.C), true);
  assert.equal(loaded.settings.trustFollows, true);
  assert.equal(loaded.settings.minPow, 12);
  // Account A does not see Account B's lists
  const acctA = store.loadAccountData(pub.A, ls);
  assert.equal(acctA.known.size, 0);
  assert.equal(acctA.blocked.size, 0);
  // Blocking a known sender removes them from known
  store.addBlocked(pub.B, pub.A, ls);
  assert.equal(store.loadAccountData(pub.B, ls).known.has(pub.A), false);
  assert.equal(store.loadAccountData(pub.B, ls).blocked.has(pub.A), true);
  // Unblock
  store.removeBlocked(pub.B, pub.A, ls);
  assert.equal(store.loadAccountData(pub.B, ls).blocked.has(pub.A), false);
  // Full wipe
  store.clearAllDeviceData(ls);
  assert.equal(ls.getItem(store.STORAGE_KEY), null);
});

await test('per-sender session limit stops showing extra messages from one sender', async () => {
  stored.length = 0;
  gm.clearDMCache();
  as('C');
  for (let i = 0; i < 5; i++) {
    await gm.sendDM(pub.B, 'msg ' + i, { powDifficulty: 0 });
  }
  as('B');
  const msgs = await gm.fetchDMs({ maxPerSender: 3 });
  assert.equal(msgs.length, 3);
  assert.deepEqual(msgs.cappedSenders, [pub.C]);
});

await test('NIP-13 PoW bit counting, committed target check, and pre-decrypt filter', async () => {
  // NIP-13 spec examples: 002f... has 10 leading zero bits; 000000000e... has 36 bits
  assert.equal(pow.countLeadingZeroBits('002f' + 'a'.repeat(60)), 10);
  assert.equal(pow.countLeadingZeroBits('000000000e' + 'a'.repeat(54)), 36);
  assert.equal(pow.countLeadingZeroBits('not-hex'), 0);

  // Mine 8 bits and verify committed target rules
  const sk = NT.generateSecretKey();
  const pk = NT.getPublicKey(sk);
  const mined = await pow.mineEventPow({ kind: 1059, created_at: 1700000000, tags: [['p', pub.B]], content: 'x' }, pk, 8);
  const ev = NT.finalizeEvent(mined, sk);
  assert.equal(pow.verifyPoW(ev, 8), true);
  assert.equal(pow.verifyPoW(ev, 9), false);
  // Committed target lower than required must be rejected even if actual bits happen to be higher
  const fakeCommit = { ...ev, tags: [['p', pub.B], ['nonce', '1', '4']] };
  assert.equal(pow.verifyPoW(fakeCommit, 8), false);
  // Missing commitment must be rejected
  const noCommit = { ...ev, tags: [['p', pub.B]] };
  assert.equal(pow.verifyPoW(noCommit, 8), false);

  // Pre-decrypt filter: 0-PoW wrap is skipped BEFORE calling nip44.decrypt
  stored.length = 0;
  gm.clearDMCache();
  as('A');
  await gm.sendDM(pub.B, 'no pow message', { powDifficulty: 0 });
  as('B');
  decryptCalls = 0;
  const blockedByPow = await gm.fetchDMs({ minPow: 12 });
  assert.equal(blockedByPow.length, 0);
  assert.equal(blockedByPow.powSkipped, 1);
  assert.equal(decryptCalls, 0, 'must not call nip44.decrypt on wraps below minPow');
  // Lowering minPow to 0 allows the same wrap to be opened
  const openedAfter = await gm.fetchDMs({ minPow: 0 });
  assert.equal(openedAfter.length, 1);
  assert.equal(openedAfter[0].content, 'no pow message');
});

await test('blocked sender drops messages once identified', async () => {
  stored.length = 0;
  gm.clearDMCache();
  as('C');
  await gm.sendDM(pub.B, 'spam from C', { powDifficulty: 0 });
  as('B');
  const msgs = await gm.fetchDMs({ blocked: new Set([pub.C]) });
  assert.equal(msgs.length, 0);
  assert.equal(msgs.blockedDropped, 1);
});

await test('fetchFollows reads valid kind-3 follow list from local relay', async () => {
  stored.length = 0;
  const followEv = NT.finalizeEvent({
    kind: 3, created_at: Math.round(Date.now() / 1000),
    tags: [['p', pub.A], ['p', pub.C], ['p', 'not-a-pubkey']],
    content: '',
  }, keys.B);
  stored.push(followEv);
  const follows = await gm.fetchFollows(pub.B);
  assert.equal(follows.has(pub.A), true);
  assert.equal(follows.has(pub.C), true);
  assert.equal(follows.size, 2);
});

await test('sanitization: bidi/zero-width removal and safeJsonParse prototype pollution protection', async () => {
  const dirty = 'hello \u202Egnp.exe\u200Bworld';
  const clean = sanitize.sanitizeDisplayText(dirty);
  assert.equal(clean.hadHidden, true);
  assert.equal(clean.text, 'hello gnp.exeworld');
  assert.equal(sanitize.sanitizeDisplayText('plain text').hadHidden, false);

  const obj = sanitize.safeJsonParse('{"a":1,"__proto__":{"polluted":true},"constructor":{"x":1}}');
  assert.equal(obj.a, 1);
  assert.equal(({}).polluted, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(obj, '__proto__'), false);
});

await test('unwrap rejects signed rumor and oversized tag arrays', async () => {
  const enc = (sk, pk, obj) => NT.nip44.v2.encrypt(JSON.stringify(obj), NT.nip44.v2.utils.getConversationKey(sk, pk));
  const now = Math.round(Date.now() / 1000);
  // Signed rumor
  const signedRumor = { kind: 14, pubkey: pub.C, created_at: now, tags: [['p', pub.B]], content: 'signed', sig: 'ab'.repeat(64) };
  signedRumor.id = NT.getEventHash(signedRumor);
  const seal1 = NT.finalizeEvent({ kind: 13, created_at: now, tags: [], content: enc(keys.C, pub.B, signedRumor) }, keys.C);
  const eph1 = NT.generateSecretKey();
  const wrap1 = NT.finalizeEvent({ kind: 1059, created_at: now, tags: [['p', pub.B]], content: enc(eph1, pub.B, seal1) }, eph1);
  as('B');
  await assert.rejects(() => gm.unwrap(wrap1), /rumor must be unsigned/);

  // Oversized tags array
  const bigTags = Array.from({ length: 105 }, () => ['p', pub.B]);
  const bigRumor = { kind: 14, pubkey: pub.C, created_at: now, tags: bigTags, content: 'many tags' };
  bigRumor.id = NT.getEventHash(bigRumor);
  const seal2 = NT.finalizeEvent({ kind: 13, created_at: now, tags: [], content: enc(keys.C, pub.B, bigRumor) }, keys.C);
  const eph2 = NT.generateSecretKey();
  const wrap2 = NT.finalizeEvent({ kind: 1059, created_at: now, tags: [['p', pub.B]], content: enc(eph2, pub.B, seal2) }, eph2);
  await assert.rejects(() => gm.unwrap(wrap2), /bad rumor tags/);
});

await test('buggy extension: invalid getPublicKey and invalid seal are rejected', async () => {
  globalThis.window = {
    nostr: {
      getPublicKey: async () => 'not-a-hex-key',
      signEvent: async (t) => t,
      nip44: { encrypt: async () => '', decrypt: async () => '' },
    },
  };
  await assert.rejects(() => signer.getValidatedPublicKey(), /invalid public key/);

  globalThis.window = {
    nostr: {
      getPublicKey: async () => pub.A,
      signEvent: async (t) => ({ ...t, id: '0'.repeat(64), pubkey: pub.A, sig: '0'.repeat(128) }),
      nip44: { encrypt: async () => 'ct', decrypt: async () => '' },
    },
  };
  await assert.rejects(() => gm.sendDM(pub.B, 'hi', { powDifficulty: 0 }), /invalid seal/);
});

relays.closePool();
const identity = await import(pathToFileURL(path.join(root, 'js/identity.js')));

await test('nickname: saved per identity in localStorage, kept when other data changes, removed when emptied', async () => {
  const ls = mockStorage();
  globalThis.sessionStorage = mockStorage();
  store.addKnown(pub.A, pub.B, ls);
  store.setNickname(pub.A, '  Main  ', ls);
  store.setNickname(pub.B, 'Privacy Alt', ls);
  assert.equal(store.loadAccountData(pub.A, ls).nickname, 'Main');
  assert.equal(store.loadAccountData(pub.B, ls).nickname, 'Privacy Alt');
  assert.equal(store.loadAccountData(pub.C, ls).nickname, '');
  // Other writes for the same identity keep the nickname
  store.addBlocked(pub.A, pub.C, ls);
  store.updateSettings(pub.A, { minPow: 8 }, ls);
  store.addKnown(pub.A, pub.D, ls);
  const a = store.loadAccountData(pub.A, ls);
  assert.equal(a.nickname, 'Main');
  assert.equal(a.blocked.has(pub.C), true);
  assert.equal(a.settings.minPow, 8);
  // Empty value removes it
  store.setNickname(pub.A, '   ', ls);
  assert.equal(store.loadAccountData(pub.A, ls).nickname, '');
  assert.equal(JSON.parse(ls.getItem(store.STORAGE_KEY)).accounts[pub.A].nickname, undefined);
  // Only the one storage key is used
  assert.deepEqual([...ls._map.keys()], [store.STORAGE_KEY]);
});

await test('nickname: Clear All removes nicknames; hostile stored nicknames are cleaned on load', async () => {
  const ls = mockStorage();
  globalThis.sessionStorage = mockStorage();
  store.setNickname(pub.A, 'Privacy Alt', ls);
  store.clearAllDeviceData(ls);
  assert.equal(ls.getItem(store.STORAGE_KEY), null);
  assert.equal(store.loadAccountData(pub.A, ls).nickname, '');
  // Tampered localStorage: bidi override, zero-width, control chars, overlong, wrong type
  ls.setItem(store.STORAGE_KEY, JSON.stringify({ v: 1, accounts: {
    [pub.A]: { nickname: 'Priv\u202Eacy\u200B Alt\u0007' + 'x'.repeat(40) },
    [pub.B]: { nickname: { evil: true } },
    [pub.C]: { nickname: '<img src=x onerror=alert(1)>' },
  } }));
  const a = store.loadAccountData(pub.A, ls).nickname;
  assert.equal(/[\u202E\u200B\u0007]/.test(a), false);
  assert.equal(a.length <= identity.NICKNAME_MAX, true);
  assert.equal(store.loadAccountData(pub.B, ls).nickname, '');
  // Markup is kept as plain text only; the UI renders it with textContent.
  assert.equal(store.loadAccountData(pub.C, ls).nickname, '<img src=x onerror=alert');
});

await test('nickname cleaning and short npub formatting', async () => {
  assert.deepEqual(identity.cleanNickname('Privacy Alt'), { nickname: 'Privacy Alt', changed: false });
  assert.equal(identity.cleanNickname('a\tb\n c').nickname, 'ab c');
  assert.equal(identity.cleanNickname('Ma\u0456n').nickname, 'Man'); // non-ASCII look-alike removed
  assert.equal(identity.cleanNickname(null).nickname, '');
  const npub = NT.nip19.npubEncode(pub.A);
  const short = identity.shortNpub(npub);
  assert.equal(short, npub.slice(0, 12) + '...' + npub.slice(-6));
  assert.equal(identity.shortNpub('not connected'), '');
  assert.equal(identity.identityLabel(short, 'Privacy Alt'), 'Privacy Alt (' + short + ')');
  assert.equal(identity.identityLabel(short, ''), short);
});

await test('account switch: compareIdentity reports initial, same, and changed', async () => {
  assert.equal(identity.compareIdentity(null, pub.A), 'initial');
  assert.equal(identity.compareIdentity(pub.A, pub.A), 'same');
  assert.equal(identity.compareIdentity(pub.A, pub.B), 'changed');
});

await test('account switch: message cache is dropped when the signer changes identity, kept when it does not', async () => {
  // A sends to B and to C (the main identity and the Privacy Alt).
  as('A');
  await gm.sendDM(pub.B, 'for main identity B');
  await gm.sendDM(pub.C, 'for privacy alt C');

  as('B');
  const mainInbox = await gm.fetchDMs({});
  assert.equal(mainInbox.length, 1);
  decryptCalls = 0;
  await gm.fetchDMs({});
  assert.equal(decryptCalls, 0, 'second check for the same identity should use the cache');

  // Same account reconnect: no switch, cache stays.
  assert.equal(identity.compareIdentity(pub.B, await signer.getValidatedPublicKey()), 'same');

  // Switch to the alt C, as ui.js does: compare, then clearDMCache on change.
  as('C');
  assert.equal(identity.compareIdentity(pub.B, await signer.getValidatedPublicKey()), 'changed');
  gm.clearDMCache();
  decryptCalls = 0;
  const altInbox = await gm.fetchDMs({});
  assert.equal(decryptCalls > 0, true, 'after a switch the wraps must be opened again for the new identity');
  assert.equal(altInbox.length, 1);
  assert.equal(altInbox[0].content, 'for privacy alt C');
  assert.equal(altInbox.some(m => m.content === 'for main identity B'), false);

  // Switching back does not leak the alt's cached messages into the main identity.
  as('B');
  assert.equal(identity.compareIdentity(pub.C, await signer.getValidatedPublicKey()), 'changed');
  gm.clearDMCache();
  const back = await gm.fetchDMs({});
  assert.equal(back.length, 1);
  assert.equal(back[0].content, 'for main identity B');
});

await test('nickname is never included in published events', async () => {
  const ls = mockStorage();
  globalThis.localStorage = ls;
  store.setNickname(pub.A, 'Privacy Alt', ls);
  const before = stored.length;
  as('A');
  await gm.sendDM(pub.B, 'nickname check');
  const fresh = stored.slice(before);
  assert.equal(fresh.length > 0, true);
  assert.equal(JSON.stringify(fresh).includes('Privacy Alt'), false);
  assert.equal(JSON.stringify(fresh).includes('nickname'), false);
});

await test('clickjacking protection: page starts hidden, framebust.js loads first with matching SRI, CSP unchanged', async () => {
  const html = fs.readFileSync(path.join(root, 'mailer.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'css/mailer.css'), 'utf8');
  const js = fs.readFileSync(path.join(root, 'js/framebust.js'), 'utf8');
  assert.match(html, /<html lang="en" class="gm-cloaked">/);
  // framebust.js is the first script, placed before the CSP meta so it runs first
  const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map(m => m[0]);
  assert.match(scripts[0], /src="js\/framebust\.js"/);
  assert.equal(html.indexOf('js/framebust.js') < html.indexOf('Content-Security-Policy'), true);
  // No inline script
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    assert.match(m[1], /src=/);
    assert.equal(m[2].trim(), '');
  }
  // SRI on framebust.js matches the file
  const { createHash } = await import('node:crypto');
  const want = 'sha384-' + createHash('sha384').update(fs.readFileSync(path.join(root, 'js/framebust.js'))).digest('base64');
  assert.equal(scripts[0].includes('integrity="' + want + '"'), true);
  // CSP not loosened: no unsafe-inline, no unsafe-eval, script-src 'self'
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.equal(csp.includes("script-src 'self'"), true);
  assert.equal(/unsafe-inline|unsafe-eval/.test(csp), false);
  // CSS hides everything except the notices while cloaked
  assert.match(css, /html\.gm-cloaked body > \* \{ display: none !important; \}/);
  assert.match(css, /html\.gm-cloaked body > noscript \{ display: block !important; \}/);
  // Script reveals only when top-level, otherwise tries to break out
  assert.match(js, /window\.self === window\.top/);
  assert.match(js, /classList\.remove\('gm-cloaked'\)/);
  assert.match(js, /window\.top\.location = window\.self\.location\.href/);
  // Clear messages for no-JS and framed cases
  assert.match(html, /<noscript>[\s\S]*needs JavaScript[\s\S]*<\/noscript>/);
  assert.match(html, /gm-framed-notice/);
});


// ---- inbox relays (NIP-17 kind 10050) and relay swap ----
const inbox = await import(pathToFileURL(path.join(root, 'js/inbox-relays.js')));
const NOW = () => Math.round(Date.now() / 1000);
function publishRaw(sk, { kind = 10050, tags = [], content = '', created_at = NOW() } = {}) {
  const ev = NT.finalizeEvent({ kind, created_at, tags, content }, sk);
  stored.push(ev);
  return ev;
}
const relayTags = (...urls) => urls.map(u => ['relay', u]);
const OURS = ['wss://nos.lol', 'wss://relay.primal.net'];

await test('relay swap: fixed relays and CSP connect-src are nos.lol and relay.primal.net, no damus anywhere', async () => {
  const src = fs.readFileSync(path.join(root, 'js/relays.js'), 'utf8');
  assert.match(src, /export const RELAYS = \['wss:\/\/nos\.lol', 'wss:\/\/relay\.primal\.net'\];/);
  assert.deepEqual(inbox.ghostMailInboxRelays(), OURS);
  const files = [];
  const walk = (d) => { for (const f of fs.readdirSync(d)) { if (f === 'node_modules' || f === '.git') continue; const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(p); } };
  walk(root);
  // The 0.1.0 changelog entry records the original relays as history, so it is left as it was.
  // Only CHANGELOG.md may still name it: the 0.1.0 history entry and the Unreleased note about the swap.
  const hits = files.filter(f => !f.startsWith(path.join(root, 'tests')) && /damus/i.test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(root, f));
  assert.deepEqual(hits, ['CHANGELOG.md']);
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const unreleasedDamus = changelog.split('## [0.1.0]')[0].split('\n').filter(l => /damus/i.test(l));
  assert.equal(unreleasedDamus.length, 1);
  assert.match(unreleasedDamus[0], /^- Replaced `wss:\/\/relay\.damus\.io` with `wss:\/\/relay\.primal\.net`/);
  const html = fs.readFileSync(path.join(root, 'mailer.html'), 'utf8');
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp, /connect-src wss:\/\/nos\.lol wss:\/\/relay\.primal\.net;/);
});

await test('inbox relays page: controls exist in Identity panel, no inline script or style, relay URLs shown via textContent', async () => {
  const html = fs.readFileSync(path.join(root, 'mailer.html'), 'utf8');
  for (const id of ['inbox-relays-row', 'inbox-relays-status', 'inbox-relays-list', 'publish-inbox-relays-btn', 'inbox-relays-confirm-wrap', 'inbox-relays-merge-btn', 'inbox-relays-replace-btn', 'inbox-relays-cancel-btn']) {
    assert.match(html, new RegExp('id="' + id + '"'), id);
  }
  assert.match(html, /Publish my inbox relays/);
  assert.equal(/<script(?![^>]*\bsrc=)/i.test(html), false);
  assert.equal(/\sstyle=|<style/i.test(html), false);
  const ui = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8');
  assert.equal(/\.innerHTML\s*=|insertAdjacentHTML\s*\(/.test(ui), false);
  assert.match(ui, /sessionToken/);
});

await test('relay URL validation: only plain wss:// URLs are accepted from lists', async () => {
  for (const ok of ['wss://nos.lol', 'wss://relay.primal.net/', 'WSS://Relay.Example.com/path']) assert.equal(inbox.isValidRelayUrl(ok), true, ok);
  for (const bad of ['ws://nos.lol', 'https://nos.lol', 'wss://', 'wss://user:pw@nos.lol', 'wss://nos.lol/a b', 'javascript:alert(1)', 'wss://nos.lol/<img>', 'wss://nos.lol/\u202E', 'wss://' + 'a'.repeat(250) + '.com', '', null, 42]) {
    assert.equal(inbox.isValidRelayUrl(bad), false, String(bad));
  }
  assert.equal(inbox.normalizeRelayUrl('WSS://Nos.LOL/'), 'wss://nos.lol');
  const ev = { tags: [['relay', 'wss://a.example'], ['relay', 'ws://b.example'], ['relay', 'wss://a.example/'], ['p', 'x'], ['relay', 'wss://c.example']] };
  assert.deepEqual(inbox.relayUrlsFromEvent(ev), ['wss://a.example', 'wss://c.example']);
});

await test('inbox relay status: none published', async () => {
  as('D');
  const st = await inbox.getInboxRelayStatus(pub.D);
  assert.equal(st.state, 'none');
  assert.equal(inbox.needsReplaceConfirm(st), false);
});

let published10050;
await test('inbox relays publish: correct kind 10050 event, signed by the identity, stored on the relay', async () => {
  as('D');
  const before = stored.length;
  const r = await inbox.publishInboxRelays(inbox.planInboxRelays(null, 'replace'));
  assert.equal(stored.length, before + 1);
  published10050 = stored[stored.length - 1];
  assert.equal(published10050.kind, 10050);
  assert.equal(published10050.pubkey, pub.D);
  assert.equal(published10050.content, '');
  assert.deepEqual(published10050.tags, [['relay', 'wss://nos.lol'], ['relay', 'wss://relay.primal.net']]);
  assert.equal(NT.verifyEvent(published10050), true);
  assert.equal(r.accepted, 1);
  assert.equal(r.attempted, 1);
  const st = await inbox.getInboxRelayStatus(pub.D);
  assert.equal(st.state, 'match');
});

await test('inbox relays publish: tampered or wrong signed events from the extension are rejected and not published', async () => {
  const good = mockExtension(keys.C);
  const cases = [
    async (tpl) => good.signEvent({ ...tpl, kind: 10002 }),
    async (tpl) => NT.finalizeEvent({ ...tpl }, keys.B),                       // signed by another identity
    async (tpl) => good.signEvent({ ...tpl, tags: [...tpl.tags, ['relay', 'wss://evil.example']] }),
    async (tpl) => good.signEvent({ ...tpl, content: 'changed' }),
    async (tpl) => { const e = await good.signEvent(tpl); return { ...e, sig: '00'.repeat(64) }; },
    async () => null,
  ];
  for (const signEvent of cases) {
    globalThis.window = { nostr: { ...good, signEvent } };
    const before = stored.length;
    await assert.rejects(() => inbox.publishInboxRelays(OURS));
    assert.equal(stored.length, before);
  }
  as('C');
});

await test('inbox relay status: published but lists other relays, confirm required, merge keeps them', async () => {
  as('A');
  publishRaw(keys.A, { tags: [...relayTags('wss://relay.0xchat.com', 'wss://auth.nostr1.com', 'ws://insecure.example'), ['client', 'x']], created_at: NOW() + 5 });
  const st = await inbox.getInboxRelayStatus(pub.A);
  assert.equal(st.state, 'other');
  assert.deepEqual(st.relays, ['wss://relay.0xchat.com', 'wss://auth.nostr1.com']);
  assert.deepEqual(st.extra, ['wss://relay.0xchat.com', 'wss://auth.nostr1.com']);
  assert.deepEqual(st.missing, OURS);
  assert.equal(inbox.needsReplaceConfirm(st), true);
  assert.deepEqual(inbox.planInboxRelays(st, 'replace'), OURS);
  assert.deepEqual(inbox.planInboxRelays(st, 'merge'), [...OURS, 'wss://relay.0xchat.com', 'wss://auth.nostr1.com']);
  await inbox.publishInboxRelays(inbox.planInboxRelays(st, 'merge'));
  const after = await inbox.getInboxRelayStatus(pub.A);
  // merged event has the newest created_at only if clocks differ; force ordering by checking the stored event
  const merged = stored.filter(e => e.kind === 10050 && e.pubkey === pub.A).pop();
  assert.deepEqual(merged.tags, relayTags(...OURS, 'wss://relay.0xchat.com', 'wss://auth.nostr1.com'));
  void after;
});

await test('inbox relay status: newest list wins; list missing one Ghost Mail relay is "other" without confirm', async () => {
  as('B');
  publishRaw(keys.B, { tags: relayTags('wss://old.example'), created_at: NOW() - 100 });
  publishRaw(keys.B, { tags: relayTags('wss://nos.lol/'), created_at: NOW() + 10 });
  // an event signed by someone else but claiming B as author is ignored
  const forged = { ...NT.finalizeEvent({ kind: 10050, created_at: NOW() + 50, tags: relayTags('wss://evil.example'), content: '' }, keys.C), pubkey: pub.B };
  stored.push(forged);
  const st = await inbox.getInboxRelayStatus(pub.B);
  assert.equal(st.state, 'other');
  assert.deepEqual(st.relays, ['wss://nos.lol/']);
  assert.deepEqual(st.missing, ['wss://relay.primal.net']);
  assert.deepEqual(st.extra, []);
  assert.equal(inbox.needsReplaceConfirm(st), false);
});

await test('recipient check: note only when the recipient publishes a list without any Ghost Mail relay', async () => {
  // C has no list
  let rc = await inbox.checkRecipientInboxRelays(pub.C);
  assert.deepEqual([rc.published, rc.note], [false, false]);
  // D published the Ghost Mail relays
  rc = await inbox.checkRecipientInboxRelays(pub.D);
  assert.deepEqual([rc.published, rc.note], [true, false]);
  // B lists nos.lol (a Ghost Mail relay)
  rc = await inbox.checkRecipientInboxRelays(pub.B);
  assert.equal(rc.note, false);
  // a recipient whose newest list names only other relays
  const E = NT.generateSecretKey();
  const pubE = NT.getPublicKey(E);
  publishRaw(E, { tags: relayTags('wss://relay.0xchat.com', 'wss://auth.nostr1.com') });
  rc = await inbox.checkRecipientInboxRelays(pubE);
  assert.deepEqual([rc.published, rc.note], [true, true]);
  // a recipient whose list has no valid wss relays counts as not including ours
  const F = NT.generateSecretKey();
  publishRaw(F, { tags: relayTags('ws://only-insecure.example') });
  rc = await inbox.checkRecipientInboxRelays(NT.getPublicKey(F));
  assert.equal(rc.note, true);
  assert.match(inbox.RECIPIENT_NOTE, /may not see this message/);
});

// ---- failed relay reads and merge cap ----
const relaysModule = relays;

await test('inbox relay read: relay answering CLOSED gives status error, not none, and nothing is published', async () => {
  as('A');
  const before = stored.filter(e => e.kind === 10050).length;
  readMode = 'closed';
  try {
    const st = await inbox.getInboxRelayStatus(pub.A);
    assert.equal(st.state, 'error');
    assert.equal(inbox.needsReplaceConfirm(st), false);
    await assert.rejects(() => inbox.fetchInboxRelayList(pub.A), /did not finish answering/);
    // The page publishes only after a successful read, so an error status means no publish.
    if (st.state !== 'error' && st.state !== undefined) await inbox.publishInboxRelays(inbox.planInboxRelays(st, 'replace'));
  } finally {
    readMode = 'normal';
  }
  assert.equal(stored.filter(e => e.kind === 10050).length, before);
  // After the relay answers normally again, the existing list is seen and confirmation is required.
  const st = await inbox.getInboxRelayStatus(pub.A);
  assert.equal(st.state, 'other');
  assert.equal(inbox.needsReplaceConfirm(st), true);
});

await test('inbox relay read: unreachable relay gives status error', async () => {
  const saved = [...relaysModule.RELAYS];
  relaysModule.RELAYS.splice(0, relaysModule.RELAYS.length, 'ws://127.0.0.1:7799');
  try {
    const st = await inbox.getInboxRelayStatus(pub.A);
    assert.equal(st.state, 'error');
  } finally {
    relaysModule.RELAYS.splice(0, relaysModule.RELAYS.length, ...saved);
  }
});

await test('inbox relay read: relay that never sends EOSE times out with status error', async () => {
  readMode = 'silent';
  try {
    const read = await relaysModule.queryRelays({ kinds: [10050], authors: [pub.A] }, { timeoutMs: 700 });
    assert.equal(read.ok, false);
  } finally {
    readMode = 'normal';
  }
  const read = await relaysModule.queryRelays({ kinds: [10050], authors: [pub.A] });
  assert.equal(read.ok, true);
});

await test('inbox fetch: relay answering CLOSED reports failure instead of an empty inbox', async () => {
  as('B');
  gm.clearDMCache();
  readMode = 'closed';
  try {
    await assert.rejects(() => gm.fetchDMs({}), (e) => e.message === gm.INBOX_READ_FAILED_MSG);
  } finally {
    readMode = 'normal';
  }
  assert.equal(gm.INBOX_READ_FAILED_MSG, 'Could not load messages. Try again in a moment.');
  const found = await gm.fetchDMs({});
  assert.ok(Array.isArray(found));
});

await test('inbox fetch: unreachable relay reports failure', async () => {
  as('B');
  const saved = [...relaysModule.RELAYS];
  relaysModule.RELAYS.splice(0, relaysModule.RELAYS.length, 'ws://127.0.0.1:7799');
  try {
    await assert.rejects(() => gm.fetchDMs({}), (e) => e.message === gm.INBOX_READ_FAILED_MSG);
  } finally {
    relaysModule.RELAYS.splice(0, relaysModule.RELAYS.length, ...saved);
  }
});

await test('merge over cap: relays that would not fit are reported, and lists longer than 10 are read in full', async () => {
  const nine = Array.from({ length: 9 }, (_, i) => 'wss://other' + i + '.example');
  let plan = inbox.planInboxRelayMerge({ state: 'other', relays: nine });
  assert.equal(plan.relays.length, 10);
  assert.deepEqual(plan.dropped, ['wss://other8.example']);
  const ten = [...nine, 'wss://other9.example'];
  plan = inbox.planInboxRelayMerge({ state: 'other', relays: ten });
  assert.deepEqual(plan.dropped, ['wss://other8.example', 'wss://other9.example']);
  plan = inbox.planInboxRelayMerge({ state: 'other', relays: nine.slice(0, 8) });
  assert.deepEqual(plan.dropped, []);

  // A stored list with 14 relays is read in full, so the ones past 10 are not lost.
  const G = NT.generateSecretKey();
  const pubG = NT.getPublicKey(G);
  const many = Array.from({ length: 12 }, (_, i) => 'wss://long' + i + '.example');
  publishRaw(G, { tags: relayTags(...OURS, ...many) });
  const st = await inbox.getInboxRelayStatus(pubG);
  assert.equal(st.state, 'other');
  assert.equal(st.relays.length, 14);
  assert.equal(st.extra.length, 12);
  plan = inbox.planInboxRelayMerge(st);
  assert.deepEqual(plan.relays, [...OURS, ...many.slice(0, 8)]);
  assert.deepEqual(plan.dropped, many.slice(8));

  // Publishing refuses to cut a list of more than 10 relays by itself.
  as('A');
  const before = stored.length;
  await assert.rejects(() => inbox.publishInboxRelays([...OURS, ...ten]), /more than 10 relays/);
  assert.equal(stored.length, before);
});

await test('failed read handling: page clears stale status, stops publish, and shows the failure messages', async () => {
  const ui = fs.readFileSync(path.join(root, 'js/ui.js'), 'utf8');
  assert.match(ui, /inboxRelayStatus = st\.state === 'error' \? null : st;/);
  assert.match(ui, /Could not check your current inbox relay list, so nothing was published\. Try again in a moment\./);
  assert.match(ui, /if \(!inboxRelayStatus \|\| inboxRelayStatus\.state === 'error'\)/);
  assert.match(ui, /planInboxRelayMerge\(inboxRelayStatus\)\.dropped\.length/);
  assert.match(ui, /INBOX_READ_FAILED_MSG/);
  const html = fs.readFileSync(path.join(root, 'mailer.html'), 'utf8');
  assert.match(html, /id="inbox-relays-merge-drop-btn"/);
  assert.equal(/<script(?![^>]*\bsrc=)/i.test(html), false);
  assert.equal(/\.innerHTML\s*=|insertAdjacentHTML\s*\(/.test(ui), false);
});

wss.close();
console.log(`${passed}/${total} tests passed`);
setTimeout(() => process.exit(process.exitCode || 0), 200);
