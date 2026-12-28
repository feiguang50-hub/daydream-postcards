const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const frame = $('#viewer'),
  small = matchMedia('(max-width:700px)'),
  compact = matchMedia('(max-width:970px)');
const symbol = (key, n = 14) =>
  `<svg width="${n}" height="${n}" aria-hidden="true"><use href="#i-${key}"/></svg>`;
const examples = [
  {
    title: '只眯二十分钟',
    project: 'nap-clock',
    time: '刚刚',
    ask: '写个二十分钟的午睡倒计时。我切去别的标签页再回来，它可别也跟着睡着了。',
    body: '先记住该醒的时刻。每次刷新数字，都拿这个时刻减去当前时间，哪怕浏览器错过了几百次刷新，回来时也能对上。',
    lang: 'javascript',
    code: `<keyword>const</keyword> end = Date.<function>now</function>() + <number>20</number> * <number>60_000</number>;
<keyword>const</keyword> clock = document.<function>querySelector</function>(<string>'#clock'</string>);

<keyword>function</keyword> <function>tick</function>() {
  <comment>// 剩余时间向上取整，最后一秒也算数</comment>
  <keyword>const</keyword> left = Math.<function>ceil</function>((end - Date.<function>now</function>()) / <number>1000</number>);
  <keyword>if</keyword> (left &lt;= <number>0</number>) {
    clock.<property>textContent</property> = <string>'醒醒，铅笔要滚下去了。'</string>;
    <keyword>return</keyword>;
  }
  <keyword>const</keyword> mm = Math.<function>floor</function>(left / <number>60</number>);
  <keyword>const</keyword> ss = <builtin>String</builtin>(left % <number>60</number>).<function>padStart</function>(<number>2</number>, <string>'0'</string>);
  clock.<property>textContent</property> = mm + <string>':'</string> + ss;
  <function>setTimeout</function>(tick, <number>250</number>);
}
<function>tick</function>();`,
    end: '把这段脚本放在 <code>&lt;output id="clock"&gt;&lt;/output&gt;</code> 后面。页面重新运行时会校准显示，电脑休眠期间它没法叫醒你。',
  },
  {
    title: '雨夜的末班车',
    project: 'rain-check',
    time: '24 分钟',
    ask: '现在是 23:52，末班车零点零六分开，走到站台要九分钟。我还能在屋檐下躲多久的雨？',
    body: '还能躲 <strong>5 分钟</strong>。最晚 23:57 得走，那样刚好踩点到站。想留两分钟找站台，就在 23:55 撑伞出发。',
    lang: 'typescript',
    code: `<comment>// 日期写全，末班车开在第二天</comment>
<keyword>function</keyword> <function>lastTrain</function>(now: <builtin>string</builtin>, departure: <builtin>string</builtin>, walk: <builtin>number</builtin>) {
  <keyword>const</keyword> ms = Date.<function>parse</function>(departure) - Date.<function>parse</function>(now);
  <keyword>return</keyword> Math.<function>floor</function>(ms / <number>60_000</number>) - walk;
}

<keyword>const</keyword> spare = <function>lastTrain</function>(
  <string>'2026-12-28T23:52:00+08:00'</string>,
  <string>'2026-12-29T00:06:00+08:00'</string>,
  <number>9</number>
);`,
    end: '如果 <code>spare</code> 小于零，按这个步速就赶不上了。别冒雨跑，换条路线吧。',
  },
  {
    title: '铅笔猫不肯落地',
    project: 'pencil-cat',
    time: '昨天',
    ask: '写个小故事。纸上画了只猫，把本子倒过来，它怎么也不肯掉下去。',
    body: '猫是用铅笔画的。画到最后，我给它添了四只爪子，偏偏忘了画地板。<br><br>我把本子倒过来。它还蹲在原处，只有尾巴尖轻轻摆了一下。<br><br>“你抓着什么呢？”<br><br>它抬起一只前爪。肉垫底下露出半截横线，是我昨天没写完的等号。<br><br>我赶紧给它补了块地板，又在旁边画了只碗。它这才松开爪子，跳下来，低头闻了闻。',
    end: '“鱼呢？”<br><br>我翻遍了铅笔盒。橡皮上倒是沾着两根鱼刺。',
  },
];
const keys = Object.keys(presets);
let theme = 'rain',
  view = 'home',
  active = 0,
  gallery = false,
  folded = compact.matches;
