const ns = 'http://www.w3.org/2000/svg';
const bgRect = (bg) => `<rect width="100%" height="100%" fill="${bg}"/>`;
const svg = (bg, body) =>
  `<svg xmlns="${ns}" width="100%" height="100%">${bgRect(bg)}\n${body}\n</svg>`;
function createRenderer(images) {
  const art = (name) => images[name];
  const homeSettings = {
    // Reserve space around the greeting, 38% from the top of the pane.
    doze: {
      height: 43.4,
      fade: 0.9,
      west: 0.043,
      css: `
   @media(min-aspect-ratio:107/100){.lift{transform:translateY(clamp(-6.2vh, 32vh - 29.5vw, 0px))}}
   @media(max-height:540px){.bounds{transform:scale(.90)}}
   @media(max-height:430px){.bounds{transform:scale(.72)}}
   @media(max-height:430px) and (min-aspect-ratio:3/1){.bounds{transform:scale(.87)}}
   @media(max-height:310px){.bounds{transform:scale(.63)}}
   @media(max-height:240px){.bounds{transform:scale(.94)}}`,
    },
    rain: {
      height: 67.5,
      fade: 0.883,
      west: 0.097,
      css: `
   image{filter:brightness(1.1) contrast(1.035)}
   @media(min-height:601px) and (max-aspect-ratio:3/2){.west{display:none}}
   @media(max-height:600px){.bounds{transform:scale(.91)}}
   @media(max-height:430px){.bounds{transform:scale(.72)}}
   @media(max-height:325px){.bounds{transform:scale(.64)}}
   @media(max-height:240px){.bounds{transform:scale(.98)}}`,
    },
    flip: {
      height: 41.8,
      fade: 0.85,
      west: 0.06,
      css: `
   @media(min-aspect-ratio:96/100){.lift{transform:translateY(-1.55vh)}}
   @media(max-height:430px){.bounds{transform:scale(.86)}}`,
    },
  };
  // Keep the girl and station at the same scale. Use the longer painting when
  // the hills need more room, letting only the distant scenery change width.
  function panorama() {
    const long = art('rain-view');
    function scene(id, source, w, h, left, right) {
      const r = w - right,
        m = right - left;
      return `<g class="panorama ${id}" style="--l:calc(var(--t) * ${left / h});--rx:calc(100vw - var(--t) * ${r / h});--scale:calc(var(--t) / ${h}px)">
      <g style="transform:translateX(calc(var(--l) - .65px)) scale(calc((var(--rx) - var(--l) + 1.3px) / ${m}px), var(--scale))"><svg width="${m}" height="${h}" viewBox="${left} 0 ${m} ${h}"><use href="#${source}"/></svg></g>
      <g style="transform:scale(var(--scale))"><svg width="${left}" height="${h}" viewBox="0 0 ${left} ${h}"><use href="#${source}"/></svg></g>
      <g style="transform:translateX(var(--rx)) scale(var(--scale))"><svg width="${r}" height="${h}" viewBox="${right} 0 ${r} ${h}"><use href="#${source}"/></svg></g>
      <rect style="height:calc(var(--t) + 1px)" width="100%" fill="url(#hem)"/>
    </g>`;
    }
    return `<defs><g id="longTrain">${long.img}</g></defs><style>
    .panorama{display:none;--t:67.5vh}
    .panorama svg{overflow:hidden}
    @supports (transform:scale(calc(1vh / 1px))){
      @media(min-aspect-ratio:152/100){.standard{display:inline}.bounds{display:none}}
      @media(min-aspect-ratio:178/100){.standard{display:none}.express{display:inline;--t:clamp(66vh,33.33vw,75vh)}}
      @media(max-height:600px){.standard{--t:62vh}}
      @media(max-height:430px){.standard{--t:58vh}}
    }
  </style>
  ${scene('standard', 'painting', 1877, 838, 574, 865)}
  ${scene('express', 'longTrain', long.w, long.h, 478, 1480)}`;
  }
  function home(key, bg) {
    const { w, h, box, img } = art(key + '-home'),
      s = homeSettings[key];
    const desk = key === 'doze';
    const field = key === 'flip' ? '#010B57' : bg;
    return svg(
      bg,
      `<style>.bounds{transform-origin:100% 0}${s.css}</style>
   <defs>
    <g id="painting">${img}</g>
    ${
      desk
        ? `<linearGradient id="shoulder"><stop offset=".47" stop-color="black"/><stop offset=".566" stop-color="white"/></linearGradient>
    <linearGradient id="line" x2="0" y2="1"><stop offset=".617" stop-color="white" stop-opacity="0"/><stop offset=".72" stop-color="white"/></linearGradient>
    <mask id="sleeve" maskUnits="userSpaceOnUse" x="0" y="0" width="2172" height="724">
      <rect width="2172" height="724" fill="url(#shoulder)"/><rect width="2172" height="724" fill="url(#line)"/>
    </mask>
    <clipPath id="leaf"><path d="M0 0H1060V462H0Z"/></clipPath>
    <linearGradient id="blend"><stop offset=".72" stop-color="${field}" stop-opacity="0"/><stop offset="1" stop-color="${field}"/></linearGradient>
    <linearGradient id="foot" x2="0" y2="1"><stop offset=".9" stop-color="${field}" stop-opacity="0"/><stop offset="1" stop-color="${field}"/></linearGradient>`
        : ''
    }
    <linearGradient id="hem" x2="0" y2="1"><stop offset="${s.fade}" stop-color="${bg}" stop-opacity="0"/><stop offset="1" stop-color="${bg}"/></linearGradient>
    <linearGradient id="west"><stop stop-color="${field}"/><stop offset="${s.west}" stop-color="${field}" stop-opacity="0"/></linearGradient>
   </defs>
   ${key === 'rain' ? panorama() : ''}
   <g class="bounds"><g class="lift"><svg overflow="visible" ${key === 'flip' ? 'x="18%" width="82%"' : 'width="100%"'} height="${s.height}%" viewBox="${box}" preserveAspectRatio="xMaxYMin meet">
     <rect x="-16384" width="16390" height="${h}" fill="${field}"/>
     <use href="#painting" ${desk ? 'mask="url(#sleeve)"' : ''}/>
     <rect class="west" x="-6" width="${w + 6}" height="${h}" fill="url(#west)"/>
     <rect x="-16384" width="${16384 + w}" height="${h + 1}" fill="url(#hem)"/>
   </svg></g></g>
   ${
     desk
       ? `<svg width="100%" height="32.8%" viewBox="${box}" preserveAspectRatio="xMinYMin meet">
    <g clip-path="url(#leaf)">
     <use href="#painting"/>
     <rect width="1060" height="462" fill="url(#blend)"/>
     <rect width="1060" height="462" fill="url(#foot)"/>
    </g>
   </svg>`
       : ''
   }`,
    );
  }

  function windowScene(bg) {
    // Keep both ends, from ceiling to seat. Only the quiet pane between them stretches.
    const { box, img, w, h } = art('rain-chat');
    return svg(
      bg,
      `<defs>
    <g id="train">${img}</g>
    <linearGradient id="shade"><stop stop-color="${bg}" stop-opacity="0"/><stop offset=".062" stop-color="${bg}" stop-opacity=".12"/><stop offset=".134" stop-color="${bg}" stop-opacity=".48"/><stop offset=".45" stop-color="${bg}" stop-opacity=".36"/><stop offset=".55" stop-color="${bg}" stop-opacity=".36"/><stop offset=".866" stop-color="${bg}" stop-opacity=".48"/><stop offset=".938" stop-color="${bg}" stop-opacity=".12"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/></linearGradient>
    <linearGradient id="seat" x2="0" y2="1"><stop offset=".72" stop-color="${bg}" stop-opacity="0"/><stop offset=".837" stop-color="${bg}"/></linearGradient>
    <linearGradient id="glass"><stop stop-color="white"/><stop offset=".185" stop-color="white"/><stop offset=".43" stop-color="black"/></linearGradient>
    <mask id="winL" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#glass)"/></mask>
    <mask id="winR" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#glass)" transform="translate(${w} 0) scale(-1 1)"/></mask>
  </defs>
  <style>
   .narrow,.tall{display:none}
   @media(max-width:919px){.narrow{display:inline}}.east{transform-origin:100% 0}
   @media(max-aspect-ratio:1599/1000){.tall{display:inline}.wide{display:none}}
   @media(max-width:1140px){.east,.west{transform:scaleX(.85)}}
   @media(max-width:1010px){.east,.west{transform:scaleX(.71)}}
   @media(max-width:870px){.east,.west{transform:scaleX(.68)}}
  </style>
  <svg viewBox="525 0 536 992" width="100%" height="100%" preserveAspectRatio="none"><use href="#train"/></svg>
  ${['west', 'east']
    .map(
      (side, i) => `<g class="${side}">
    ${['wide', 'tall'].map((kind, j) => `<svg class="${kind}" viewBox="${box}" width="100%" height="100%" preserveAspectRatio="x${i ? 'Max' : 'Min'}YMid ${j ? 'slice' : 'meet'}"><g mask="url(#win${i ? 'R' : 'L'})"><use href="#train"/></g></svg>`).join('')}
  </g>`,
    )
    .join('')}
  <rect width="1100" height="100%" x="50%" transform="translate(-550 0)" fill="url(#shade)"/>
  <rect class="narrow" width="100%" height="100%" fill="url(#seat)"/>
  `,
    );
  }
  function margin(key, bg) {
    // The reading column is 752 px. Center each spot in the space on its side.
    // Bound the image itself, including its transparent pixels, inside the margin.
    const { box, img } = art(key + '-chat'),
      d = key === 'doze';
    const r = d ? 96 : 73,
      side = art(key + '-detail'),
      detailSize = d ? 81 : 76;
    const scales = [
      [920, 0.36],
      [960, 0.445],
      [1000, 0.55],
      [1040, 0.655],
      [1090, 0.78],
      [1140, 0.92],
      [1190, 1.04],
      [1270, 1.17],
      [1410, 1.31],
      [1660, 1.48],
    ];
    return svg(
      bg,
      `<style>
   .spot,.pencil{display:none}
   @media(min-width:920px){
     .spot{display:inline;transform:translate(max(calc(75vw + 190px),calc(100vw - 215px)),${d ? 65 : 31}vh)}
     .pencil{display:inline;transform:translate(min(calc(25vw - 190px),215px),${d ? 25 : 65}vh)}
   }
   ${scales.map(([width, ratio]) => `@media(min-width:${width}px){.adjust{transform:scale(${ratio})}}`).join('\n   ')}
   @media(max-height:480px) and (min-width:1090px){.fit{transform:scale(.74)}}
   @media(max-height:310px){.fit{transform:scale(.55)}}
   @media(max-height:200px){.spot,.pencil{display:none}}
   </style>
   <g class="spot"><g class="fit"><g class="adjust">
     <svg x="-${r}" y="-${r}" width="${r * 2}" height="${r * 2}" viewBox="${box}" preserveAspectRatio="xMidYMid meet">
       ${img}
     </svg>
   </g></g></g>
   <g class="pencil"><g class="fit"><g class="adjust">
      <svg x="-${detailSize}" y="-${detailSize}" width="${2 * detailSize}" height="${2 * detailSize}" viewBox="${side.box}" preserveAspectRatio="xMidYMid meet">
       ${side.img}
      </svg>
   </g></g></g>`,
    );
  }
  function column(bg, key) {
    const a = key === 'rain' ? 0.752 : 0.94;
    const stops =
      key !== 'rain'
        ? [
            [0, 0],
            [0.038, 0],
            [0.053, 0.93],
            [0.5, 0.98],
          ]
        : [
            [0, 0],
            [0.02, a * 0.19],
            [0.044, a * 0.74],
            [0.064, a],
            [0.126, a],
            [0.24, a * 0.97],
            [0.5, a * 0.96],
          ];
    const both = stops.concat(
      stops
        .slice(0, -1)
        .reverse()
        .map(([n, v]) => [1 - n, v]),
    );
    return `<svg xmlns="${ns}" viewBox="0 0 1000 1000" preserveAspectRatio="none">
   <defs><linearGradient id="paper">${both.map(([n, v]) => `<stop offset="${n}" stop-color="${bg}" stop-opacity="${v.toFixed(3)}"/>`).join('')}</linearGradient></defs>
   <style>.quiet{opacity:0}@media(max-width:847px){.quiet{opacity:.42}}@media(max-width:580px){.quiet{opacity:.64}}</style>
   <rect width="100%" height="100%" fill="url(#paper)"/>
   <rect class="quiet" width="100%" height="100%" fill="${bg}"/>
  </svg>`;
  }
  return function wallpaper(key, bg) {
    return {
      home: home(key, bg),
      chat: key === 'rain' ? windowScene(bg) : margin(key, bg),
      chatColumn: column(bg, key),
    };
  };
}
module.exports = { createRenderer };
