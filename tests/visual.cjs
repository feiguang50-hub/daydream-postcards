const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { PNG } = require('pngjs');
const { runOffline, settle, themes } = require('./browser.cjs');

const url = pathToFileURL(resolve(__dirname, '../dist/index.html')).href;
const views = ['home', 'chat'];
const sizes = [
  [320, 640],
  [340, 600],
  [360, 640],
  [381, 750],
  [399, 675],
  [480, 680],
  [481, 680],
  [541, 635],
  [580, 630],
  [600, 630],
  [700, 455],
  [701, 640],
  [760, 540],
  [831, 730],
  [930, 660],
  [970, 710],
  [971, 675],
  [1024, 600],
  [1061, 690],
  [1366, 768],
  [1600, 900],
  [1920, 1080],
  [2560, 1080],
  [900, 340],
  [390, 844],
  [1000, 720],
  [1024, 550],
  [1024, 700],
  [1111, 760],
  [1112, 760],
  [1120, 760],
  [1224, 760],
  [1280, 800],
  [1440, 965],
  [1440, 500],
  [320, 200],
  [971, 500],
  [1024, 520],
  [1150, 580],
  [1440, 650],
];

const toolbar = (page, action) => page.locator(`.toolbar [data-action="${action}"]`);
async function click(page, action) {
  await toolbar(page, action).click();
  await settle(page);
}

// A computed outline can be the same colour as the selected button.
// Compare painted edges away from the label and rounded corners.
async function checkFocus(page, theme) {
  await click(page, theme);
  const button = toolbar(page, theme);
  await page.keyboard.press('Tab');
  const { x, y, width, height } = await button.boundingBox();
  const clip = {
    x: Math.round(x) + 10,
    y: Math.round(y) - 5,
    width: Math.floor(width) - 20,
    height: Math.round(height) + 10,
  };
  const capture = async () => PNG.sync.read(await page.screenshot({ clip }));
  const before = await capture();
  await page.keyboard.press('Shift+Tab');
  const after = await capture();
  assert.ok(await button.evaluate((el) => el.matches(':focus-visible[aria-pressed="true"]')), theme);
  for (const top of [0, after.height - 8]) {
    let changed = 0;
    for (let x = 0; x < after.width; x++) {
      for (let y = top; y < top + 8; y++) {
        const i = 4 * (y * after.width + x);
        if ([0, 1, 2].some((c) => Math.abs(before.data[i + c] - after.data[i + c]) >= 48)) {
          changed++;
          break;
        }
      }
    }
    assert.ok(changed >= after.width / 2, `${theme} focus ring missing at y=${top}`);
  }
}

async function checkGallery(page, theme, view) {
  await click(page, 'gallery');
  const credit = page.locator('.subtitle:visible, .art-credit:visible');
  assert.equal(await credit.count(), 1, 'missing or duplicate visible artist credit');
  assert.match(await credit.innerText(), /ZipZipPipe.*非商用/);
  const duo = view === 'chat' && theme !== 'rain';
  const train = theme === 'rain' && view === 'home';
  const toggle = page.locator('.format');
  assert.equal(await toggle.isVisible(), train);
  const images = page.locator('.gallery img');
  const art = await images.evaluateAll((images) =>
    images.map((img) => {
      const { left, right, top, bottom, width, height } = img.getBoundingClientRect();
      return {
        webp:
          img.src.startsWith('data:image/webp;base64,') &&
          img.naturalWidth > 0 &&
          img.naturalHeight > 0,
        fits:
          getComputedStyle(img).objectFit === 'contain' &&
          width > 0 &&
          height > 0 &&
          left >= 0 &&
          top >= 0 &&
          right <= innerWidth &&
          bottom <= document.querySelector('.toolbar').getBoundingClientRect().top + 0.5,
        left,
        right,
        top,
        bottom,
      };
    }),
  );
  assert.equal(art.length, duo ? 2 : 1);
  assert.ok(
    art.every((img) => img.webp && img.fits),
    `${theme} ${view} artwork clipped or missing`,
  );
  if (duo) {
    const [a, b] = art;
    assert.ok(
      a.left >= b.right || b.left >= a.right || a.top >= b.bottom || b.top >= a.bottom,
      'artwork overlaps',
    );
    assert.ok(await images.evaluateAll(([a, b]) => a.src !== b.src), 'duplicate artwork');
  }
  if (train) {
    const width = () => images.evaluate((img) => img.naturalWidth);
    assert.equal(await width(), 1877);
    await toggle.click();
    await settle(page);
    assert.equal(await width(), 2172);
    await toggle.click();
    await settle(page);
    assert.equal(await width(), 1877);
  }
  await click(page, 'gallery');
  assert.ok(await page.locator('.app').isVisible());
}

async function checkThread(page, i) {
  const snippets = ['setTimeout', 'lastTrain', '猫是用铅笔画的'];
  assert.ok((await page.locator('article').innerText()).includes(snippets[i]));
  assert.equal(await page.locator('.sample').isVisible(), i !== 2);
}

