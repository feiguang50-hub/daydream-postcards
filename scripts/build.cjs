// Compile assets and the standalone preview from a single set of bytes.
const fs = require('node:fs');
const path = require('node:path');
const lucide = require('lucide');
const { loadArt } = require('../src/art.cjs');
const { createRenderer } = require('../src/render.cjs');
const palettes = require('../src/palettes.json');
const { version, name } = require('../package.json');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist', name);
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');
const write = (rel, text) => fs.writeFileSync(path.join(out, rel), text);
const json = (rel, object) => write(rel, JSON.stringify(object, null, 2) + '\n');
const data = (markup) => 'data:image/svg+xml;base64,' + Buffer.from(markup).toString('base64');

function preview(presets, logo) {
  const icons = new Set([
    'Folder',
    'AtSign',
    'Copy',
    'Check',
    'ThumbsUp',
    'ThumbsDown',
    'Minimize',
    'Maximize',
  ]);
  let html = read('preview/preview.html').replace(/@\{(\w+):(\d+)\}/g, (_, key, n) => {
    icons.add(key);
    return `<svg aria-hidden="true" width="${n}" height="${n}"><use href="#i-${key}"/></svg>`;
  });
  const markup = Array.from(icons, (k) => {
    const cells = lucide[k]
      .map(
        ([shape, s]) =>
          `<${shape} ${Object.entries(s)
            .map(([a, b]) => a + '="' + b + '"')
            .join(' ')}/>`,
      )
      .join('');
    return `<symbol id="i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${cells}</symbol>`;
  }).join('');
  const license = fs
    .readFileSync(path.resolve(path.dirname(require.resolve('lucide')), '../../LICENSE'), 'utf8')
    .replace(/\r\n/g, '\n');
  const credits = read('LICENSING.md') + '\n' + read('LICENSE') + '\n' + license;
  const parts = {
    ICON: data(logo),
    SPRITE: '<svg style="position:absolute;width:0;height:0" aria-hidden="true">' + markup + '</svg>',
    CSS: read('preview/preview.css'),
    JS: read('preview/preview.js'),
    DATA: JSON.stringify(presets).replaceAll('<', '\\u003c'),
    LICENSE: credits.replaceAll('--', '- -').replaceAll('>', '&gt;'),
  };
  return html.replace(/__([A-Z]+)__/g, (_, key) => {
    if (!(key in parts)) throw Error('Unknown preview slot ' + key);
    return parts[key];
  });
}

async function build() {
  const render = createRenderer(await loadArt());
  const logo = read('src/postmark.svg');
  const presets = {};
  for (const d of ['assets', 'themes']) fs.mkdirSync(path.join(out, d), { recursive: true });
  json('plugin.json', {
    $schema: 'https://antigravity.google/schemas/v1/plugin.json',
    name,
    displayName: '走神 · Gemini 娘',
    version,
    description:
      '猫睡进速写本，车票留在空座上，星星被她抱走了。三套静态主题。Gemini 娘原设 ZipZipPipe，非官方同人，仅限非商业使用。',
    logo: 'assets/postmark.svg',
  });
  write('assets/postmark.svg', logo);
  write('README.md', read('docs/INSTALL.md'));
  write('LICENSE.md', read('LICENSING.md') + '\n\n' + read('LICENSE'));
  for (const [key, palette] of Object.entries(palettes)) {
    const walls = {};
    const id = name + '-' + key;
    const theme = { id, ...palette, wallpapers: walls };
    const images = render(key, palette.seeds.background);
    for (const [surface, svg] of Object.entries(images)) {
      const src = `assets/${key}-${surface === 'chatColumn' ? 'column' : surface}.svg`;
      if (Buffer.byteLength(svg) > 512 * 1024)
        throw Error(src + ' exceeds the project budget of 512 KiB');
      write(src, svg);
      walls[surface] = { src, rendering: 'auto', opacity: 1 };
    }
    json('themes/' + id + '.json', theme);
    // Embed only in the preview. The plugin must keep relative, local file names.
    for (const surface of Object.keys(walls)) walls[surface].url = data(images[surface]);
    presets[key] = theme;
  }
  fs.writeFileSync(path.join(out, '..', 'index.html'), preview(presets, logo));
  console.log('Built ' + name + ' ' + version + ' and dist/index.html');
}
build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
