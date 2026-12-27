// The password lock in front of the whole website, until the launch. The leading underscore keeps Vercel from making an
// address of this file. The agreement with the API is in docs/CONTRACT.md, "Site lock".
const { createHmac, randomBytes, timingSafeEqual } = require('node:crypto');

const COOKIE = 'site_pass';
const MAX_AHEAD = 31 * 86_400;
/** For our own calls to the API while a page is made. */
const OWN_PASS = 5 * 60;
const MIN_LENGTH = 10;

const now = () => Math.floor(Date.now() / 1000);

/** Anything but exactly "false" locks, so a missing setting never opens the site. */
const isLocked = () => process.env.SITE_LOCKED !== 'false';

/** Null when it is missing or too short: then nobody gets in. */
function password() {
  const value = process.env.SITE_PASSWORD?.trim();
  return value && value.length >= MIN_LENGTH ? value : null;
}

const makePass = (secret, expires) => `${expires}.${createHmac('sha256', secret).update(`site-pass:${expires}`).digest('base64url')}`;

function isValidPass(pass, secret, at = now()) {
  const expires = /^([1-9]\d{0,11})\.[\w-]{43}$/.exec(pass ?? '')?.[1];
  if (!secret || !expires || Number(expires) <= at || Number(expires) > at + MAX_AHEAD) return false;
  return timingSafeEqual(Buffer.from(pass), Buffer.from(makePass(secret, expires)));
}

function passFrom(cookies = '') {
  for (const part of cookies.split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === COOKIE) return value;
  }
  return undefined;
}

/** Lets the pages that are made here read from the API: the visitor was already checked. */
const ownPass = () => {
  const secret = password();
  return isLocked() && secret ? makePass(secret, now() + OWN_PASS) : null;
};

function apiUrl() {
  try {
    return new URL(process.env.EXPO_PUBLIC_API_URL).href.replace(/\/$/, '');
  } catch {
    return null;
  }
}

const STYLE = `
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;background:#112241;color:#020817;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
main{width:100%;max-width:400px;padding:28px 24px;background:#fff;border-top:6px solid #ffb13d;border-radius:2px}
h1{margin:0 0 8px;font-size:24px;line-height:1.25;color:#112241}
p{margin:0}
form{margin-top:24px}
label{display:block;margin-bottom:6px;font-weight:600}
.row{display:flex}
input{flex:1;min-width:0;height:48px;padding:0 12px;border:1px solid #8291a7;border-right:0;border-radius:2px 0 0 2px;background:#fff;color:inherit;font:inherit}
input[aria-invalid=true]{border-color:#b91c1c}
button{height:48px;font:inherit;font-weight:600;cursor:pointer;color:#112241}
#show{min-width:68px;border:1px solid #8291a7;border-radius:0 2px 2px 0;background:#f1f5f9}
#open{width:100%;margin-top:16px;border:0;border-radius:2px;background:#ffb13d}
#open[aria-disabled=true]{background:#d5dce6;cursor:default}
input:focus-visible,button:focus-visible{outline:3px solid #005594;outline-offset:2px;z-index:1}
#error{margin-top:8px;color:#b91c1c}
#status{margin-top:12px;color:#56647a}
#error:empty,#status:empty{margin:0}
[hidden]{display:none}
`;

