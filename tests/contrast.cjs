const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PNG } = require('pngjs');
const { runOffline, settle, themes } = require('./browser.cjs');

const root = join(__dirname, '../dist/daydream-postcards');
const read = (file) => readFileSync(join(root, file));
const sizes = [
  [374, 744],
  [540, 744],
  [660, 794],
  [746, 885],
  [840, 750],
  [856, 754],
  [899, 720],
  [900, 720],
  [959, 720],
  [960, 720],
  [1016, 672],
  [1176, 848],
  [1336, 883],
  [1366, 768],
  [1440, 500],
  [1660, 930],
  [1920, 1080],
  [2250, 950],
];

// Paint the installed SVGs in <img> mode, with the desktop app's Home fade
// and the 752px reading strip plus 48px of protection on either side.
async function loadTheme(page, theme) {
  function image(slot) {
    const { src, opacity } = theme.wallpapers[slot];
    const bytes = read(src).toString('base64');
    return `<img class="${slot}" style="opacity:${opacity ?? 1}" src="data:image/svg+xml;base64,${bytes}">`;
  }
  await page.setContent(`<!doctype html><style>
    body { margin:0; overflow:hidden; background:${theme.seeds.background} }
    img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover }
    .home { mask-image:linear-gradient(#000 12%,rgba(0,0,0,.6) 35%,rgba(0,0,0,.25) 55%,rgba(0,0,0,.07) 72%,transparent 85%) }
    .chatColumn { object-fit:fill; left:50%; transform:translateX(-50%); max-width:848px }
    body.home-view img:not(.home), body:not(.home-view) .home { display:none }
  </style>${image('home')}${image('chat')}${image('chatColumn')}`);
}

async function render(page, home) {
  await page.evaluate((on) => document.body.classList.toggle('home-view', on), home);
  await settle(page);
  return PNG.sync.read(await page.screenshot());
}

