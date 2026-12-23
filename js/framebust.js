// Clickjacking protection (best effort). The page starts hidden by css/mailer.css
// (html.gm-cloaked). This script shows it only when the page is the top-level window.
// If another site frames the page, it stays hidden and the script tries to open the
// page on its own. A meta Content-Security-Policy cannot set frame-ancestors, so this
// is a best-effort defense, not a guarantee.
(function () {
  'use strict';
  var root = document.documentElement;
  var topLevel = false;
  try {
    topLevel = window.self === window.top;
  } catch (e) {
    topLevel = false; // access to window.top was blocked, so treat the page as framed
  }
  if (topLevel) {
    root.classList.remove('gm-cloaked');
    return;
  }
  root.classList.add('gm-framed');
  try {
    window.top.location = window.self.location.href;
  } catch (e) {
    // The browser blocked navigating the top window. The page stays hidden.
  }
})();
