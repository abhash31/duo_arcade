// The little picture on every game box in the lobby: window.ART[game] = an SVG, 160 x 100.
(() => {
  const PAPER = '#FFFCF6', INK = '#4A3024', RED = '#D2634A', YELLOW = '#E6B961', BLUE = '#7FA3BF', GREEN = '#9DB487', OAK = '#B27B46';
  const PINK = '#F287B0', SKY = '#6FA9E8'; // the two of you

  const r = (x, y, w, h, fill, rx = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`;
  const c = (x, y, q, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${q}" fill="${fill}" ${more}/>`;
  const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
  const l = (d, stroke, w = 2, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
  const t = (x, y, size, s, fill = INK, font = 'Young Serif, Georgia, serif', more = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${fill}" style="font-family:${font}" ${more}>${s}</text>`;
  const turn = (deg, x, y, s) => `<g transform="rotate(${deg} ${x} ${y})">${s}</g>`;
  const box = (x, y, fill, s = 14) => r(x, y, s, s, fill, 2.5) + c(x + s * 0.33, y + s * 0.4, s * 0.09, INK) + c(x + s * 0.67, y + s * 0.4, s * 0.09, INK);
  const tile = (x, y, s, letter, fill, ink = PAPER) => r(x, y, s, s, fill, 2.5) + t(x + s / 2, y + s * 0.76, s * 0.74, letter, ink);
  const word = (x, y, s, letters, fills, ink) => [...letters].map((a, i) => tile(x + i * (s + 2), y, s, a, fills[i], ink)).join('');
  const heart = (x, y, s, fill) => p(`M${x} ${y + s} C${x - s * 1.5} ${y - s * 0.1} ${x - s * 0.7} ${y - s} ${x} ${y - s * 0.3} C${x + s * 0.7} ${y - s} ${x + s * 1.5} ${y - s * 0.1} ${x} ${y + s}Z`, fill);
  const star = (x, y, s, fill) => p([...Array(10).keys()].map((i) => { const a = (i * Math.PI) / 5 - Math.PI / 2; const q = i % 2 ? s * 0.45 : s; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('') + 'Z', fill);
  const grid = (cols, rows, f) => [...Array(cols * rows).keys()].map((i) => f(i % cols, Math.floor(i / cols), i)).join('');
  const pencil = (x, y, deg) => turn(deg, x, y, r(x - 3, y - 34, 6, 28, RED) + p(`M${x - 3} ${y - 6} L${x + 3} ${y - 6} L${x} ${y}Z`, '#F3DDB4') + r(x - 3, y - 38, 6, 5, PINK, 1.5));

  // game: [background, picture]
  const PICTURES = {
    chase: ['#3C4468', c(40, 22, 10, '#F6E6B8') + r(0, 62, 46, 40, '#23283F') + r(58, 54, 40, 48, '#2B3150') + r(112, 66, 48, 40, '#23283F')
      + grid(3, 3, (a, b) => r(64 + a * 11, 62 + b * 12, 6, 7, (a + b) % 2 ? YELLOW : '#454D78', 1)) + box(64, 38, PINK) + box(94, 26, SKY) + l('M52 46 L60 46 M50 51 L58 51 M82 34 L90 34', '#FFFFFF88')
      + r(8, 50, 24, 12, PAPER, 3) + r(8, 55, 24, 3, '#56789A') + r(13, 46, 6, 5, RED, 1.5) + r(20, 46, 6, 5, SKY, 1.5)],
    tower: ['#38597A', [[24, 20], [58, 34], [140, 60], [16, 62], [96, 14]].map(([x, y]) => star(x, y, 3, '#FFFFFF77')).join('') + r(6, 84, 148, 20, '#5E8B5A') + r(16, 70, 36, 6, PINK, 3) + r(50, 54, 36, 6, SKY, 3)
      + r(92, 34, 40, 6, PAPER, 3) + r(98, 10, 20, 24, YELLOW, 4) + star(108, 22, 7, PAPER) + box(26, 56, PINK) + box(58, 40, SKY)],
    prison: ['#6B7480', grid(6, 5, (a, b) => r(a * 30 - (b % 2) * 14, b * 21, 28, 19, '#5F6873', 1.5)) + r(76, 12, 38, 32, '#26303C', 3) + [84, 93, 102].map((x) => r(x, 12, 3, 32, '#B9C2CC')).join('')
      + p('M20 0 L30 0 L92 84 L22 84Z', '#FFE9A855') + r(0, 84, 160, 16, '#48505A') + box(42, 70, PINK) + box(106, 70, SKY) + l('M100 44 L112 66', PAPER, 2, 'stroke-dasharray="4 3"')],
    lights: ['#2A2036', `<defs><radialGradient id="artGlow"><stop offset="0" stop-color="#FFE3A0" stop-opacity=".95"/><stop offset="1" stop-color="#FFE3A0" stop-opacity="0"/></radialGradient></defs>` + c(72, 52, 50, 'url(#artGlow)')
      + p('M0 0 H160 V12 L146 26 L132 10 L112 22 L96 8 L60 14 L44 6 L22 24 L8 10 L0 20Z', '#1B1424') + r(0, 82, 160, 18, '#1B1424') + box(48, 68, PINK) + box(84, 68, SKY)
      + l('M66 50 Q72 40 78 50', OAK, 2.5) + r(65, 50, 14, 18, YELLOW, 3) + r(69, 54, 6, 10, PAPER, 2) + p('M132 82 L138 62 L145 82Z', BLUE) + p('M142 82 L147 70 L153 82Z', GREEN)],
    heist: ['#8E4A40', r(0, 82, 160, 18, '#6D352D') + r(48, 14, 58, 44, YELLOW, 2) + r(53, 19, 48, 34, '#9CC4D6') + p('M53 53 L70 34 L82 45 L90 38 L101 53Z', '#5E8B5A') + c(91, 27, 4, '#FFE9A8')
      + l('M0 70 L160 58 M0 40 L42 46 M112 26 L160 18', '#FF6A5C', 1.6) + box(52, 68, PINK) + box(90, 68, SKY)],
    detective: ['#35564C', turn(-7, 50, 46, r(20, 16, 50, 60, '#F6EAD0', 2) + [28, 36, 44].map((y) => r(27, y, 34, 2.5, '#C9AE8A')).join('') + t(44, 69, 17, '?', RED)) + turn(5, 122, 36, r(108, 16, 30, 34, PAPER, 1) + c(123, 30, 6, INK) + p('M112 46 Q123 34 134 46Z', INK))
      + l('M48 18 L122 18', RED, 1.6) + c(48, 18, 3, RED) + c(122, 18, 3, RED) + r(110, 70, 34, 9, OAK, 4, 'transform="rotate(40 100 62)"') + c(90, 56, 21, '#DCEBEE', `stroke="${INK}" stroke-width="5"`)
      + ['M82 60 Q82 47 90 47 Q98 47 98 60', 'M86 63 Q86 52 90 52 Q94 52 94 63', 'M90 57 L90 66'].map((d) => l(d, '#8A6A4A', 1.8)).join('')],
    drawtogether: ['#C98F6B', r(26, 10, 108, 74, PAPER, 3) + r(74, 84, 6, 16, OAK) + l('M80 72 C36 46 52 18 80 36', '#E0609A', 6) + l('M80 72 C124 46 108 18 80 36', '#4F8FDB', 6) + pencil(48, 74, 215) + pencil(112, 74, 145)],

    connect4: ['#4A6C8C', r(34, 10, 92, 80, YELLOW, 7) + grid(5, 4, (a, b) => c(46 + a * 17, 21 + b * 19, 7, { '1,3': RED, '2,2': RED, '3,1': RED, '4,0': RED, '2,3': PAPER, '3,3': PAPER, '3,2': PAPER, '4,3': RED, '4,2': PAPER, '4,1': PAPER, '0,3': PAPER }[`${a},${b}`] || '#35506B'))],
    tictactoe: ['#2F4F46', turn(-5, 80, 50, r(40, 8, 80, 84, PAPER, 3) + l('M67 18 V82 M93 18 V82 M48 37 H112 M48 63 H112', INK, 2.5) + l('M50 22 L61 32 M61 22 L50 32 M75 45 L86 55 M86 45 L75 55 M99 68 L110 78 M110 68 L99 78', RED, 4.5)
      + c(105, 27, 6, 'none', 'stroke="#56789A" stroke-width="4.5"') + c(55, 73, 6, 'none', 'stroke="#56789A" stroke-width="4.5"'))],
    ludo: ['#454A6E', turn(-6, 70, 50, r(32, 10, 78, 80, PAPER, 4) + r(35, 13, 28, 29, RED, 3) + r(79, 13, 28, 29, GREEN, 3) + r(35, 58, 28, 29, BLUE, 3) + r(79, 58, 28, 29, YELLOW, 3)
      + [[49, 27], [93, 27], [49, 72], [93, 72]].map(([x, y]) => c(x, y, 8, PAPER)).join('') + p('M63 42 L79 42 L79 58 L63 58Z', INK) + star(71, 50, 6, YELLOW)) + turn(12, 130, 66, r(118, 54, 24, 24, PAPER, 5) + [[124, 60], [136, 60], [130, 66], [124, 72], [136, 72]].map(([x, y]) => c(x, y, 2.3, RED)).join(''))],
    snakes: ['#C99A45', grid(8, 5, (a, b) => r(a * 20, b * 20, 20, 20, (a + b) % 2 ? '#F3DDB0' : '#FBEFD2')) + l('M26 88 L52 22 M40 92 L66 26', OAK, 4) + l('M31 77 L45 81 M36 64 L50 68 M41 51 L55 55 M46 38 L60 42', OAK, 3)
      + l('M92 84 C140 80 76 60 108 48 C132 40 92 32 106 20', '#5E8B5A', 9) + c(107, 18, 7, '#4E7B57') + c(105, 16, 1.4, PAPER) + c(110, 16, 1.4, PAPER)],
    battleship: ['#A9C6D6', c(28, 24, 9, '#FFE9A8') + r(74, 30, 14, 18, RED) + r(92, 36, 10, 12, RED) + r(74, 30, 14, 4, INK) + r(60, 46, 54, 14, PAPER, 2) + [68, 80, 92, 104].map((x) => c(x, 53, 2.5, '#56789A')).join('') + p('M34 60 H134 L122 80 H46Z', '#5B4A44')
      + p('M0 74 Q10 68 20 74 T40 74 T60 74 T80 74 T100 74 T120 74 T140 74 T160 74 V100 H0Z', '#3B6A92') + p('M0 86 Q10 80 20 86 T40 86 T60 86 T80 86 T100 86 T120 86 T140 86 T160 86 V100 H0Z', '#2E5678')],
    dots: ['#9B4E40', r(46, 16, 22, 22, '#F287B055') + r(68, 38, 22, 22, '#E6B96188') + r(68, 16, 22, 22, '#E6B96188') + l('M46 16 H90 V60 H68 V16 M46 16 V38 H90', PAPER, 3) + l('M90 38 H112 M46 60 V82', '#FFFFFF66', 3)
      + grid(4, 4, (a, b) => c(46 + a * 22, 16 + b * 22, 3.6, PAPER))],

    wordduel: ['#3A3F5E', word(26, 10, 17, 'HEART', ['#6B6470', '#D3A03C', '#6B6470', '#6B6470', '#D3A03C']) + word(26, 31, 17, 'STONE', ['#6B6470', '#6B6470', '#6B6470', '#6B6470', '#D3A03C']) + word(26, 52, 17, 'LEMON', ['#5D8A55', '#5D8A55', '#6B6470', '#6B6470', '#6B6470']) + word(26, 73, 17, 'LEVEL', Array(5).fill('#5D8A55'))],
    scramble: ['#4E7B57', [['G', 14, 30, -14], ['N', 40, 18, 9], ['O', 66, 38, -6], ['A', 92, 16, 12], ['M', 116, 36, -10]].map(([a, x, y, d]) => turn(d, x + 14, y + 14, r(x, y + 3, 28, 28, '#B98A4C', 4) + tile(x, y, 28, a, '#FBEBC8', INK))).join('') + l('M44 86 Q80 74 116 86 M110 80 L117 86 L109 90', '#FFFFFF99', 3)],
    wordladder: ['#5B7F9E', l('M36 4 V100 M124 4 V100', '#8A5A32', 5) + [['WALK', -1], ['TALK', 0], ['TALE', 3], ['TAKE', 2]].map(([w, k], i) => word(40, 5 + i * 23.5, 18.4, w, [0, 1, 2, 3].map((n) => (n === k ? YELLOW : '#FBEBC8')), INK)).join('')],
    npat: ['#C07B52', turn(-4, 74, 52, r(32, 10, 84, 82, PAPER, 3) + r(32, 10, 84, 10, RED, 3) + c(56, 44, 16, YELLOW) + t(56, 53, 25, 'M') + [34, 44, 54].map((y) => r(80, y, 28, 2.5, '#D2BC9C')).join('') + [68, 77].map((y) => r(42, y, 64, 2.5, '#D2BC9C')).join('')) + pencil(122, 84, 32)],
    bollywood: ['#7C3329', p('M20 0 L48 0 L92 100 L4 100Z', '#FFE9A833') + p('M140 0 L112 0 L68 100 L156 100Z', '#FFE9A833') + r(44, 42, 72, 44, INK, 3) + turn(-12, 44, 40, r(44, 26, 72, 13, PAPER, 2) + [50, 68, 86, 104].map((x) => p(`M${x} 26 h9 l-6 13 h-9Z`, INK)).join('')) + star(80, 64, 13, YELLOW)],
    doodle: ['#D9A74A', turn(4, 78, 50, r(28, 8, 96, 80, PAPER, 3) + l('M54 60 C46 34 60 30 64 40 C70 36 82 36 88 40 C92 30 106 34 98 60 C94 76 58 76 54 60Z', INK, 3) + c(68, 54, 2.6, INK) + c(84, 54, 2.6, INK) + l('M72 62 Q76 66 80 62 M58 60 L44 57 M58 64 L45 67 M94 60 L108 57 M94 64 L107 67', INK, 2.2)) + pencil(130, 86, 35)],
    emoji: ['#6E5A8C', p('M22 14 H138 Q146 14 146 22 V66 Q146 74 138 74 H70 L52 90 L54 74 H22 Q14 74 14 66 V22 Q14 14 22 14Z', PAPER) + [44, 80, 116].map((x) => c(x, 44, 15, YELLOW)).join('') + [44, 116].map((x) => c(x - 5, 41, 2, INK) + c(x + 5, 41, 2, INK)).join('')
      + l('M37 48 Q44 56 51 48', INK, 2.4) + heart(75, 40, 4, RED) + heart(86, 40, 4, RED) + l('M73 50 Q80 56 87 50', INK, 2.4) + c(116, 51, 4, INK)],

    colorclash: ['#4B69A8', [[-24, RED, '7'], [-8, YELLOW, '2'], [8, '#5E8B5A', '9'], [24, '#4F78A8', '4']].map(([d, f, n]) => turn(d, 80, 124, r(62, 18, 36, 56, PAPER, 5) + r(65, 21, 30, 50, f, 3) + c(80, 46, 11, '#FFFFFF44') + t(80, 54, 22, n, PAPER, 'League Gothic, Impact, sans-serif'))).join('')],
    memory: ['#2F4F46', grid(4, 2, (a, b, i) => { const x = 20 + a * 31; const y = 12 + b * 40; return i === 1 || i === 6 ? r(x, y, 27, 35, PAPER, 4) + heart(x + 13.5, y + 16, 8, RED) : r(x, y, 27, 35, '#B24E38', 4) + r(x + 3, y + 3, 21, 29, 'none', 2, 'stroke="#E9A08C" stroke-width="1.5"') + star(x + 13.5, y + 17.5, 5, '#E9A08C'); })],
    rps: ['#7D9A6B', [['✊', 36, 40], ['✋', 80, 62], ['✌️', 124, 40]].map(([e, x, y]) => c(x, y, 22, PAPER) + t(x, y + 9, 25, e)).join('')],
    quickdraw: ['#D98A4E', c(80, 62, 34, '#F6CF7A') + r(0, 78, 160, 22, '#9B4E40') + l('M24 78 V48 M24 66 H14 V56 M24 60 H34 V50', '#4E7B57', 7) + p('M80 12 L90 27 L108 18 L105 36 L126 38 L111 50 L126 62 L105 63 L107 81 L90 72 L80 87 L70 72 L53 81 L55 63 L34 62 L49 50 L34 38 L55 36 L52 18 L70 27Z', PAPER) + t(80, 60, 28, 'DRAW!', '#B24E38', 'League Gothic, Impact, sans-serif')],
  };
  window.ART = Object.fromEntries(Object.entries(PICTURES).map(([id, [bg, s]]) => [id, `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${r(0, 0, 160, 100, bg)}${s}</svg>`]));

  // What stands on the shelf at the top of the lobby: a pile of game boxes, a die and the two of you.
  const crate = (x, y, w, h, fill, s) => r(x, y, w, h, fill, 2) + r(x, y + h - 7, w, 1.6, '#00000040') + t(x + w / 2, y + h * 0.66, h * 0.62, s, INK, 'League Gothic, Impact, sans-serif', 'letter-spacing=".6"');
  const pawn = (x, fill) => c(x, 62, 11, fill) + p(`M${x - 7} 74 H${x + 7} L${x + 11} 104 H${x - 11}Z`, fill) + r(x - 15, 102, 30, 8, fill, 3) + c(x - 4, 61, 1.5, INK) + c(x + 4, 61, 1.5, INK) + l(`M${x - 3} 66 Q${x} 69 ${x + 3} 66`, INK, 1.4);
  document.getElementById('shelfArt').innerHTML = `<svg viewBox="0 0 250 110" aria-hidden="true">${crate(0, 78, 130, 32, BLUE, 'CONNECT FOUR')}${crate(12, 49, 106, 29, RED, 'DETECTIVE DUO')}${crate(26, 24, 78, 25, YELLOW, 'LUDO NIGHT')}
    ${turn(-8, 48, 14, r(39, 5, 18, 18, PAPER, 4) + [[44, 10], [48, 14], [52, 18]].map(([x, y]) => c(x, y, 1.8, INK)).join(''))}${pawn(162, PINK)}${pawn(196, SKY)}${heart(179, 40, 7, RED)}
    ${turn(9, 232, 100, r(222, 91, 18, 18, RED, 4) + [[227, 96], [235, 104], [227, 104], [235, 96]].map(([x, y]) => c(x, y, 1.8, PAPER)).join(''))}</svg>`;
})();
