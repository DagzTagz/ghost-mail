// Ghost Mail UI. All message data is rendered with textContent, never innerHTML.
import { checkPassphrase, isUnlocked, setUnlocked, clearUnlock } from './unlock.js';
import { signerStatus, getValidatedPublicKey } from './signer.js';
import {
  sendDM, fetchDMs, fetchFollows, classifyMessages, parsePubkey, toNpub,
  clearDMCache, MAX_PER_SENDER_SESSION,
} from './giftwrap.js';
import { closePool } from './relays.js';
import {
  loadAccountData, addKnown, addBlocked, removeBlocked, updateSettings, clearAllDeviceData, setNickname,
} from './store.js';
import { shortNpub, cleanNickname, compareIdentity, identityLabel } from './identity.js';
import { sanitizeDisplayText } from './sanitize.js';

const $ = (id) => document.getElementById(id);
let myPub = null;
let sessionToken = 0; // incremented on burn/account switch to discard stale async results
let busy = false;
let messages = []; // in memory only
let follows = new Set(); // in memory only, loaded if trustFollows is on
let cappedSenders = [];
let account = { known: new Set(), blocked: new Set(), settings: { trustFollows: false, minPow: 0 }, nickname: '' };
let identityCheckRunning = false;
let connectRunning = false; // one identity check at a time

function setStatus(id, text, kind = '') {
  const el = $(id);
  el.textContent = text;
  el.className = 'status' + (kind ? ' ' + kind : '');
}

function showMail() {
  $('lock-screen').hidden = true;
  $('mail-screen').hidden = false;
  refreshSignerStatus();
}

function showLock() {
  $('mail-screen').hidden = true;
  $('lock-screen').hidden = false;
}

function refreshSignerStatus() {
  const s = signerStatus();
  setStatus('signer-status', s.message, s.ok ? 'ok' : 'error');
  $('connect-btn').disabled = !s.ok;
  for (const sel of ['#send-form button', '#refresh-btn']) document.querySelector(sel).disabled = !s.ok;
}

function syncSettingsUI() {
  $('trust-follows').checked = Boolean(account.settings.trustFollows);
  $('min-pow').value = String(account.settings.minPow || 0);
}

// Show which identity is active: optional local nickname plus a short npub.
function renderIdentity() {
  const connected = Boolean(myPub);
  let short = '';
  if (connected) { try { short = shortNpub(toNpub(myPub)); } catch { short = ''; } }
  const label = short ? identityLabel(short, account.nickname) : '';
  $('active-identity').hidden = !label;
  $('active-identity-label').textContent = label;
  $('nickname-row').hidden = !connected;
  $('check-identity-btn').hidden = !connected;
  // Keep what the user is typing, unless the identity changed underneath them.
  const typing = document.activeElement === $('nickname-input');
  if (connected && (!typing || $('nickname-input').dataset.pub !== myPub)) $('nickname-input').value = account.nickname || '';
  $('nickname-input').dataset.pub = connected ? myPub : '';
}

function showSwitchNote(text) {
  const el = $('identity-switch-note');
  el.textContent = text;
  el.hidden = !text;
}

function resetInMemorySession() {
  messages = [];
  follows = new Set();
  cappedSenders = [];
  clearDMCache();
}

async function connect() {
  connectRunning = true;
  try {
    const pub = await getValidatedPublicKey();
    const state = compareIdentity(myPub, pub);
    if (state === 'changed') {
      // Account switch: drop the previous identity's in-memory session and message cache.
      sessionToken++;
      resetInMemorySession();
      $('requests-panel').open = false;
      setStatus('inbox-status', '');
      setStatus('send-status', '');
      // Do not carry a draft or recipient typed under the previous identity into the new one.
      $('recipient').value = '';
      $('message').value = '';
      setStatus('nickname-status', '');
    }
    myPub = pub;
    account = loadAccountData(myPub);
    syncSettingsUI();
    $('my-npub').textContent = toNpub(myPub);
    renderIdentity();
    if (state === 'changed') {
      showSwitchNote('Your active identity changed to ' + identityLabel(shortNpub(toNpub(myPub)), account.nickname) + '. Messages from the previous identity were cleared from this tab.');
    } else if (state === 'initial') {
      showSwitchNote('');
    }
    setStatus('signer-status', 'Connected through your Nostr extension.', 'ok');
    renderAll();
    return true;
  } catch (e) {
    setStatus('signer-status', 'Could not connect: ' + e.message, 'error');
    return false;
  } finally {
    connectRunning = false;
  }
}

