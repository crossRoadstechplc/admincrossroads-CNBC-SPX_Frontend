// The password lock of the website (api/_site-lock.js) and the browser's side of it. Needs nothing else:
//   node --experimental-transform-types --no-warnings --import ./tests/register.mjs --test tests/site-lock.test.ts
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, test } from 'node:test';

import { checkSiteLock, sitePass } from '../src/lib/api-http/site-pass';

const { guard, isValidPass, makePass, ownPass } = createRequire(import.meta.url)('../api/_site-lock.js');

/** Only for tests. The server's test has the same three values. */
const PASSWORD = 'practice-password-1';
const EXPIRES = 1900000000;
const PASS = '1900000000.YaMJtBQtONJ8mDDer92WbHjplNSIDSF7ivTKHNzwZ70';
const DAY = 86_400;
const seconds = () => Math.floor(Date.now() / 1000);

const saved = { ...process.env };
beforeEach(() => {
  Object.assign(process.env, { SITE_PASSWORD: PASSWORD, SITE_LOCKED: 'true', EXPO_PUBLIC_API_URL: 'https://api.test' });
});
afterEach(() => {
  process.env = { ...saved };
});

function visit(url: string, headers: Record<string, string> = {}, method = 'GET') {
  const res = {
    statusCode: 0, body: '', headers: {} as Record<string, string>,
    setHeader(name: string, value: string) { this.headers[name.toLowerCase()] = value; },
    end(body?: string) { this.body = body ?? ''; },
  };
  return { answered: guard({ url, headers, method }, res) as boolean, ...res };
}
const withPass = (pass: string) => ({ cookie: `other=1; site_pass=${pass}; more=2` });

test('makes and accepts the pass that the server makes', () => {
  assert.equal(makePass(PASSWORD, EXPIRES), PASS);
  assert.equal(isValidPass(PASS, PASSWORD, EXPIRES - DAY), true);
});

test('refuses forged, expired, far ahead and broken passes', () => {
  const at = EXPIRES - DAY;
  const signature = PASS.split('.')[1];
  assert.equal(isValidPass(PASS, 'practice-password-2', at), false);
  assert.equal(isValidPass(`${EXPIRES + 1}.${signature}`, PASSWORD, at), false);
  assert.equal(isValidPass(`${EXPIRES}.${'A'.repeat(43)}`, PASSWORD, at), false);
  assert.equal(isValidPass(PASS, PASSWORD, EXPIRES), false);
  assert.equal(isValidPass(PASS, PASSWORD, EXPIRES - 31 * DAY), true);
  assert.equal(isValidPass(PASS, PASSWORD, EXPIRES - 31 * DAY - 1), false);
  for (const broken of [undefined, '', '.', signature, `0${PASS}`, `${PASS}=`, `${PASS}\n`, `1e9.${signature}`]) assert.equal(isValidPass(broken, PASSWORD, at), false);
  for (const none of [null, undefined, '']) assert.equal(isValidPass(PASS, none, at), false);
});

test('without a pass every address and method gets the same page, which names nothing', () => {
  for (const [url, method] of [['/', 'GET'], ['/article/x', 'GET'], ['/admin', 'POST'], ['/_expo/loaders/index', 'GET'], ['/robots.txt/..', 'GET'], ['//robots.txt', 'GET']]) {
    const { answered, statusCode, headers, body } = visit(url, {}, method);
    assert.deepEqual([answered, statusCode, headers['cache-control']], [true, 401, 'no-store'], url);
    assert.match(headers['x-robots-tag'], /noindex/);
    assert.match(headers['content-security-policy'], /default-src 'none'.*connect-src 'self' https:\/\/api\.test;/);
    assert.match(body, /<title>Private site<\/title>/);
    assert.doesNotMatch(body, /spx|cnbc|ethiopia|africa|market|news|og:/i);
    assert.ok(!body.includes(PASSWORD) && !body.includes(String.fromCharCode(0x2014)));
  }
  assert.equal(visit('/', {}, 'HEAD').body, '');
});

test('opens with a pass, answers the check of the page itself, and leaves robots.txt open', () => {
  const good = makePass(PASSWORD, seconds() + DAY);
  assert.equal(visit('/article/x', withPass(good)).answered, false);
  assert.equal(visit('/', { ...withPass(good), 'x-site-check': '1' }).statusCode, 204);
  assert.equal(visit('/', { ...withPass(makePass(PASSWORD, seconds() - 1)), 'x-site-check': '1' }).statusCode, 401);
  assert.equal(visit('/', withPass(ownPass())).answered, false);
  assert.equal(visit('/robots.txt').body, 'User-agent: *\nAllow: /\n');
});

test('stays shut without a password, and opens only for exactly "false"', (t) => {
  t.mock.method(console, 'error', () => {});
  const good = makePass(PASSWORD, seconds() + DAY);
  for (const missing of ['', 'short']) {
    process.env.SITE_PASSWORD = missing;
    const { statusCode, body } = visit('/', withPass(good));
    assert.equal(statusCode, 401);
    assert.match(body, /This site is not open yet\./);
    assert.doesNotMatch(body, /<form|<script/);
    assert.equal(ownPass(), null);
  }
  for (const value of ['', 'true', 'False', '0']) {
    process.env.SITE_LOCKED = value;
    assert.equal(visit('/').answered, true, value);
  }
  delete process.env.SITE_LOCKED;
  assert.equal(visit('/').answered, true);
  process.env.SITE_LOCKED = 'false';
  assert.equal(visit('/').answered, false);
});

test('the browser forgets a refused pass and reloads once', () => {
  const world = globalThis as Record<string, unknown>;
  const store = new Map<string, string>();
  const jar = { site_pass: 'old' } as Record<string, string>;
  let reloads = 0;
  world.document = {
    get cookie() { return Object.entries(jar).map(([name, value]) => `${name}=${value}`).join('; '); },
    set cookie(text: string) {
      const [name, value] = text.split(';')[0].split('=');
      if (/Max-Age=0/.test(text)) delete jar[name];
      else jar[name] = value;
    },
  };
  world.sessionStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
  world.window = { location: { reload: () => { reloads += 1; } } };
  const LOCKED = JSON.stringify({ code: 'site_locked', message: 'x' });
  try {
    checkSiteLock(401, JSON.stringify({ code: 'unauthorized' }), 'old');
    assert.deepEqual([sitePass(), reloads], ['old', 0]);
    jar.site_pass = 'new';
    store.set('site-pass.reloaded', '1');
    checkSiteLock(401, LOCKED, 'old');
    assert.deepEqual([sitePass(), reloads], ['new', 0]);
    checkSiteLock(200, '{}', 'new');
    checkSiteLock(401, LOCKED, 'new');
    assert.deepEqual([sitePass(), reloads], [null, 1]);
    checkSiteLock(401, LOCKED, null);
    assert.equal(reloads, 1);
  } finally {
    delete world.document;
    delete world.sessionStorage;
    delete world.window;
  }
  assert.equal(sitePass(), null);
  world.__sitePass = () => 'own';
  assert.equal(sitePass(), 'own');
  delete world.__sitePass;
});
