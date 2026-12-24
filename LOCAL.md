# Want to go truly local?

Ghost Mail is just one web page and a few JavaScript files. You don't need the game site to use it. You can run it on your own computer in two ways:

1. **Local page, public relays.** The page runs on your machine, and messages still travel through the two public relays. This is the easy one.
2. **Local page, your own relay.** The page runs on your machine, and you also run the relay that stores the messages. More control, more work, and some real trade-offs.

> Ghost Mail is for fun and Live Action Role Play only. Running it yourself doesn't change that. Don't use it for emergencies or for health, financial, legal, or other regulated information.

---

## Option 1: Local page, public relays

**What you get:** the page loads from your own computer, so it can't be changed by a web host. Your known senders, block list, and settings stay in your browser like always. You can still write to anyone on Nostr.

**What stays the same:** messages still go through `wss://nos.lol` and `wss://relay.primal.net`. Those relays can see when a message was sent, which key it was sent to, and your IP address, just like any website you visit.

### Steps

1. **Get the code.** Open a terminal and run:
   ```
   git clone https://github.com/DagzTagz/ghost-mail.git
   cd ghost-mail
   ```
2. **Check the bundled library hasn't been tampered with** (needs Python 3):
   ```
   python3 scripts/check_vendor_hash.py
   ```
   It should say the hash matches. If it doesn't, stop and don't use that copy.
3. **Start a small local web server:**
   ```
   python3 -m http.server 8000 --bind 127.0.0.1
   ```
   `--bind 127.0.0.1` means only your own computer can open the page. Leave this terminal window open while you use Ghost Mail.
4. **Open the page.** In a browser that has a NIP-07 signer extension (such as nos2x), go to:
   ```
   http://localhost:8000/mailer.html
   ```
5. **When you're done,** go back to the terminal and press `Ctrl+C` to stop the server.

### Good to know

- **Don't just double-click `mailer.html`.** Browsers block this kind of JavaScript on plain files, so the page won't work. Use the local server.
- **Your local data is separate.** Browsers keep storage per site, so your known senders, block list, and nickname on `localhost` are not the same as on the game site. You'll set them up again here.
- **Your signer needs permission for localhost too.** nos2x will ask the first time the page wants to sign or encrypt.
- **Updating:** run `git pull` in the `ghost-mail` folder, then run the hash check again.

---

## Option 2: Local page, your own relay

**What you get:** messages are stored on a relay you control, not one run by strangers.

**The big catch:** a relay running only on your computer can only be reached by your computer. Other people's apps can't deliver to it, and they can't read from it. So this setup is great for testing between your own identities, but it isn't a private mail system for talking to others unless you put the relay on the internet (see the pitfalls below).

### Steps

1. **Do Option 1 first** so you have the code and a working local page.
2. **Install a relay.** Pick a well-known open source relay, such as [strfry](https://github.com/hoytech/strfry) or [nostr-rs-relay](https://github.com/scsibug/nostr-rs-relay), and follow its own install guide. Set it to listen on `127.0.0.1` only. Note the port it uses (for example `7777`), and make sure it isn't `8000`, which the page already uses.
3. **Point Ghost Mail at your relay.** Two small edits in your copy:
   - In `js/relays.js`, change the list to your relay:
     ```
     export const RELAYS = ['ws://127.0.0.1:7777'];
     ```
   - In `mailer.html`, find the `Content-Security-Policy` line near the top and change the `connect-src` part to match:
     ```
     connect-src ws://127.0.0.1:7777;
     ```
     This is the page's allow list. If the relay isn't on it, the browser blocks the connection.
4. **Reload the page** (`Ctrl+Shift+R`) and send a test message between two of your own identities.

### Pitfalls to be aware of

- **Nobody else can reach a local-only relay.** People using Amethyst or other apps can't deliver replies to `127.0.0.1`. Skip the **Publish my inbox relays** button on a local-only setup. It's built to advertise the two public relays, and other apps only accept `wss://` relays they can reach anyway.
- **The tests will fail on your copy.** The test suite checks that Ghost Mail uses its two official relays. That's expected for a personal copy. Keep your edits out of any pull request.
- **Putting your relay on the internet is a real step up.** You'd need a domain name, a TLS certificate (browsers expect `wss://`), and an open port on your router or a server you rent. A home setup also exposes your home IP address to anyone who connects.
- **You become the operator.** You're responsible for what your relay stores and for following the laws that apply to you. Turn on the relay's limits on who can write and how much, or spammers will fill it up.
- **The relay must keep private message wraps.** Ghost Mail sends kind `1059` gift wraps. Some relay setups reject or delete them, and then messages vanish. Send yourself a test and reload to confirm it comes back.
- **Backups are on you.** If the relay's database is lost or the disk dies, those messages are gone. There's no copy somewhere else.
- **Keep it updated.** A relay is server software that's open to connections. Install its security updates.
- **Mixing is an option.** You can list your relay alongside the public ones (in both `js/relays.js` and `connect-src`) to keep a copy on your own relay while staying reachable by others.

---

Questions or problems? See [GET-STARTED.md](GET-STARTED.md), or open an issue. For security problems, follow [SECURITY.md](SECURITY.md).