function makeMessageItem(m, { isRequest }) {
  const li = document.createElement('li');
  const mine = m.pubkey === myPub;
  if (mine) li.className = 'mine';
  const meta = document.createElement('div');
  meta.className = 'meta';
  const when = new Date(m.created_at * 1000).toLocaleString();
  const label = mine ? 'You wrote to ' + recipientOf(m) : 'From ' + toNpub(m.pubkey);
  meta.textContent = label + ' · ' + when;

  const clean = sanitizeDisplayText(m.content);
  const body = document.createElement('div');
  body.className = 'body';
  body.textContent = clean.text; // untrusted text, never parsed as HTML

  li.append(meta, body);

  if (clean.hadHidden) {
    const warn = document.createElement('div');
    warn.className = 'warn-note';
    warn.textContent = '[Note: hidden Unicode formatting characters were removed from this message.]';
    li.append(warn);
  }

  if (!mine) {
    const actions = document.createElement('div');
    actions.className = 'actions';
    if (isRequest) {
      const acceptBtn = document.createElement('button');
      acceptBtn.type = 'button';
      acceptBtn.className = 'mini-button';
      acceptBtn.textContent = 'Accept';
      acceptBtn.addEventListener('click', () => {
        account = addKnown(myPub, m.pubkey);
        renderAll();
      });
      actions.append(acceptBtn);
    }
    const blockBtn = document.createElement('button');
    blockBtn.type = 'button';
    blockBtn.className = 'mini-button danger';
    blockBtn.textContent = 'Block';
    blockBtn.addEventListener('click', () => {
      account = addBlocked(myPub, m.pubkey);
      renderAll();
    });
    actions.append(blockBtn);
    li.append(actions);
  }
  return li;
}

function renderBlocked() {
  const list = $('blocked-list');
  list.replaceChildren();
  const items = [...account.blocked];
  $('blocked-summary').textContent = 'Manage blocked (' + items.length + ')';
  for (const hex of items) {
    const li = document.createElement('li');
    const code = document.createElement('code');
    try { code.textContent = toNpub(hex); } catch { code.textContent = hex; }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mini-button';
    btn.textContent = 'Unblock';
    btn.addEventListener('click', () => {
      account = removeBlocked(myPub, hex);
      clearDMCache();
      renderAll();
    });
    li.append(code, btn);
    list.append(li);
  }
}

function renderAll() {
  const { inbox, requests } = classifyMessages(messages, {
    myPub,
    known: account.known,
    blocked: account.blocked,
    follows: account.settings.trustFollows ? follows : new Set(),
  });

  const inboxList = $('inbox');
  inboxList.replaceChildren();
  for (const m of inbox) inboxList.append(makeMessageItem(m, { isRequest: false }));

  const reqList = $('requests-list');
  reqList.replaceChildren();
  $('requests-summary').textContent = 'Requests (' + requests.length + ')';
  for (const m of requests) reqList.append(makeMessageItem(m, { isRequest: true }));

  const capEl = $('capped-status');
  const activeCapped = cappedSenders.filter(p => !account.blocked.has(p));
  if (activeCapped.length) {
    const names = activeCapped.map(p => { try { return toNpub(p).slice(0, 16) + '...'; } catch { return p.slice(0, 12) + '...'; } });
    capEl.textContent = 'Per-sender limit (' + MAX_PER_SENDER_SESSION + ' per session) reached for ' + names.join(', ') + '. Extra messages from them are not shown this session.';
    capEl.hidden = false;
  } else {
    capEl.textContent = '';
    capEl.hidden = true;
  }

  renderBlocked();
}

function recipientOf(m) {
  const p = (m.tags || []).find(t => t[0] === 'p' && t[1] !== myPub) || (m.tags || []).find(t => t[0] === 'p');
  try { return p ? toNpub(p[1]) : '(unknown)'; } catch { return '(unknown)'; }
}

async function refreshInbox() {
  if (busy) return;
  const token = sessionToken;
  if (!(await connect()) || token !== sessionToken) return;
  busy = true;
  $('refresh-btn').disabled = true;
  setStatus('inbox-status', 'Checking relays...');
  try {
    const nextFollows = account.settings.trustFollows ? await fetchFollows(myPub) : new Set();
    if (token !== sessionToken) return;
    const found = await fetchDMs({
      blocked: account.blocked,
      minPow: account.settings.minPow,
    });
    if (token !== sessionToken) return;
    follows = nextFollows;
    messages = found;
    cappedSenders = found.cappedSenders || [];
    renderAll();

    const { inbox, requests } = classifyMessages(messages, {
      myPub,
      known: account.known,
      blocked: account.blocked,
      follows: account.settings.trustFollows ? follows : new Set(),
    });
    const parts = [];
    if (inbox.length || requests.length) {
      parts.push(inbox.length + ' inbox message(s), ' + requests.length + ' request(s).');
    } else {
      parts.push('No messages yet.');
    }
    if (found.powSkipped) parts.push(found.powSkipped + ' item(s) skipped before decrypting (below PoW minimum).');
    if (found.blockedDropped) parts.push(found.blockedDropped + ' item(s) from blocked senders dropped.');
    if (found.skippedWraps) parts.push(found.skippedWraps + ' more wrapped item(s) were not checked yet. Click Check for Messages again to continue.');
    setStatus('inbox-status', parts.join(' '), 'ok');
  } catch (e) {
    if (token === sessionToken) setStatus('inbox-status', 'Could not load messages: ' + e.message, 'error');
  } finally {
    busy = false;
    refreshSignerStatus();
  }
}

