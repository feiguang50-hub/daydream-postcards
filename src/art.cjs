const sharp = require('sharp');
const path = require('node:path');

// Width, height, quality. Large backgrounds have anchors in render.cjs
// measured in source pixels. Reject changed aspect ratios at the source.
const specs = {
  'rain-home': ['platform', 1877, 838, 87],
  'rain-view': ['express', 2172, 724, 85],
  'rain-chat': ['ticket', 1586, 992, 93],
  'doze-home': ['desk', 2172, 724, 91],
  'doze-chat': ['nap', 900, 900, 93],
  'doze-detail': ['leaf', 540, 540, 89],
  'flip-home': ['atlas', 2061, 763, 95],
  'flip-chat': ['starlight', 900, 900, 91],
  'flip-detail': ['moon', 540, 540, 95],
};
async function loadArt() {
  const art = {};
  for (const [id, [stem, w, h, quality]] of Object.entries(specs)) {
    const file = path.join(__dirname, '..', 'art', stem + '.png');
    const input = sharp(file);
    const meta = await input.metadata();
    const margin = w === h;
    if (
      meta.format !== 'png' ||
      (meta.pages || 1) !== 1 ||
      meta.width * h !== meta.height * w ||
      (margin && !meta.hasAlpha)
    ) {
      throw new Error(
        `${stem}.png requires a static ${w}×${h} aspect ratio${margin ? ' with alpha' : ''}`,
      );
    }
    const raw = await input
      .resize(w, h)
      .webp({ quality, alphaQuality: 90, effort: 5, smartSubsample: true })
      .toBuffer();
    art[id] = {
      w,
      h,
      box: `0 0 ${w} ${h}`,
      img: `<image width="${w}" height="${h}" href="data:image/webp;base64,${raw.toString('base64')}"/>`,
    };
  }
  return art;
}
module.exports = { loadArt, specs };
