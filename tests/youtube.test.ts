/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseYouTubeId } from '../src/lib/youtube';

const ID = 'aqz-KE-bpKQ';

for (const input of [
  ID, `  ${ID}  `,
  `https://www.youtube.com/watch?v=${ID}`, `http://youtube.com/watch?v=${ID}`, `youtube.com/watch?v=${ID}`,
  `https://m.youtube.com/watch?feature=share&v=${ID}&t=10s`, `https://www.youtube.com/watch?v=${ID}#t=5`,
  `https://WWW.YouTube.com/watch/?v=${ID}`,
  `https://youtu.be/${ID}`, `https://youtu.be/${ID}?si=abc`,
  `https://www.youtube.com/shorts/${ID}`, `https://www.youtube.com/embed/${ID}?start=3`,
  `https://www.youtube.com/live/${ID}?feature=share`, `https://www.youtube-nocookie.com/embed/${ID}`,
]) test(`accepts ${input}`, () => assert.equal(parseYouTubeId(input), ID));

for (const input of [
  '', '   ', 'hello', `${ID}x`, 'aqz-KE-bpK', 'aqz KE bpKQ',
  `https://vimeo.com/${ID}`, `https://notyoutube.com/watch?v=${ID}`, `https://youtube.com.evil.test/watch?v=${ID}`,
  `https://evil.test/https://youtube.com/watch?v=${ID}`, `https://youtube.com@evil.test/watch?v=${ID}`,
  `https://evil.test/?u=youtu.be/${ID}`, `javascript:alert("${ID}")`, `ftp://youtube.com/watch?v=${ID}`,
  'https://www.youtube.com/watch', 'https://www.youtube.com/watch?v=short', `https://www.youtube.com/watch?v=${ID}extra`,
  `https://www.youtube.com/watch?av=${ID}`, 'https://www.youtube.com/@BlenderOfficial', 'https://youtu.be/',
  `https://www.youtube.com/playlist?list=${ID}`,
]) test(`rejects ${JSON.stringify(input)}`, () => assert.equal(parseYouTubeId(input), null));