async function checkInteractions(page) {
  const viewer = page.locator('#viewer');
  assert.equal(await page.title(), '走神 · Gemini 娘 · Antigravity 主题预览');
  assert.equal(await viewer.getAttribute('data-theme'), 'rain');
  assert.ok(await page.locator('.greeting').isVisible());

  for (const [i, theme] of themes.entries()) {
    await checkFocus(page, theme);
    for (const view of views) {
      await click(page, view);
      if (view === 'chat') await checkThread(page, i);
      await checkGallery(page, theme, view);
    }
  }

  for (const [key, theme] of [
    ['ArrowRight', 'doze'],
    ['ArrowLeft', 'flip'],
    ['2', 'rain'],
    ['1', 'doze'],
    ['3', 'flip'],
  ]) {
    await page.keyboard.press(key);
    assert.equal(await viewer.getAttribute('data-theme'), theme);
    await checkThread(page, themes.indexOf(theme));
  }
  for (const [key, selector] of [
    ['h', '.greeting'],
    ['c', '.ask'],
    ['w', '.gallery'],
    ['Escape', '.app'],
  ]) {
    await page.keyboard.press(key);
    assert.ok(await page.locator(selector).isVisible(), key);
  }
  await click(page, 'full');
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.keyboard.press('f');
  await page.waitForFunction(() => !document.fullscreenElement);
}

async function checkHistory(page) {
  const history = page.locator('.history');
  await history.nth(1).click();
  await checkThread(page, 1);
  await click(page, 'doze');
  await checkThread(page, 1); // Explicitly selected threads persist across theme changes.
  await history.last().click();
  await checkThread(page, 2);
  await page.locator('.new').click();
  assert.ok(await page.locator('.greeting').isVisible());
  for (const visible of [false, true]) {
    await page.locator('.panel-button').click();
    assert.equal(await page.locator('aside').isVisible(), visible);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await click(page, 'chat');
  await checkGallery(page, 'doze', 'chat');
  for (const i of [0, 2]) {
    await page.selectOption('#threads', String(i));
    await checkThread(page, i);
  }
}

// Executed in the page. Check geometry and hit targets rather than exact font metrics.
function layoutIssues({ theme, view }) {
  const get = (selector) => document.querySelector(selector);
  const rect = (selector) => get(selector).getBoundingClientRect();
  const shown = (el) =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    el.offsetWidth > 0 &&
    el.offsetHeight > 0;
  const issues = [];
  const requireVisible = (selector) => {
    if (!shown(get(selector))) issues.push('missing ' + selector);
  };
  const state = get('#viewer').dataset;
  if (state.theme !== theme || state.view !== view) issues.push('wrong selection');
  for (const action of ['doze', 'rain', 'flip', 'home', 'chat', 'gallery']) {
    const selector = `.toolbar [data-action="${action}"]`;
    requireVisible(selector);
    const button = get(selector);
    const { left, right, top, bottom } = button.getBoundingClientRect();
    if (
      left < -0.5 ||
      right > innerWidth + 0.5 ||
      top < 0 ||
      bottom > innerHeight + 0.5 ||
      !button.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2))
    )
      issues.push('clipped ' + action);
    if (button.getAttribute('aria-pressed') !== String([theme, view].includes(action)))
      issues.push('wrong pressed state ' + action);
  }
  const main = rect('main'),
    composer = rect('.composer');
  if (innerWidth === 1224 && main.width !== 960) issues.push('expected 960px pane');
  if (main.height > 240) {
    requireVisible('.composer');
    requireVisible('.tools');
    if (composer.left < main.left || composer.right > main.right || composer.bottom > main.bottom)
      issues.push('composer clipped');
  }
  for (const el of document.querySelectorAll('html,.toolbar,.tools,.reading,pre')) {
    if (shown(el) && el.scrollWidth > el.clientWidth + 1)
      issues.push('overflow ' + (el.className || el.tagName));
  }
  const home = view === 'home';
  const content = home ? '.greeting' : '.reading';
  requireVisible(content);
  requireVisible(home ? '.home-art' : '.chat-art');
  if (!home) {
    requireVisible('.column');
    requireVisible('.ask');
    if (rect(content).height < 80) issues.push('conversation too short');
  }
  const area = rect(content);
  if (area.top < main.top - 0.5 || area.bottom > main.bottom + 0.5) issues.push('content clipped');
  if (composer.height && area.bottom > composer.top + 0.5) issues.push('composer overlap');
  return issues;
}

async function checkEnd(page, theme) {
  const reading = page.locator('.reading');
  await reading.press('End');
  await page.waitForFunction(() => {
    const r = document.querySelector('.reading');
    return r.scrollTop > 0 && r.scrollTop + r.clientHeight >= r.scrollHeight - 1;
  });
  assert.ok(
    await reading.evaluate((r) => {
      const end = r.querySelector('.actions button'),
        box = end.getBoundingClientRect();
      const area = r.getBoundingClientRect();
      return (
        box.top >= area.top - 1 &&
        box.bottom <= area.bottom + 1 &&
        end.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
      );
    }),
    `${theme} last action inaccessible at 320×200`,
  );
}

async function visual(page) {
  page.setDefaultTimeout(5000);
  await checkInteractions(page);
  // Run before selecting a history item, so each theme exercises its own example.
  let cases = 0;
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    for (const theme of themes) {
      await click(page, theme);
      for (const view of views) {
        await click(page, view);
        const label = `${width}x${height}-${theme}-${view}`;
        const issues = await page.evaluate(layoutIssues, { theme, view });
        if (process.env.SCREENSHOTS === '1' && (issues.length || [390, 1280].includes(width))) {
          await page.screenshot({ path: `artifacts/${label}.png` });
        }
        assert.deepEqual(issues, [], `${label}: ${issues.join(', ')}`);
        if (width === 320 && height === 200 && view === 'chat') await checkEnd(page, theme);
        cases++;
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await settle(page);
  await checkHistory(page);
  return `PASS: ${cases} layouts, keyboard navigation, focus, scrolling, galleries and offline preview.`;
}

runOffline(visual, url).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
