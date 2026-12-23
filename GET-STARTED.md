# Get started with Ghost Mail

**No payments, zaps, or wallets, by design.**

New to Ghost Mail? Start here. This guide assumes no prior knowledge and walks you through each step.
Please also read [Limitations and disclosures](#limitations-and-disclosures) before you use it.

## Set up a test identity in nos2x (do this first)

Before you use your real Nostr identity, practice with a **test identity**. A test identity is a
brand-new key that is not linked to you. If anything goes wrong while you learn, nothing important
is affected.

The recommended signer for Ghost Mail is **nos2x**. On Firefox, nos2x is not available, so this guide
uses **nos2x-fox**, the Firefox add-on that the nos2x README links to as the maintained Firefox version.
Other NIP-07 signers that support NIP-44 may also work, but this guide covers nos2x.

The button names below come from the nos2x source code (version 2.5.2) and the nos2x-fox source code
(version 1.21.0). If your screen looks a little different, look for the closest match.

### Part A: Make a separate browser profile named "Ghost Mail Test"

A browser profile is a separate space inside your browser, with its own add-ons and its own saved
data. Using one for the test keeps the test identity apart from anything else you do.

**Chrome, Brave or Edge**
1. Look at the **top right corner** of the browser window, next to the three-dot menu. Click your
   **profile picture** (or profile icon).
2. In the menu that opens, click **Add** (it may show a **+**).
3. Choose to continue without signing in, if asked.
4. Name the new profile `Ghost Mail Test` and confirm. A new browser window opens for that profile.
5. Do the rest of these steps in that new window.

**Firefox**
1. Click the address bar at the top, type `about:profiles`, and press Enter.
2. Click **Create a New Profile**. A short setup wizard opens. Click **Next**.
3. Type `Ghost Mail Test` as the profile name, then click **Finish**.
4. Find **Ghost Mail Test** in the list and click **Launch profile in new browser**.
5. Do the rest of these steps in that new window.

### Part B: Install the signer in that profile

1. In the **Ghost Mail Test** window, open the add-on store:
   - Chrome, Brave or Edge: go to the **Chrome Web Store** and open the nos2x listing:
     `https://chromewebstore.google.com/detail/nos2x/kpgefcfmnafjgpblomihpgmejjdanjjp`
   - Firefox: go to **Firefox Add-ons** and open the nos2x-fox listing:
     `https://addons.mozilla.org/en-US/firefox/addon/nos2x-fox/`
2. **Check the publisher before installing.**
   - On the Chrome Web Store, the nos2x listing should say **Offered by fiatjaf**.
   - On Firefox Add-ons, the nos2x-fox listing is published by **Diego**.
   - If the name or publisher is different, do not install it.
3. Click **Add to Chrome** (or **Add to Firefox**), then confirm.

### Part C: Pin the signer to the toolbar

**Chrome, Brave or Edge**
1. Click the **puzzle-piece icon** (Extensions) at the top right of the toolbar.
2. Find **nos2x** in the list and click the **pin** icon next to it.
3. The nos2x icon now shows in the toolbar.

**Firefox**
1. Click the **Extensions** icon (puzzle piece) at the top right of the toolbar.
2. Open the menu for **nos2x-fox** and choose to pin it to the toolbar, if it is not already shown.

### Part D: Create a new test key and back it up

**This is a TEST key.** Do not reuse your main key here. The test key should be new and used only
for practice.

**nos2x (Chrome, Brave or Edge)**
1. Click the **nos2x** icon in the toolbar. A small popup opens.
2. If no key exists yet, the popup shows a **start here** button. Click it. The nos2x options page
   opens in a new tab.
   - If you do not see **start here**, right-click the nos2x icon and choose **Options**, or open
     `chrome://extensions`, find nos2x, click **Details**, and click **Extension options**.
3. On the options page, find the **private key:** box near the top.
4. If the box is empty, click **generate** next to it. A new key appears in the box, hidden as dots.
5. Click **save** below. You should see `saved private key!`.
6. **Back up the key:** click **show key**. The key appears as text starting with `nsec1`.
   - Copy it or write it down, and keep it somewhere safe and offline.
   - Click **hide key** when you are done.
7. To see the test identity's public key, click the nos2x icon again. The popup shows
   **your public key:** followed by text starting with `npub1`.

**nos2x-fox (Firefox)**
1. Click the **nos2x-fox** icon in the toolbar. If no key exists yet, the popup says to use the
   **options page**. Open it from there, or from the **Options** button in the popup.
2. On the options page, find the **Keys** section and the **Private key:** box.
3. Click **Generate**, then click **Save key**. You should see `Saved private key!`.
4. **Back up the key:** use the eye button next to the **Private key:** box to show it, then copy it
   or write it down and keep it somewhere safe and offline.
5. The popup shows **Your public key:** with a copy button next to it.

**Never paste your nsec into any website, including Ghost Mail.** Anyone who has your nsec controls
that identity. Your **public** key (`npub1...`) is safe to share.

### Part E: Relays (you can skip this)

Ghost Mail always uses its own two fixed relays, so you do not need to set relays in the signer.
- nos2x has no relay settings on its options page.
- nos2x-fox has a **Preferred relays** section, but Ghost Mail does not use it. You can leave it as it is.

### Part F: Open Ghost Mail and connect

1. In the **Ghost Mail Test** window, open `mailer.html`.
2. Type the game passphrase into the **Passphrase** box and click **Decrypt Channel**.
3. In the panel **1. Identity**, click **Connect Nostr Extension**.
4. The signer opens a small permission window. It shows the site's name and says it
   **is requesting your permission to read your public key:**
   - Click **authorize just this** to approve only this request. You can also click
     **authorize forever** if you do not want to be asked again on this site.
   - If you click **reject**, Ghost Mail cannot connect.
   - nos2x-fox shows similar choices, such as **Authorize just this** and **Reject**.
5. Next to **You:** you now see the test identity's public key, starting with `npub1`.
6. Under **Inbox relays for replies from other apps** in the **1. Identity** panel, click
   **Publish my inbox relays** and approve the signing prompt in your extension. You only need to
   do this once per identity. It tells other Nostr apps, such as Amethyst, to deliver replies to
   the two relays Ghost Mail reads.

### Part G: Check the identity and name it "Test"

1. Look at the top of the Ghost Mail page. It shows **Active identity** with a short form of the
   npub, for example `npub1abcd...wxyz`.
2. Click the signer icon in the toolbar and compare. The beginning and end of the npub in the signer
   popup should match the short npub in the Ghost Mail header. You can also compare the full npub
   next to **You:**.
3. In **1. Identity**, find **Local nickname for this identity**, type `Test`, and click
   **Save Nickname**.
4. The header now shows `Test` followed by the short npub.

### Part H: Send a test message to yourself

1. In **1. Identity**, select the full npub next to **You:** and copy it.
2. Go to **2. Send**. Paste your own npub into **Recipient (npub or hex)**.
3. In **Message**, type something like `Test message from my test identity`.
4. Click **Send Encrypted**.
5. The signer asks for permission to encrypt and sign, usually more than once. Approve each prompt.
6. The status line under the button should say `Sent. ...`.
7. Go to **3. Inbox** and click **Check for Messages**. Approve any decrypt prompts.
8. Your test message should appear in the inbox.

### Part I: Remove the test identity afterwards

1. In Ghost Mail, go to **4. Spam controls and local data**, click **Clear All Ghost Mail Data on
   This Device**, then click **Confirm Wipe**.
2. Then do one of these:
   - **Remove the signer from the test profile.** In Chrome, Brave or Edge, open `chrome://extensions`,
     find nos2x, and click **Remove**. In Firefox, open the **Extensions** page (`about:addons`),
     find nos2x-fox, and remove it. This removes the test key from that browser profile, so make sure
     you no longer need it, or have a backup.
   - In nos2x-fox, you can instead delete just the key: in its options page, use **Delete** in the
     **Profile** section.
   - **Delete the whole "Ghost Mail Test" profile.** In Chrome, Brave or Edge, click the profile
     picture at the top right, open profile management, and delete the **Ghost Mail Test** profile.
     In Firefox, open `about:profiles` and click **Remove** under **Ghost Mail Test**.
3. Deleting the profile or the key does not delete messages already sent to the public relays.

## What Ghost Mail is

Ghost Mail is a small, browser-only encrypted mailer made for the DagzTagz cryptography puzzle game.
It sends private text messages over the Nostr network, which is a set of public servers called relays.
Each message is encrypted with NIP-44 and sealed with NIP-17 "gift wrapping", so the relays store the
message but cannot read it, and cannot see who sent it from the message itself. Ghost Mail is only
static files: it has no backend, no accounts, and no server run by us. Your Nostr key stays in a
browser add-on, and the page never sees your private key.

## What you need

1. **A desktop web browser** with add-on support, for example Chrome, Brave, Edge or Firefox.
   Ghost Mail has not been tested on phones.
2. **A NIP-07 signer extension.** This is a browser add-on that holds your Nostr key for you.
   The recommended signer is nos2x (on Firefox, nos2x-fox). The add-on signs and encrypts for Ghost Mail when you approve, so
   Ghost Mail never sees or stores your private key.
   The add-on must support **NIP-44 encryption**. If it does not, Ghost Mail tells you and stops.
3. **The Ghost Mail page**, `mailer.html`, either on the game site or served locally
   (see the README for running it locally).

## Step 1: Install a signer and set up your key

1. Open your browser's add-on store (for Chrome, Brave and Edge this is the Chrome Web Store; for
   Firefox it is Firefox Add-ons). Use the search box at the top and search for `nos2x`
   (on Firefox, `nos2x-fox`). For full beginner steps, see
   [Set up a test identity in nos2x (do this first)](#set-up-a-test-identity-in-nos2x-do-this-first).
2. Check that the add-on is the official one from its developer, then click **Add to Chrome**
   (or **Add to Firefox**) and confirm.
3. Click the puzzle-piece icon near the top right of the browser, then click the add-on name to open it.
4. Create a new key, or import a key you already have, following the add-on's own screens.
5. If the add-on asks for a password, choose one you will remember. You need it to unlock the add-on.

**Back up your key.** Your private key is often shown as text starting with `nsec1`.
- Write it down or store it somewhere safe and offline.
- **Never share your nsec with anyone, and never paste it into a web page, chat or email.**
  Anyone who has it controls your Nostr identity and can read your messages.
- Your **public** key, which starts with `npub1`, is safe to share. That is what other people need
  to send you messages.

## Step 2: Open Ghost Mail and unlock it

1. Open `mailer.html` in the browser where you installed the add-on.
2. You should see a panel titled **[ LOCKED ] Ghost Protocol clearance required**.
3. Type the passphrase that decrypted the Ghost Protocol file in the game into the **Passphrase** box.
4. Click **Decrypt Channel**.
   - If it is right, the lock panel goes away and the mail screen appears.
   - If it is wrong, you see `Access denied. The Ghost Protocol stays sealed.` Try again.
5. This lock is a game lock, not real security. Anyone who reads the page code can get past it.

The unlock flag is remembered only for this browser tab until you close the tab or click **Burn This Session**.

## Step 3: Connect your signer, publish your inbox relays, and find your npub

1. On the mail screen, look at the panel **1. Identity**.
2. Read the status line under the heading:
   - `Nostr extension with NIP-44 found.` means you can continue.
   - `No Nostr signer extension found. ...` means the add-on is missing. Install it, then reload the page.
   - `Your Nostr extension does not support NIP-44 encryption, ...` means you need a different or newer add-on.
3. Click **Connect Nostr Extension**. The add-on may ask you to approve sharing your public key. Approve it.
4. Next to **You:** you should now see your public key, starting with `npub1`.
5. Select that text, copy it, and send it to the person you want to exchange messages with.
   They need your npub to write to you, and you need theirs to write to them.

### Publish your inbox relays (do this once per identity)

Other Nostr apps, such as Amethyst, look up a public "DM inbox relays" list (NIP-17, kind 10050)
to decide which relays to send private messages to. If your identity has never published one, replies
from those apps may go to relays Ghost Mail does not read, and you will not see them here.

1. Stay in the **1. Identity** panel, right below the **Privacy Alt guide** section.
2. Look at the status line under **Inbox relays for replies from other apps**:
   - If it says no inbox relay list is published, click **Publish my inbox relays** and approve the
     signing prompt in your extension.
   - If it says your list already matches `wss://nos.lol` and `wss://relay.primal.net`, you are all
     set.
   - If your identity already lists other relays (for example, relays set up by Amethyst), Ghost Mail
     shows those relays and asks you to confirm before changing anything:
     - Click **Keep my other relays too** to add the Ghost Mail relays while keeping your other
       apps' relays.
     - Click **Replace with Ghost Mail relays only** only if you want Ghost Mail's two relays to be
       your only DM inbox relays.
     - Click **Cancel** to leave your list unchanged.
3. Wait for the status line to say `Published your inbox relay list to ...`. You only need to do
   this once for each identity you use in Ghost Mail.

Note: your kind 10050 list is public on the relays, so anyone can see which relays you read private
messages from.

## Step 4: Send a message

1. Go to the panel **2. Send**.
2. In **Recipient (npub or hex)**, paste the other person's public key. It should start with `npub1`,
   or be 64 characters of letters a to f and digits. Look-alike non-ASCII characters are rejected.
3. In **Message**, type your message. It can be up to 4000 characters.
4. Click **Send Encrypted**.
5. Your add-on will ask you to approve encryption and signing, usually a few times. Approve each prompt.
   If you reject a prompt, the message is not sent.
6. Ghost Mail adds 12-bit NIP-13 proof of work to the outer wrap (this takes a fraction of a second on a
   laptop) and sends the message.
7. Read the status line under the button. See [What the status messages mean](#what-the-status-messages-mean).

Ghost Mail also stores a copy wrapped to yourself, so your sent messages appear in your own inbox.
Anyone you send a message to through Ghost Mail is automatically saved as a known sender on this device,
so their replies go straight to your main inbox.

## Step 5: Check your inbox and Requests

1. Go to the panel **3. Inbox**.
2. Click **Check for Messages**.
3. Your add-on may ask you to approve decryption. Approve it.
4. Messages from **known senders** (people you have messaged through Ghost Mail or accepted) and your own
   sent copies appear in the main list below the buttons. Each one shows who it is from (or who you wrote
   to) and a time.
5. Messages from **unknown senders** go into **Requests (N)** directly below the main inbox list.
   - **Requests** starts collapsed so you do not see unknown message text by accident.
   - Click **Requests (N)** to expand it when you want to look.
   - Each request has two buttons under the message:
     - **Accept**: adds that sender to your known senders on this device and moves their messages into your main inbox.
     - **Block**: hides all messages from that sender immediately and drops their future items once identified.
   - Incoming messages in your main inbox also have a **Block** button if you ever change your mind.
6. Ghost Mail does not check for new messages by itself. Click **Check for Messages** again whenever
   you want to look.

## Step 6: Spam controls and local data

Go to the panel **4. Spam controls and local data** near the bottom of the mail screen.

- **Also trust people I follow** (checkbox, off by default):
  - If you check this box, clicking **Check for Messages** also asks the two fixed relays for your public
    Nostr follow list (kind 3). People you follow then go to your main inbox instead of Requests.
  - **Privacy note:** turning this on sends a query for your kind 3 follow list to both relays, which
    links your IP address to that query. Leave it off if you do not want that.
- **Minimum proof of work before decrypting (NIP-13)** (dropdown, Off by default):
  - Choose `Off (0 bits, default)`, `8 bits`, `12 bits (Ghost Mail send default)`, or `16 bits`.
  - When set above 0, Ghost Mail checks NIP-13 proof of work on the outer wrap **before decrypting**.
    Items that do not meet the minimum (or lack a valid target commitment) are skipped without calling
    your add-on.
  - **Important note:** because NIP-17 hides the sender inside the encryption, this check cannot tell
    known senders from unknown senders before decrypting. Other Nostr apps may not add NIP-13 proof of
    work, so their messages will be skipped while this is on. Ghost Mail sends with 12-bit proof of work,
    so Ghost Mail to Ghost Mail works up to 12 bits.
- **Manage blocked (N)** (collapsed list):
  - Click **Manage blocked (N)** to see the public keys you have blocked on this device.
  - Click **Unblock** next to a key to remove it from your block list. Click **Check for Messages**
    afterward to reload any messages from that sender.
  - Your block list is stored only in this browser and is never published to relays.
- **Clear All Ghost Mail Data on This Device** (red button):
  - Click it, then click **Confirm Wipe** (or **Cancel** to back out).
  - This deletes your saved known senders, block list, and spam settings from `localStorage`, clears
    the unlock flag from `sessionStorage`, wipes in-memory messages, and locks the channel. It also
    deletes any identity nicknames.

## What is stored in your browser

Ghost Mail never stores your private key or message text in browser storage. It uses only two browser
storage keys:

| Storage | Key | What it holds | How to remove it |
|---|---|---|---|
| `sessionStorage` | `ghostMailUnlocked` | The value `1` so you stay unlocked in this tab. | Close the tab, click **Burn This Session**, or click **Clear All Ghost Mail Data on This Device**. |
| `localStorage` | `ghostMailData` | Your known senders, private block list, spam settings, and optional identity nickname, separated per Nostr public key. Never published. | Click **Clear All Ghost Mail Data on This Device** (then **Confirm Wipe**), or clear site data in your browser settings. |

Ghost Mail uses no cookies and no IndexedDB.

## What the status messages mean

| Where | Message | Meaning |
|---|---|---|
| Unlock | `Access denied. The Ghost Protocol stays sealed.` | The passphrase was not right. |
| Identity | `Connected through your Nostr extension.` | Your public key was read from the add-on. |
| Identity | `Could not connect: ...` | The add-on did not return your public key, for example because you rejected the request. |
| Send | `Encrypting, mining proof of work, and sending (approve the prompts in your extension)...` | Waiting for you to approve in the add-on and mining the outer wrap PoW. |
| Identity | `Published your inbox relay list to X of 2 Ghost Mail relays.` | Your kind 10050 DM inbox relay list was signed and accepted, so other NIP-17 apps know to deliver replies to the Ghost Mail relays. |
| Send | `Sent. The recipient's copy reached X of 2 relays. Your own copy reached Y of 2 relays.` | At least one relay accepted the recipient's copy. "2 of 2" is best. If the recipient's copy reached only 1 relay, it was still sent, but with less backup. If a note is added saying the recipient's kind 10050 list does not include the Ghost Mail relays, their other app may not read from Ghost Mail's relays. |
| Send | `Not sent: no relay accepted the message for the recipient` | Neither relay accepted the recipient's copy. Try again later. |
| Send | `Not sent: recipient must be an npub1... or 64-character hex public key` | The recipient box is empty or not a valid public key. |
| Send | `Not sent: recipient contains non-ASCII or look-alike characters...` | The recipient text contained hidden or look-alike non-ASCII characters. |
| Send | `Not sent: message is empty` | The message box has no text. |
| Send | `Not sent: ...` with another reason | Something failed, for example a rejected add-on prompt. |
| Inbox | `Checking relays...` | Ghost Mail is asking the relays for your messages. |
| Inbox | `X inbox message(s), Y request(s).` | Counts of opened messages in your main inbox and in Requests. |
| Inbox | `No messages yet.` | Nothing was found for you on the two relays. |
| Inbox | `N item(s) skipped before decrypting (below PoW minimum).` | Items did not meet your proof-of-work setting and were skipped without calling your add-on. |
| Inbox | `N item(s) from blocked senders dropped.` | Items from senders on your private block list were dropped once identified. |
| Inbox | `N more wrapped item(s) were not checked yet. Click Check for Messages again to continue.` | There were more than 200 new items addressed to you, so only the first 200 were opened this time. Click again to continue. |
| Inbox | `Per-sender limit (20 per session) reached for ...` | One sender sent more than 20 messages in this session; extra ones are not shown this session. |
| Inbox | `Could not load messages: ...` | The inbox check failed. |
| Burn | `Session burned. Channel locked.` | The tab's messages and unlock flag were cleared. Local lists stayed on this device. |
| Wipe | `All Ghost Mail data on this device was cleared. Channel locked.` | Both session data and saved local lists/settings were deleted. |

"Sent" means a relay accepted the message. It does not prove the other person has read it.

## Burn This Session vs Clear All Data

1. **Burn This Session** (red button in **3. Inbox**) clears the messages on screen, the messages kept
   in memory, your npub, the text boxes, and the tab's unlock flag, closes relay connections, and locks
   the channel. It **keeps** your saved known senders, block list, spam settings, and identity nicknames on this device.
2. **Clear All Ghost Mail Data on This Device** (red button in **4. Spam controls and local data**)
   does everything Burn does **and** deletes your saved known senders, block list, spam settings,
   and identity nicknames from `localStorage`.

Neither button deletes anything from the public relays, and neither button removes your key from your
signer add-on.

## Privacy Alt: a separate identity in its own browser profile

A **Privacy Alt** is a second, separate Nostr identity that you use when you want to write without
using your main identity. With nos2x, the recommended way is a **second browser profile named
"Privacy Alt"**, with its own copy of nos2x and its own new key.

Ghost Mail **never creates, holds, or stores a private key**. The alt key is created and kept by
nos2x in that profile, exactly like your main key. Ghost Mail only shows which identity is active
and helps you label it.

On the Ghost Mail page, the **Privacy Alt guide** is in the panel **1. Identity**. Click
**Privacy Alt guide** to open a short version of these steps.

### Why a separate browser profile?

- **nos2x holds one key per browser profile.** If you replaced the key inside one nos2x, the old key
  would be erased from it, and it would be lost unless you had a backup.
- **Separate profiles keep local data apart.** Each browser profile has its own add-ons and its own
  saved data, so the main identity's and the alt's Ghost Mail data (known senders, block list,
  settings and nickname) stay separate.
- **Switching is simple.** Use your main profile for your main identity, and the "Privacy Alt"
  profile for the alt. You do not have to change keys inside nos2x.

### Set up the Privacy Alt profile

1. **Back up your main key** first, somewhere safe and offline.
2. Follow [Set up a test identity in nos2x (do this first)](#set-up-a-test-identity-in-nos2x-do-this-first),
   Parts A to G, with these changes:
   - In Part A, name the new profile `Privacy Alt` instead of `Ghost Mail Test`.
   - In Part D, create a **new** key for the alt. Do not import your main key.
   - In Part G, use the nickname `Privacy Alt` instead of `Test`.
3. Back up the alt key too, separately from your main key.
4. To use the alt, open Ghost Mail in the **Privacy Alt** profile window. To use your main identity,
   open Ghost Mail in your main profile window.

### Label the active identity (optional)

1. Connect in **1. Identity**.
2. In **Local nickname for this identity**, type a short name such as `Main`, `Test` or `Privacy Alt`.
3. Click **Save Nickname**. The nickname appears in the header next to the short npub.
4. To remove it, click **Remove Nickname**.

Nicknames are saved only in this browser profile, one per identity. They are never sent to relays or
put in messages. Only plain letters, numbers, spaces and punctuation are kept, up to 24 characters.

### Knowing which identity is active

- The header at the top of the page shows **Active identity** with your nickname (if you set one)
  and a short npub, for example `Privacy Alt (npub1abcd...wxyz)`.
- When you come back to the Ghost Mail tab, or click **Check Active Identity**, Ghost Mail asks your
  extension which public key is active now. If it changed, a note says
  `Your active identity changed to ...`, and the previous identity's messages are cleared from the tab.

### Privacy Alt disclosures

- **What it protects.** People who see your messages on Nostr see the alt's public key, not your main
  public key. The alt is not tied to your main identity by its key, and Ghost Mail never publishes
  your nickname.
- **What it does not protect.** Relays still see IP addresses and timing. If you use your main
  identity and your alt from the same network, relays may be able to link the two through IP address
  and timing, even when they are in separate browser profiles. Anything you write can also link
  identities by its content or style.
- **Back up both keys.** Back up your main key and your alt key, separately, somewhere private.
- **No recovery.** If an alt key is lost and you have no backup, nobody can recover it, and messages
  sent to that alt can no longer be read.
- **Same device.** Anyone who can use a browser profile can see the identities used in Ghost Mail in
  that profile, because their public keys and nicknames are in `localStorage`. **Clear All Ghost Mail
  Data on This Device** removes them.

## Limitations and disclosures

Please read these before you rely on Ghost Mail.

- **Beta, early version.** Ghost Mail is early software. Under the Apache-2.0 license it is provided
  "as is", without warranty of any kind. See LICENSE.
- **Not fully tested yet.** It has been tested with a simulated signer, a local relay, and a local
  headless browser. It has not yet been tested with a real signer add-on such as nos2x, on the
  live game site, or with other NIP-17 apps.
- **Only two fixed relays.** Ghost Mail only sends to and reads from `wss://nos.lol` and
  `wss://relay.primal.net`. It never connects to other relays. You can publish your own kind 10050
  inbox relay list from the **1. Identity** panel so other NIP-17 apps deliver replies to those two
  relays, and Ghost Mail notes on send if a recipient's list on those relays does not include
  either Ghost Mail relay. If the other person's app only checks relays outside those two, messages
  you send from Ghost Mail may still not reach them.
- **What relays can see.** Relays cannot read your message text, and the sender is hidden by gift
  wrapping. But each relay can see that a wrapped item was addressed to your public key, roughly how
  large it is, the IP address of whoever connects, and roughly when it arrived. If you turn on "Also
  trust people I follow", the relays also see a query for your kind 3 follow list.
- **Messages stay on public relays.** The relays are run by other people. They may keep messages
  indefinitely or delete them at any time. Ghost Mail has no delete or unsend feature, so do not
  count on removing a message after sending.
- **Lost or stolen keys.** Ghost Mail has no forward secrecy. If your private key is lost, you lose
  access to your messages. If it is stolen, whoever holds it can read your past and future messages.
- **Your add-on and device.** Ghost Mail depends on your signer add-on to protect your key. A
  malicious or compromised add-on, or a device with malware, is outside what Ghost Mail can protect.
- **No payments, zaps, or wallets, by design.** It has no tipping or checkout features.
- **Not for emergencies or sensitive data.** Do not use Ghost Mail for emergencies, or for legally
  regulated or sensitive data such as health information.
- **Not official.** Ghost Mail is not an official product of any relay or of the Nostr protocol.
- **Privacy Alt.** A separate identity in its own browser profile keeps your main public key out of the alt's
  messages, but relays can still link identities used from the same network through IP
  address and timing. See [Privacy Alt](#privacy-alt-a-separate-identity-in-its-own-browser-profile).
- **Spam.**
  - Anyone who knows your public key can send you items. Your npub is public by design.
  - Messages from unknown senders go into the collapsed **Requests** area, each sender is capped at
    20 opened messages per session, each inbox check opens at most 200 new items, oversized items are
    rejected, and you can block senders privately on your device or enable a pre-decrypt NIP-13 proof
    of work minimum.
  - Other Nostr apps may not add NIP-13 proof of work, so enabling the proof of work minimum can skip
    legitimate messages from other apps.
  - Do not reply to, and do not click anything from, unknown senders. Ghost Mail shows messages as
    plain text (links are not clickable) and removes hidden Unicode formatting characters, but a link
    can still be copied.
  - Ghost Mail never sends automatic replies.
