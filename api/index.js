// Vercel runs this for every address that is not a file. The pages come from the web build (see vercel.json).
const { join } = require('node:path');
const { createRequestHandler } = require('expo-server/adapter/vercel');

// Link previews ask the API while the page is made. Values set in Vercel's dashboard win over this file.
process.loadEnvFile(join(__dirname, '../.env.production'));

module.exports = createRequestHandler({ build: join(__dirname, '../dist/server') });