const args = new URLSearchParams(location.hash.slice(1));
if (keys.includes(args.get('theme'))) theme = args.get('theme');
active = keys.indexOf(theme);
let followTheme = true,
  panorama = false;
if (args.get('view') === 'chat') view = 'chat';
if (args.has('art')) gallery = true;
if (args.has('clean')) frame.classList.add('clean');
if (args.has('fold')) folded = true;
$('#history').innerHTML = examples
  .map(
    (e, i) =>
      `<button class="history" data-row="${i}"><p><span>${e.title}</span><span>${e.time}</span></p><small>${symbol('Folder', 13)} ${e.project}</small></button>`,
  )
  .join('');
$('#threads').replaceChildren(...examples.map((e, i) => new Option(e.title, i)));
$('#threads').addEventListener('change', (e) => {
  active = Number(e.target.value);
  followTheme = false;
  setChat();
  render();
});
function setChat() {
  const ex = examples[active];
  $('#threads').value = String(active);
  const code = ex.code
    ? ex.code.replace(/<(\w+)>/g, '<span style="color:var(--token-$1)">').replace(/<\/\w+>/g, '</span>')
    : '';
  $('#topic').textContent = ex.title;
  $('article').innerHTML =
    `<div class="ask">${ex.ask}</div><p>${ex.body}</p>` +
    (code
      ? `<div class="sample"><div class="code-title">${ex.lang}<span>${symbol('AtSign', 13)}<button data-copy="pre" aria-label="复制代码" title="复制代码">${symbol('Copy', 13)}</button></span></div><pre>${code}</pre></div>`
      : '') +
    `<p>${ex.end}</p><div class="actions"><button data-copy="answer" title="复制回复" aria-label="复制回复">${symbol('Copy')}</button>${symbol('ThumbsUp')}${symbol('ThumbsDown')}</div>`;
  $('.reading').scrollTop = 0;
}
function loadImage(node, src, opacity = 1) {
  if (node.getAttribute('src') !== src) node.src = src;
  node.style.opacity = opacity;
}
function originalArt(spec) {
  if (!spec.original) {
    const svg = atob(spec.url.split(',')[1]);
    spec.original = svg.match(/data:image\/webp;base64,[A-Za-z0-9+/=]+/g) || [spec.url];
  }
  return spec.original;
}
function render() {
  const p = presets[theme];
  for (const [k, v] of Object.entries(p.seeds)) frame.style.setProperty('--' + k, v);
  for (const [k, v] of Object.entries(p.syntax)) frame.style.setProperty('--token-' + k, v);
  frame.dataset.theme = theme;
  frame.dataset.view = view;
  frame.classList.toggle('folded', folded || small.matches);
  frame.classList.toggle('wall', gallery);
  for (const [k, selector] of Object.entries({
    home: '.home-art',
    chat: '.chat-art',
    chatColumn: '.column',
  })) {
    const spec = p.wallpapers[k];
    const target = $(selector);
    target.hidden = !spec;
    if (spec) loadImage(target, spec.url, spec.opacity);
  }
  const full = $('.gallery img');
  const toggle = $('.gallery .format');
  const trainArt = gallery && theme === 'rain' && view === 'home';
  toggle.hidden = !trainArt;
  toggle.textContent = panorama ? '看近景' : '看全景';
  if (gallery) {
    $('.gallery').style.background =
      view === 'chat'
        ? p.seeds.background
        : { doze: '#FDECDC', rain: '#192535', flip: '#010E4F' }[theme];
    const art = originalArt(p.wallpapers[view]);
    const hero = art[trainArt && panorama ? 1 : 0],
      detail = trainArt ? null : art[1];
    const galleryPane = $('.gallery');
    let side = galleryPane.querySelector('.minor');
    if (detail) {
      if (!side) {
        side = document.createElement('img');
        side.className = 'minor';
        galleryPane.append(side);
      }
      side.alt = p.label + (theme === 'doze' ? ' · 猫咪速写本' : ' · 缺了一颗星的轨道');
      loadImage(side, detail);
    } else side?.remove();
    galleryPane.classList.toggle('duo', !!detail);
    loadImage(full, hero);
    full.alt =
      p.label +
      ' · ' +
      (view === 'home' ? '首页' : '对话') +
      '原画' +
      (trainArt ? (panorama ? ' · 全景' : ' · 近景') : '');
  }
  $$('.history').forEach((b, i) => b.classList.toggle('selected', view === 'chat' && i === active));
  $$('[data-action]').forEach((b) => {
    const a = b.dataset.action;
    if (a === 'full' || a === 'format') return;
    b.setAttribute(
      'aria-pressed',
      String(a === theme || a === view || (a === 'gallery' && gallery) || (a === 'side' && !folded)),
    );
  });
  const artButton = $('[data-action=gallery]');
  artButton.querySelector('span').textContent = gallery ? '回到界面' : '看原画';
  artButton.setAttribute('aria-label', gallery ? '回到界面' : '看原画');
  artButton.title = artButton.getAttribute('aria-label') + ' (W)';
  $('#notice').textContent =
    p.label + (view === 'home' ? '，首页' : '，对话') + (gallery ? '，原画' : '');
}
async function copyText(b) {
  const nodes = b.dataset.copy === 'pre' ? [$('pre')] : $$('article>p, article pre');
  const value = nodes.map((n) => n.innerText).join('\n\n');
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const el = document.createElement('textarea');
    el.value = value;
    el.className = 'sr';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    el.remove();
    if (!ok) {
      $('#notice').textContent = '复制不可用，请选中文字复制';
      return;
    }
  }
  b.innerHTML = symbol('Check');
  $('#notice').textContent = '已复制';
  setTimeout(() => (b.innerHTML = symbol('Copy')), 1350);
}
async function choose(a) {
  if (keys.includes(a)) {
    theme = a;
    if (followTheme) {
      active = keys.indexOf(a);
      setChat();
    }
  }
  if (a === 'chat' || a === 'home') {
    view = a;
    $('.reading').scrollTop = 0;
  }
  if (a === 'side') folded = !folded;
  if (a === 'gallery') {
    if (!gallery) {
      const box = $('main').getBoundingClientRect();
      panorama = box.width >= 1.78 * box.height;
    }
    gallery = !gallery;
  }
  if (a === 'format') panorama = !panorama;
  if (a === 'full') {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $('#notice').textContent = '当前环境不支持全屏';
      return;
    }
  }
  render();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.copy) {
    copyText(b);
    return;
  }
  if (b.dataset.row !== undefined) {
    active = Number(b.dataset.row);
    followTheme = false;
    view = 'chat';
    setChat();
    render();
    return;
  }
  choose(b.dataset.action);
});
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.target.tagName === 'SELECT') return;
  const k = e.key.toLowerCase();
  if (k === 'arrowright' || k === 'arrowleft') {
    e.preventDefault();
    choose(keys[(keys.indexOf(theme) + (k === 'arrowright' ? 1 : 2)) % 3]);
    return;
  }
  const action = {
    1: 'doze',
    2: 'rain',
    3: 'flip',
    w: 'gallery',
    f: 'full',
    h: 'home',
    c: 'chat',
    escape: gallery ? 'gallery' : '',
  }[k];
  if (action) choose(action);
});
document.addEventListener('fullscreenchange', () => {
  const b = $('[data-action=full]'),
    entered = !!document.fullscreenElement;
  b.innerHTML = symbol(entered ? 'Minimize' : 'Maximize', 17);
  b.title = entered ? '退出全屏 (F)' : '全屏预览 (F)';
  b.setAttribute('aria-label', b.title);
});
compact.addEventListener('change', () => {
  folded = compact.matches;
  render();
});
small.addEventListener('change', render);
setChat();
render();