/** Runs in the visitor's browser. Becomes text below, so it can use nothing from this file. */
function lockPage(api, cookie) {
  const $ = (id) => document.getElementById(id);
  const field = $('password');
  let busy = false;

  const say = (error) => {
    $('status').textContent = '';
    $('error').textContent = error;
    if (error) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  };
  const store = (value, seconds) => {
    document.cookie = `${cookie}=${value}; Path=/; Max-Age=${seconds}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  };

  /** What went wrong, or null when the site is open. */
  async function enter(password, signal) {
    const answer = await fetch(`${api}/api/site-pass`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }), signal,
    });
    if (answer.status === 401) return 'That password is not right.';
    if (answer.status === 429) return 'Too many attempts. Please wait a few minutes and try again.';
    if (answer.status === 404) return 'The password is not set up correctly yet.';
    const { token, expiresAt } = answer.ok ? await answer.json() : {};
    if (!/^\d+\.[\w-]+$/.test(token ?? '')) return 'Something went wrong. Please try again in a minute.';
    store(token, Math.max(3600, Math.floor((Date.parse(expiresAt) - Date.now()) / 1000) || 0));
    if (!document.cookie.includes(token)) return 'Please allow cookies for this page and try again.';
    // The website checks the pass itself. When it refuses a new one, asking for the password again would never end.
    if ((await fetch('/', { headers: { 'X-Site-Check': '1' }, cache: 'no-store', signal })).status !== 401) return null;
    store('', 0);
    return 'The password is not set up correctly yet.';
  }

  $('form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    say('');
    let problem = field.value ? null : 'Please enter the password.';
    if (!problem) {
      busy = true;
      field.readOnly = true;
      $('open').setAttribute('aria-disabled', 'true');
      $('status').textContent = 'Checking...';
      const abort = new AbortController();
      const slow = setTimeout(() => ($('status').textContent = 'Still checking. This can take up to a minute.'), 4000);
      const late = setTimeout(() => abort.abort(), 90000);
      try {
        problem = await enter(field.value, abort.signal);
      } catch {
        problem = 'Could not connect. Check your internet connection and try again.';
      }
      clearTimeout(slow);
      clearTimeout(late);
      if (!problem) return location.reload();
      busy = false;
      field.readOnly = false;
      $('open').removeAttribute('aria-disabled');
    }
    say(problem);
    field.focus();
    field.select();
  });

  $('show').addEventListener('click', () => {
    const show = field.type === 'password';
    field.type = show ? 'text' : 'password';
    $('show').textContent = show ? 'Hide' : 'Show';
    $('show').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  $('form').hidden = false;
  field.focus();
}

const FORM = `<p>Enter the password to continue.</p>
<noscript><p>Please turn on JavaScript in your browser to enter the password.</p></noscript>
<form id="form" method="post" hidden>
<label for="password">Password</label>
<div class="row"><input id="password" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" aria-describedby="error"><button id="show" type="button" aria-label="Show password">Show</button></div>
<p id="error" role="alert"></p>
<button id="open" type="submit">Open</button>
<p id="status" role="status"></p>
</form>`;

// Without this, browsers fetch /favicon.ico, which shows the logo.
const ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#112241" d="M0 0h16v16H0z"/><path fill="none" stroke="#ffb13d" stroke-width="1.5" d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/><path fill="#ffb13d" d="M4 7h8v6H4z"/></svg>')}`;

/** Names nothing on purpose: the project is a secret. */
function html(nonce, api) {
  // "<" is written as a code, so that no value can end the script.
  const values = [api, COOKIE].map((value) => JSON.stringify(value).replace(/</g, '\\u003c')).join(',');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
<meta name="theme-color" content="#112241">
<title>Private site</title>
<link rel="icon" href="${ICON}">
<style nonce="${nonce}">${STYLE}</style>
</head>
<body>
<main>
<h1>This site is private</h1>
${api ? FORM : '<p>This site is not open yet.</p>'}
</main>
${api ? `<script nonce="${nonce}">(${lockPage})(${values})</script>` : ''}
</body>
</html>
`;
}

function send(req, res, status, type, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', `${type}; charset=utf-8`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  res.end(req.method === 'HEAD' ? undefined : body);
}

/** True when it has answered itself. Then nothing else of the website may run. */
function guard(req, res) {
  if (!isLocked()) return false;
  // Open, because a crawler that cannot read this never learns to stay away. Answered here, so that this exception leads nowhere else.
  if (req.url.split('?')[0] === '/robots.txt') {
    send(req, res, 200, 'text/plain', 'User-agent: *\nAllow: /\n');
    return true;
  }
  const secret = password();
  if (isValidPass(passFrom(req.headers.cookie), secret)) {
    if (!req.headers['x-site-check']) return false;
    send(req, res, 204, 'text/plain');
    return true;
  }
  const api = secret && apiUrl();
  if (!api) console.error(`The site is locked for everyone: ${secret ? 'EXPO_PUBLIC_API_URL is missing' : `SITE_PASSWORD is missing or shorter than ${MIN_LENGTH} characters`}.`);
  const nonce = randomBytes(16).toString('base64');
  res.setHeader('Content-Security-Policy', [
    "default-src 'none'", `script-src 'nonce-${nonce}'`, `style-src 'nonce-${nonce}'`, 'img-src data:',
    `connect-src 'self'${api ? ` ${new URL(api).origin}` : ''}`, "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
  ].join('; '));
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Vary', 'Cookie');
  send(req, res, 401, 'text/html', html(nonce, api));
  return true;
}

module.exports = { guard, isLocked, isValidPass, makePass, ownPass };
