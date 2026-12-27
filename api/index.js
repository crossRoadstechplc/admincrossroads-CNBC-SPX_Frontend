// Vercel runs this for every address that is not a file. The pages come from the web build (see vercel.json).
const { join } = require('node:path');
const { createRequestHandler } = require('expo-server/adapter/vercel');

const { guard, isLocked, ownPass } = require('./_site-lock.js');

// The server asks the API for the pages' content, and needs the site's own address for search engines. Values set in
// Vercel's dashboard win over this file.
process.loadEnvFile(join(__dirname, '../.env.production'));

const handle = createRequestHandler({ build: join(__dirname, '../dist/server') });

// The pages call it when they ask the API for their content (src/lib/api-http/site-pass.ts).
globalThis.__sitePass = ownPass;

// Expo Router answers every page with 200. A page that is not there says so in this header (src/hooks/server-data.ts),
// which becomes the real status here and is not sent.
const STATUS = 'x-page-status';

module.exports = (req, res) => {
  if (guard(req, res)) return;
  const writeHead = res.writeHead;
  res.writeHead = function (status, ...rest) {
    const wanted = Number(res.getHeader(STATUS));
    res.removeHeader(STATUS);
    // Nothing between us and the visitor may keep a page of a locked site.
    if (isLocked()) res.setHeader('Cache-Control', 'private, no-store');
    if (wanted === 503) res.setHeader('Retry-After', '30');
    return writeHead.call(res, status === 200 && wanted ? wanted : status, ...rest);
  };
  return handle(req, res);
};
