const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { name, version } = require('../package.json');
const { specs } = require('../src/art.cjs');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const base = 'dist/' + name + '/';

test('The release credits the character in the package and standalone preview', () => {
  const manifest = JSON.parse(read(base + 'plugin.json'));
  assert.equal(manifest.version, version);
  assert.equal(manifest.name, name);
  assert.match(manifest.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  for (const text of [read(base + 'LICENSE.md'), read('dist/index.html')]) {
    assert.match(text, /ZipZipPipe/);
    assert.match(text, /pixiv\.net\/artworks\/148186519/);
    assert.match(text, /non-commercial use/i);
    assert.match(text, /MIT License/);
  }
  const html = read('dist/index.html');
  assert.match(html, /Lucide Icons and Contributors/);
  assert.match(html, /Cole Bemis/);
  assert.doesNotMatch(html, /__[A-Z]+__|@\{\w+:\d+\}/);
});

test('Nine distinct static WebP illustrations decode at the intended sizes', async () => {
  const groups = {
    'doze-home': ['doze-home'],
    'doze-chat': ['doze-chat', 'doze-detail'],
    'rain-home': ['rain-home', 'rain-view'],
    'rain-chat': ['rain-chat'],
    'flip-home': ['flip-home'],
    'flip-chat': ['flip-chat', 'flip-detail'],
  };
  const seen = new Set();
  for (const [surface, items] of Object.entries(groups)) {
    const svg = read(base + 'assets/' + surface + '.svg');
    const images = [...svg.matchAll(/href="data:image\/webp;base64,([^"]+)"/g)];
    assert.equal(images.length, items.length, surface);
    for (const [index, key] of items.entries()) {
      const encoded = images[index][1];
      seen.add(encoded);
      const image = sharp(Buffer.from(encoded, 'base64'));
      const meta = await image.metadata();
      const [, w, h] = specs[key];
      assert.deepEqual([meta.format, meta.width, meta.height, meta.pages || 1], ['webp', w, h, 1], key);
      const { channels } = await image.stats();
      assert.ok(channels[0].max - channels[0].min > 40, key);
      if (w === h) {
        assert.ok(meta.hasAlpha, key);
        assert.equal(channels[3].min, 0, key);
        assert.ok(channels[3].max > 240, key);
      }
    }
  }
  assert.equal(seen.size, 9);
});