function burnSession(statusMessage) {
  sessionToken++;
  busy = false;
  resetInMemorySession();
  myPub = null;
  account = { known: new Set(), blocked: new Set(), settings: { trustFollows: false, minPow: 0 }, nickname: '' };
  syncSettingsUI();
  renderAll();
  $('requests-panel').open = false;
  $('blocked-panel').open = false;
  $('wipe-confirm-wrap').hidden = true;
  closePool();
  clearUnlock();
  $('my-npub').textContent = 'not connected';
  showSwitchNote('');
  $('nickname-input').value = '';
  setStatus('nickname-status', '');
  renderIdentity();
  $('recipient').value = '';
  $('message').value = '';
  setStatus('send-status', '');
  setStatus('inbox-status', '');
  showLock();
  setStatus('unlock-status', statusMessage, 'ok');
}

$('unlock-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const input = $('passphrase');
  if (await checkPassphrase(input.value)) {
    input.value = '';
    setUnlocked();
    showMail();
  } else {
    setStatus('unlock-status', 'Access denied. The Ghost Protocol stays sealed.', 'error');
  }
});

$('connect-btn').addEventListener('click', connect);
$('check-identity-btn').addEventListener('click', connect);

// When the user comes back to this tab (for example after switching accounts in the extension),
// re-check which identity the signer reports. Only runs if this tab is already connected, and
// never while another action is busy, so it cannot discard an in-progress send or inbox check.
async function recheckIdentity() {
  if (!myPub || busy || connectRunning || identityCheckRunning || $('mail-screen').hidden) return;
  identityCheckRunning = true;
  try { await connect(); } finally { identityCheckRunning = false; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') recheckIdentity(); });
window.addEventListener('focus', recheckIdentity);

async function saveNicknameFromInput(value) {
  if (!myPub && !(await connect())) return;
  if (!myPub) return;
  const { nickname, changed } = cleanNickname(value);
  account = setNickname(myPub, nickname);
  $('nickname-input').value = account.nickname || '';
  renderIdentity();
  if (!account.nickname) setStatus('nickname-status', 'Nickname removed.', 'ok');
  else if (changed) setStatus('nickname-status', 'Nickname saved as "' + account.nickname + '". Only plain letters, numbers, and punctuation are kept, up to 24 characters.', 'ok');
  else setStatus('nickname-status', 'Nickname saved.', 'ok');
}
$('nickname-save-btn').addEventListener('click', () => saveNicknameFromInput($('nickname-input').value));
$('nickname-input').addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') { ev.preventDefault(); saveNicknameFromInput($('nickname-input').value); }
});
$('nickname-clear-btn').addEventListener('click', () => saveNicknameFromInput(''));

$('send-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (busy) return;
  const token = sessionToken;
  if (!(await connect()) || token !== sessionToken) return;
  let to;
  try { to = parsePubkey($('recipient').value); }
  catch (e) { setStatus('send-status', e.message, 'error'); return; }
  const text = $('message').value;
  busy = true;
  document.querySelector('#send-form button').disabled = true;
  setStatus('send-status', 'Encrypting, mining proof of work, and sending (approve the prompts in your extension)...');
  try {
    const r = await sendDM(to, text);
    if (token !== sessionToken) return;
    // Anyone you send to through Ghost Mail becomes a known sender.
    if (to !== myPub) account = addKnown(myPub, to);
    $('message').value = '';
    const selfNote = r.selfRelays === null ? '' : ' Your own copy reached ' + r.selfRelays + ' of ' + r.relayCount + ' relays.';
    setStatus('send-status', 'Sent. The recipient\'s copy reached ' + r.recipientRelays + ' of ' + r.relayCount + ' relays.' + selfNote, 'ok');
    busy = false;
    await refreshInbox();
  } catch (e) {
    if (token === sessionToken) setStatus('send-status', 'Not sent: ' + e.message, 'error');
  } finally {
    busy = false;
    refreshSignerStatus();
  }
});

$('refresh-btn').addEventListener('click', refreshInbox);

$('trust-follows').addEventListener('change', async (ev) => {
  if (!myPub && !(await connect())) { ev.target.checked = false; return; }
  account = updateSettings(myPub, { trustFollows: ev.target.checked });
  if (!ev.target.checked) follows = new Set();
  renderAll();
});

$('min-pow').addEventListener('change', async (ev) => {
  if (!myPub && !(await connect())) { ev.target.value = '0'; return; }
  account = updateSettings(myPub, { minPow: Number(ev.target.value) });
});

$('burn-btn').addEventListener('click', () => {
  burnSession('Session burned. Channel locked.');
});

$('wipe-btn').addEventListener('click', () => {
  $('wipe-confirm-wrap').hidden = false;
});

$('wipe-cancel-btn').addEventListener('click', () => {
  $('wipe-confirm-wrap').hidden = true;
});

$('wipe-confirm-btn').addEventListener('click', () => {
  clearAllDeviceData();
  burnSession('All Ghost Mail data on this device was cleared. Channel locked.');
});

if (isUnlocked()) showMail(); else showLock();