function color(hex) {
  assert.match(hex, /^#[0-9a-f]{6}$/i, 'expected an opaque foreground or background');
  return [...Buffer.from(hex.slice(1), 'hex')];
}

// A coloured wash passes a simple non-blank check. Also look for textured
// violet hair in the upper right on Home and in the wide conversation margin.
function checkPaint({ width: w, height: h, data: d }, theme, home) {
  const [red, green, blue] = color(theme.seeds.background);
  const train = theme.key === 'rain';
  const stop = home ? Math.floor(h * 0.4) : h;
  const start = home ? 0 : w / 2 + (w < 920 ? 0 : 376);
  let visible = 0,
    hair = 0,
    edges = 0,
    sumX = 0;
  for (let y = 0; y < stop; y += 2)
    for (let x = 0; x < w; x += 2) {
      const i = 4 * (y * w + x);
      const r = d[i],
        g = d[i + 1],
        b = d[i + 2];
      if (Math.abs(r - red) + Math.abs(g - green) + Math.abs(b - blue) > 12) visible++;
      if (x < start || (!home && train)) continue;
      // The portrait in the station scene is in shadow. Exclude the blue window.
      const violet = train
        ? r > 35 && r >= g - 5 && b > g + 8 && b > r + 2
        : b > g + 20 && b > r + 8 && (theme.mode === 'light' || (r > 45 && b > 100));
      if (!violet) continue;
      hair++;
      sumX += x;
      const j = i + 8 * (w + 1);
      if (
        x + 2 < w &&
        y + 2 < h &&
        Math.abs(r - d[j]) + Math.abs(g - d[j + 1]) + Math.abs(b - d[j + 2]) > 35
      )
        edges++;
    }
  const coverage = visible / (Math.ceil(stop / 2) * Math.ceil(w / 2));
  const label = `${theme.key} ${home ? 'home' : 'chat'} ${w}×${h}`;
  if (home || train || w >= 1016) assert.ok(coverage > 0.001, label + ' blank wallpaper');
  if (!home && train) return; // The empty seat is deliberate.
  const detailed = edges >= Math.max(5, hair * 0.003);
  if (!home && w < 920) {
    assert.ok(hair * 4 < 48 || !detailed, label + ' portrait should be hidden');
    return;
  }
  const span = home ? Math.min(w, h) : Math.min(w / 2 - 376, h * 0.4);
  const minimum = home ? span ** 2 * (train ? 0.0006 : 0.002) : Math.max(48, span ** 2 * 0.005);
  assert.ok(
    hair * 4 >= minimum && detailed,
    `${label} insufficient portrait detail (${hair * 4}px, ${edges} edges)`,
  );
  if (home) assert.ok(sumX / hair / w >= (train ? 0.5 : 0.55), label + ' portrait outside upper right');
}

const linear = Array.from({ length: 256 }, (_, n) =>
  n <= 10 ? n / (255 * 12.92) : ((n / 255 + 0.055) / 1.055) ** 2.4,
);
const luminance = ([r, g, b]) => 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// The wallpaper rarely contains many distinct colours under the reading
// column. Check every pixel, then evaluate each distinct colour only once.
function measure({ width: w, height: h, data }, theme) {
  const inset = Math.ceil(Math.max(w / 2 - 376, w <= 540 ? 21 : 27));
  const body = new Set(),
    code = new Set();
  for (let y = 0; y < h; y++)
    for (let x = inset; x < w - inset; x++) {
      const i = 4 * (y * w + x);
      const pixel = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      body.add(pixel);
      if (x >= inset + 12 && x < w - inset - 12) code.add(pixel);
    }
  const text = color(theme.seeds.foreground);
  const inline = luminance(color(theme.seeds.codeForeground));
  const tokens = Object.entries(theme.syntax).map(([name, hex]) => [name, luminance(color(hex))]);
  const unpack = (pixel) => [pixel >> 16, (pixel >> 8) & 255, pixel & 255];
  const tint = (rgb, a) => luminance(rgb.map((n, i) => Math.round(n * (1 - a) + text[i] * a)));
  const fg = luminance(text);
  const min = { body: Infinity, inline: Infinity, syntax: Infinity };
  for (const pixel of body) {
    const rgb = unpack(pixel);
    min.body = Math.min(min.body, ratio(fg, luminance(rgb)));
    min.inline = Math.min(min.inline, ratio(inline, tint(rgb, 0.06)));
  }
  for (const pixel of code) {
    const bg = tint(unpack(pixel), 0.04);
    for (const [name, value] of tokens) {
      const contrast = ratio(value, bg);
      if (contrast < min.syntax) {
        min.syntax = contrast;
        min.token = name;
      }
    }
  }
  assert.ok(min.token, 'No syntax samples');
  return min;
}

async function contrast(page) {
  for (const key of themes) {
    const id = 'daydream-postcards-' + key;
    const theme = JSON.parse(read(`themes/${id}.json`));
    assert.equal(theme.id, id);
    assert.equal(theme.mode, key === 'doze' ? 'light' : 'dark');
    theme.key = key;
    await loadTheme(page, theme);
    const worst = { body: Infinity, inline: Infinity, syntax: Infinity };
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      checkPaint(await render(page, true), theme, true);
      const chat = await render(page, false);
      checkPaint(chat, theme, false);
      const sample = measure(chat, theme);
      for (const part of Object.keys(worst)) {
        worst[part] = Math.min(worst[part], sample[part]);
        assert.ok(
          sample[part] >= 4.5,
          `${key} ${width}×${height} ${part} contrast below 4.5: ${JSON.stringify(sample)}`,
        );
      }
    }
    console.log(
      key,
      Object.entries(worst)
        .map(([part, n]) => `${part} ${n.toFixed(2)}`)
        .join(', '),
    );
  }
  return `PASS: ${sizes.length} pane sizes × ${themes.length} themes. Wallpaper visibility and reading contrast ≥ 4.5:1 in Chromium simulation.`;
}

runOffline(contrast).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
