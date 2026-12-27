// UI icon set: one inline SVG sprite, drawn on a 32x32 grid in a weird-west woodcut style.
// Icons are <symbol>s injected once into the page; every use is <svg><use href="#i-name"/></svg>, so they are
// crisp at any size, cost one DOM node each and never touch the WebGL canvas (no draw calls, no textures).
// Colours come from CSS: the body is currentColor, accents use --ia, engraved lines use --ik.
// Classes inside symbols: a = accent fill, k = ink fill, o = body with ink outline,
// s = body-colour stroke, as = accent stroke, ks = ink stroke.

const f1 = (n) => +n.toFixed(2);
// n-pointed star polygon points
function star(cx, cy, n, ro, ri, rot = -90) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (rot + i * 180 / n) * Math.PI / 180, r = i % 2 ? ri : ro;
    p.push(f1(cx + Math.cos(a) * r) + ',' + f1(cy + Math.sin(a) * r));
  }
  return p.join(' ');
}
// gear outline with n square teeth
function gear(cx, cy, n, ro, ri) {
  const p = [], step = 360 / n;
  for (let i = 0; i < n; i++) {
    const a0 = i * step, pts = [[a0 - step * 0.22, ri], [a0 - step * 0.14, ro], [a0 + step * 0.14, ro], [a0 + step * 0.22, ri]];
    for (const [a, r] of pts) { const t = a * Math.PI / 180; p.push(f1(cx + Math.cos(t) * r) + ',' + f1(cy + Math.sin(t) * r)); }
  }
  return p.join(' ');
}
// saw blade: triangular teeth
function saw(cx, cy, n, ro, ri) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = i * 360 / n * Math.PI / 180, b = (i + 0.7) * 360 / n * Math.PI / 180;
    p.push(f1(cx + Math.cos(a) * ri) + ',' + f1(cy + Math.sin(a) * ri), f1(cx + Math.cos(b) * ro) + ',' + f1(cy + Math.sin(b) * ro));
  }
  return p.join(' ');
}
// laurel leaves along an arc (one side), mirrored by caller
function laurel(side) {
  let s = '';
  for (let i = 0; i < 5; i++) {
    const a = (115 + i * 26) * Math.PI / 180, x = 16 + Math.cos(a) * 11.5 * side, y = 17 - Math.sin(a) * 11.5 * -1;
    const deg = (side > 0 ? 25 + i * 26 : -25 - i * 26);
    s += `<ellipse class="a" cx="${f1(x)}" cy="${f1(y)}" rx="2" ry="3.9" transform="rotate(${f1(deg)} ${f1(x)} ${f1(y)})"/>`;
  }
  return s;
}
// rifling grooves seen down a bore
function rifling() {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const a = i * 60, P = (r, deg) => { const t = deg * Math.PI / 180; return f1(16 + Math.cos(t) * r) + ' ' + f1(16 + Math.sin(t) * r); };
    d += `M${P(3.6, a)}Q${P(6.8, a + 28)} ${P(9.2, a + 58)}`;
  }
  return d;
}

const rifle = '<g transform="translate(3.4 28.6) rotate(-45) scale(.84)"><rect x="8" y=".7" width="30.5" height="2" rx=".5"/><path class="o" d="M0 1.2h1.6c3.4.2 6.4.8 8.4 1.2H28v2H12c-1.6.2-2.6.8-4 2.2L2 9.2H0z"/><path class="ks" style="stroke-width:1" d="M10.6 4.6c1 1.8 2.4 1.8 3 0"/><rect class="a" x="18" y=".2" width="1.6" height="4.4" rx=".4"/><rect class="a" x="25.6" y=".2" width="1.6" height="4.4" rx=".4"/><path class="as" style="stroke-width:1.2" d="M38.5 1.7H45"/></g>';
const skull = '<path d="M16 3C9.4 3 5 7.8 5 13.6c0 3.6 1.7 6 4 7.3V25h14v-4.1c2.3-1.3 4-3.7 4-7.3C27 7.8 22.6 3 16 3z"/><ellipse class="k" cx="11.6" cy="14" rx="3" ry="3.3"/><ellipse class="k" cx="20.4" cy="14" rx="3" ry="3.3"/><path class="k" d="M16 17.3l-1.8 3.4h3.6z"/><rect x="10" y="23.5" width="12" height="5.5" rx="1.6"/><path class="ks" style="stroke-width:1.2" d="M13 24v5M16 24v5M19 24v5"/>';
const cosmo = '<circle class="s" style="stroke-width:2.4" cx="16" cy="16" r="8.5"/><path class="s" style="stroke-width:2.2" d="M16 5v22M5 16h22"/><circle class="a" cx="16" cy="4.6" r="2.7"/><circle class="a" cx="27.4" cy="16" r="2.7"/><circle class="a" cx="16" cy="27.4" r="2.7"/><circle class="a" cx="4.6" cy="16" r="2.7"/><circle cx="16" cy="16" r="2.4"/>';
const sabre = (m) => `<g${m ? ' transform="matrix(-1 0 0 1 32 0)"' : ''}><path class="s" style="stroke-width:2.8" d="M7.5 24.5C12 17 18 10.5 28 4"/><path class="as" style="stroke-width:2.4" d="M4 21l7 7"/><path class="s" style="stroke-width:3" d="M7.2 24.8l-3.4 3.4"/><circle class="a" cx="3.4" cy="28.6" r="1.7"/></g>`;

export const ICONS = {
  // ---- resources and HUD readouts ----
  food: '<ellipse cx="16" cy="13" rx="5.6" ry="10"/><path class="ks" style="stroke-width:1.2" d="M12 8.5h8M11 12.5h10M11 16.5h10M12.3 20.5h7.4M16 4v18"/><path class="a" d="M16 30.5C9.5 28.5 6 22 7 13.5c3.2 4 6.2 8.5 9 17z"/><path class="a" d="M16 30.5c6.5-2 10-8.5 9-17-3.2 4-6.2 8.5-9 17z"/>',
  wood: '<circle class="o" cx="10" cy="22" r="6.6"/><circle class="o" cx="22" cy="22" r="6.6"/><circle class="o" cx="16" cy="10.6" r="6.6"/><g class="ks" style="stroke-width:1.1"><circle cx="10" cy="22" r="3.6"/><circle cx="22" cy="22" r="3.6"/><circle cx="16" cy="10.6" r="3.6"/></g><circle class="a" cx="10" cy="22" r="1.4"/><circle class="a" cx="22" cy="22" r="1.4"/><circle class="a" cx="16" cy="10.6" r="1.4"/>',
  silver: `<circle cx="16" cy="16" r="12.6"/><circle class="ks" style="stroke-width:1.3" cx="16" cy="16" r="9.6"/><polygon class="a" points="${star(16, 16.6, 5, 7, 2.9)}"/>`,
  glass: '<path class="o" d="M8.5 12l3.4 4.2-1 11.3H6.3L5 17z"/><path class="o" d="M24 12.5l3.6 5-1 10h-5l-1.2-9.8z"/><path class="o" d="M16 2l5.2 7.3-1.2 18.2h-8L10.8 9.3z"/><path class="a" d="M16 2l5.2 7.3-5.2 3.1z"/><path class="a" d="M8.5 12l3.4 4.2-3.6 1.6z"/><path class="a" d="M24 12.5l3.6 5-3.8.8z"/><path class="k" d="M4 27.5h24v2.5H4z"/>',
  influence: '<rect x="7" y="6" width="17" height="19" /><rect class="o" x="5" y="3.5" width="20" height="5" rx="2.5"/><rect class="o" x="8" y="23" width="20" height="5" rx="2.5"/><path class="ks" style="stroke-width:1.3" d="M10.5 12h10M10.5 15.5h10M10.5 19h6"/><circle class="a" cx="23" cy="21" r="4.2"/><path class="a" d="M21 24l-1.5 5 3-1.5 1.5 2 .5-5z"/>',
  dread: skull,
  pop: '<g class="a"><circle cx="21.5" cy="11.5" r="3.6"/><rect x="18" y="4.5" width="7" height="4" rx="1.4"/><ellipse cx="21.5" cy="8.6" rx="6" ry="1.4"/><path d="M14 27c0-5.6 3.3-9 7.5-9s7.5 3.4 7.5 9z"/></g><g class="o"><circle cx="11" cy="14" r="4"/><path d="M3 29c0-6 3.5-9.6 8-9.6s8 3.6 8 9.6z"/></g><rect x="7.4" y="5.6" width="7.2" height="4.6" rx="1.5"/><ellipse class="o" cx="11" cy="10.4" rx="6.6" ry="1.6"/>',
  clock: '<rect x="13.8" y="1.5" width="4.4" height="4" rx="1.2"/><circle cx="16" cy="18" r="12.2"/><circle class="k" cx="16" cy="18" r="9.6"/><path class="s" style="stroke-width:2" d="M16 18v-6.4M16 18l4.6 2.8"/><path class="as" style="stroke-width:1.4" d="M16 9.6v1.6M16 24.8v1.6M7.6 18h1.6M22.8 18h1.6"/><circle cx="16" cy="18" r="1.4"/>',
  era: `<polygon class="a" points="${star(16, 16, 12, 15, 10.4, -90)}"/><circle cx="16" cy="16" r="9.6"/><circle class="k" cx="16" cy="16" r="7.6"/>`,
  timer: '<path class="k" d="M9 5h14v2c0 5-5 7-5 9s5 4 5 9v2H9v-2c0-5 5-7 5-9s-5-4-5-9z"/><path class="a" d="M11.4 9h9.2c-1 2.6-4.6 4.4-4.6 6.6 0-2.2-3.6-4-4.6-6.6zM16 20.5c2 1.6 4.7 3 5 5.5H11c.3-2.5 3-3.9 5-5.5z"/><rect x="6" y="2" width="20" height="3.4" rx="1"/><rect x="6" y="26.6" width="20" height="3.4" rx="1"/>',
  men: rifle + `<g transform="matrix(-1 0 0 1 32 0)">${rifle}</g>`,
  banner: '<path class="s" style="stroke-width:2.4" d="M7.5 30V2.5"/><path class="a" d="M9 3.5h19l-4.5 6.3 4.5 6.2H9z"/><circle cx="7.5" cy="2.6" r="1.9"/>',
  star: `<polygon points="${star(16, 17, 5, 13.5, 5.6)}"/>`,

  // ---- top bar and menus ----
  diplo: '<path class="a" d="M.8 11.5l6.4-2.3 4.3 9.6-6.4 3z"/><path class="a" d="M31.2 11.5l-6.4-2.3-4.3 9.6 6.4 3z"/><path class="o" d="M7.2 10.6c3-1.2 5.6-1.8 8.4-.8l5.4 3c2.2 1.2 4.4 2.4 4.4 4.4s-2 3-4 2l-.8.9c.2 2-1.8 3.2-3.8 2.2-.8 1.8-2.8 2-4 .8-1.2 1-3 .8-4-.9L5.5 19z"/><path class="ks" style="stroke-width:1.2" d="M15.8 19.6l2.9 2.9M13.2 21.4l2.2 2.2M18.6 17.6l2.6 2.6M11.5 12.6c2 .6 3.8.6 5.6-.6"/>',
  victory: laurel(1) + laurel(-1) + `<polygon points="${star(16, 15.5, 5, 8, 3.3)}"/><path class="as" style="stroke-width:1.6" d="M12 28.5c1.6-1.3 2.8-2 4-2s2.4.7 4 2"/>`,
  help: '<circle cx="16" cy="16" r="12.6"/><path class="ks" style="stroke-width:3.1" d="M11.8 12.4a4.3 4.3 0 1 1 6.4 3.7c-1.4.8-2.2 1.7-2.2 3.3v.8"/><circle class="k" cx="16" cy="24.2" r="1.9"/>',
  menu: `<polygon points="${gear(16, 16, 8, 14, 10.6)}"/><circle class="k" cx="16" cy="16" r="4.6"/><circle class="as" style="stroke-width:1.4" cx="16" cy="16" r="7.6"/>`,
  close: '<path class="s" style="stroke-width:3.6" d="M8 8l16 16M24 8L8 24"/>',
  play: '<path d="M9 4.5l18.5 11.5L9 27.5z"/><path class="as" style="stroke-width:1.4" d="M12 10.5l9 5.5-9 5.5z"/>',
  next: '<path d="M3.5 12.8h15V6.6L29 16l-10.5 9.4v-6.2h-15z"/>',
  skip: '<path d="M3 6l12 10L3 26z"/><path class="a" d="M15.5 6l12 10-12 10z"/><rect x="27.4" y="6" width="2.6" height="20"/>',
  save: '<path d="M7 21.5h13l1.3 2.8v4c0 1-.8 1.7-1.7 1.7H8.4c-1 0-1.7-.8-1.7-1.7v-4z"/><rect x="10" y="18.4" width="7" height="3.4" rx=".8"/><path class="a" d="M28.5 2C20.5 3.5 15.4 9 14 19.8l1.2.9c1.6-3.2 3.6-5.3 7.4-6.4-2 .2-3.6 0-4.7-.8 3-1 5.6-2.9 7.4-6-1.8.9-3.6 1-4.9.4 3.1-1.4 5.4-3.2 8.1-5.9z"/><path class="ks" style="stroke-width:1.1" d="M14.6 20.4C17 13 21 7.3 27 3.4"/>',
  restart: '<path class="s" style="stroke-width:3.2" d="M24.6 19.5A9.2 9.2 0 1 1 21.7 9"/><path d="M27.4 4.2l-.9 10.1-8.9-4.6z"/>',
  exit: '<path class="o" d="M5 3h15v26H5z"/><path class="k" d="M8 6h9v20H8z"/><circle class="a" cx="15" cy="16.5" r="1.3"/><path class="as" style="stroke-width:2.6" d="M18 16h10"/><path class="a" d="M24.5 10.6l6 5.4-6 5.4z"/>',
  eye: '<path d="M1.8 16C6 9 11 5.8 16 5.8S26 9 30.2 16C26 23 21 26.2 16 26.2S6 23 1.8 16z"/><circle class="a" cx="16" cy="16" r="6"/><circle class="k" cx="16" cy="16" r="2.8"/>',
  sound: '<path d="M3.5 11.5h6.2L17 5.5v21l-7.3-6H3.5z"/><path class="as" style="stroke-width:2.2" d="M21 11c2.1 3 2.1 7 0 10M24.7 7.6c4 5 4 11.8 0 16.8"/>',
  music: '<path class="s" style="stroke-width:2.4" d="M12 24V8l14.2-3.2v16"/><path d="M12 7l14.2-3.2v4.4L12 11.4z"/><ellipse cx="8.8" cy="24.4" rx="3.9" ry="3" transform="rotate(-20 8.8 24.4)"/><ellipse cx="23" cy="21.2" rx="3.9" ry="3" transform="rotate(-20 23 21.2)"/>',
  gauge: '<path d="M2.5 23.5a13.5 13.5 0 0 1 27 0z"/><path class="ks" style="stroke-width:1.5" d="M6 21l2 .6M8.4 13.8l1.6 1.4M16 10.5v2M23.6 13.8L22 15.2M26 21l-2 .6"/><path class="as" style="stroke-width:2.4" d="M16 23l6-9"/><circle class="k" cx="16" cy="23" r="2.4"/><rect x="2.5" y="24.8" width="27" height="3" rx="1"/>',
  camera: '<path d="M10 9.5l2.2-4h7.6l2.2 4z"/><rect x="2.5" y="9" width="27" height="17.5" rx="3"/><circle class="k" cx="16" cy="17.8" r="6.4"/><circle class="a" cx="16" cy="17.8" r="3.6"/><rect class="a" x="5" y="11.5" width="3.6" height="2.2" rx=".6"/>',
  wheel: '<circle class="s" style="stroke-width:3.2" cx="16" cy="16" r="12"/><path class="s" style="stroke-width:2" d="M16 4v24M4 16h24M7.5 7.5l17 17M24.5 7.5l-17 17"/><circle class="a" cx="16" cy="16" r="4"/><circle class="k" cx="16" cy="16" r="1.5"/>',
  bell: '<path d="M16 2.8c-1.1 0-2 .9-2 2-4.2 1-7 4.9-7 9.6v6.3l-3 3v2.1h24v-2.1l-3-3v-6.3c0-4.7-2.8-8.6-7-9.6 0-1.1-.9-2-2-2z"/><circle class="a" cx="16" cy="28.2" r="2.6"/><path class="ks" style="stroke-width:1.2" d="M11 13.5c.3-2 1.4-3.6 3-4.4"/>',
  sun: `<polygon class="a" points="${star(16, 16, 8, 15, 7, -90)}"/><polygon class="a" points="${star(16, 16, 8, 11, 6, -67.5)}"/><circle cx="16" cy="16" r="6.4"/>`,

  // ---- units (by role) ----
  worker: '<path class="as" style="stroke-width:2.6" d="M26.5 27.5L11.5 12.5"/><path class="s" style="stroke-width:2.2" d="M24.6 29.4l3.8-3.8"/><polygon points="14.5,10.5 11.7,7.7 5.4,6.4 6.7,12.7 9.5,15.5"/><path class="as" style="stroke-width:2.6" d="M5.5 26.5L21 11"/><path d="M12.6 5.4C19.5 4.5 25 7.8 28.6 15.6l-2.2 1.1C23 10.8 18.6 8.6 12.9 8.4z"/>',
  line: rifle + `<g transform="matrix(-1 0 0 1 32 0)">${rifle}</g>`,
  sharp: '<circle class="s" style="stroke-width:2.4" cx="16" cy="16" r="9.6"/><path class="s" style="stroke-width:2.4" d="M16 2.5v8M16 21.5v8M2.5 16h8M21.5 16h8"/><circle class="a" cx="16" cy="16" r="2.6"/>',
  cav: '<path class="o" d="M21 3.6c-2.4.2-4.6 1.6-6.6 3.4L7.6 12.6c-2.2 1.4-4 3.3-4 5.3 0 2.1 2 3.1 4.2 2.1l4.6-1.9c1.2-.4 2.2.6 1.9 1.8L11.6 29h15.6c1-4.4 1-9.2-.8-13.4-1.2-3-1.4-6.2.6-8.6z"/><path class="o" d="M19.6 5.2l2-4.2 2.6 5z"/><path class="a" d="M22.8 5.4c3.4 3 4.8 7.4 4.2 12.8L29 29h2.2c.1-5.4-.8-9.8-2.4-13-1.4-4.6-2.6-8-6-10.6z"/><circle class="k" cx="15.2" cy="10.8" r="1.3"/><circle class="k" cx="5.8" cy="17.8" r=".9"/><path class="ks" style="stroke-width:1.1" d="M10.6 15.4c1.4.4 2.6.2 3.6-.6"/>',
  art: '<polygon points="6.8,14.2 27.2,6.7 28.8,10.3 9.2,19.8"/><rect class="a" x="26.2" y="6" width="2.6" height="5.6" rx=".8" transform="rotate(-23 27.5 8.8)"/><path class="as" style="stroke-width:2.6" d="M10 22L2.5 29"/><circle class="o" cx="12.5" cy="22" r="7"/><path class="ks" style="stroke-width:1.3" d="M12.5 15.5v13M6 22h13M7.9 17.4l9.2 9.2M17.1 17.4l-9.2 9.2"/><circle class="a" cx="12.5" cy="22" r="2"/>',
  healer: '<path d="M5.5 20.4c0-3.6 4.6-6.2 10.4-6.2 3 0 5.2.5 7.2 1.5l5.2-1.6-3.1 4.2c-1 4-4.6 6.1-9.3 6.1h-1.1c-5.2 0-9.3-1.6-9.3-4z"/><path class="s" style="stroke-width:2" d="M6.6 18.3c-4.2 0-4.2 6.2 0 6.2"/><rect x="10.5" y="25.6" width="10.5" height="3.2" rx="1"/><circle cx="15" cy="13" r="1.9"/><path class="a" d="M27.6 2.8c3.4 3.2 2.6 7.6-.8 8.8-2.4-1-3.4-4.6.8-8.8z"/><path class="ks" style="stroke-width:1.1" d="M9 20.5c2.6.9 6.4 1 9.5.2"/>',
  root: cosmo,
  elder: '<path class="s" style="stroke-width:2.8" d="M11.5 30V8.5c0-4.4 6.6-5.4 8.6-1.2"/><path class="s" style="stroke-width:1.4" d="M20.2 7.4v3.6"/><path d="M16.8 11h6.8l-1.1 2.2h-4.6z"/><rect class="a" x="17.4" y="13" width="5.6" height="7.4" rx="1.2"/><path class="ks" style="stroke-width:1.1" d="M20.2 13v7.4"/><rect x="16.8" y="20.2" width="6.8" height="2.2" rx=".6"/><path class="as" style="stroke-width:1.2" d="M25.6 14.5l2.4-1M25.8 17.2h2.6M25.6 19.8l2.4 1"/>',
  elite: '<path class="s" style="stroke-width:2" d="M13 17.5L6.5 29M15 17.5V29M17 17.5L23.5 29"/><rect x="10" y="8.6" width="17" height="7.6" rx="2"/><path class="ks" style="stroke-width:1.1" d="M12 11.1h14.5M12 13.7h14.5"/><rect class="a" x="25.6" y="7.6" width="3.6" height="9.6" rx="1"/><rect x="4.5" y="7.8" width="8.4" height="9.4" rx="1.6"/><circle class="a" cx="8.7" cy="12.5" r="2"/><path class="as" style="stroke-width:1.8" d="M8.7 12.5L5.6 6.4H3"/>',
  titan: '<circle class="a" cx="22.4" cy="3" r="2" style="opacity:.8"/><circle class="a" cx="26" cy="2" r="1.4" style="opacity:.6"/><rect x="17.6" y="2.5" width="3.4" height="5.4"/><path class="o" d="M7.5 11c0-2.6 2-4.6 4.6-4.6h7.8c2.6 0 4.6 2 4.6 4.6v4.2c0 1.4-1 2.4-2.4 2.4H9.9c-1.4 0-2.4-1-2.4-2.4z"/><circle class="k" cx="13.6" cy="11.8" r="3"/><circle class="a" cx="13.6" cy="11.8" r="1.6"/><g class="k"><circle cx="20" cy="9.4" r=".8"/><circle cx="20" cy="14" r=".8"/></g><rect x="24" y="10" width="6.5" height="3.4" rx=".8"/><path class="s" style="stroke-width:3.2" d="M11 17.5l-3 6 3 5M21 17.5l3 6-3 5"/><rect x="7.4" y="27.5" width="7" height="2.6" rx=".8"/><rect x="17.6" y="27.5" width="7" height="2.6" rx=".8"/>',
  ghoul: '<path class="a" d="M1.5 30c3.6-4.4 25.4-4.4 29 0z"/><path class="o" d="M12.6 28.2l.8-8.6-4.1-5.1c-1-1.2.2-3.1 2-2l3 2.9V6.2c0-1.6 2.6-1.6 2.6 0V13l.6-8.3c.1-1.6 2.7-1.6 2.6.1l-.4 8.6 1.4-6.4c.4-1.5 2.8-1 2.5.5l-1.2 7.3 1.4-3.5c.6-1.4 2.7-.7 2.3.8L24.8 19c-.6 2.2-1.8 3.4-3 4.4v4.8z"/>',
  wailer: '<path class="o" d="M16 3.5c-4.6 0-7.4 4-7.4 9.4 0 6 2.4 11 4.2 14.6.8 1.6 1.8 2 3.2 2s2.4-.4 3.2-2c1.8-3.6 4.2-8.6 4.2-14.6 0-5.4-2.8-9.4-7.4-9.4z"/><ellipse class="k" cx="12.8" cy="12.6" rx="1.8" ry="2.8" transform="rotate(-12 12.8 12.6)"/><ellipse class="k" cx="19.2" cy="12.6" rx="1.8" ry="2.8" transform="rotate(12 19.2 12.6)"/><ellipse class="k" cx="16" cy="21.4" rx="2.4" ry="4.4"/><path class="as" style="stroke-width:1.8" d="M5.6 10c-2 3.2-2 7.8 0 11M2.4 7.6c-3 4.8-3 11 0 15.8M26.4 10c2 3.2 2 7.8 0 11M29.6 7.6c3 4.8 3 11 0 15.8"/>',
  hound: '<path class="a" d="M20.8 7.4l3.8-5.4-.2 7.8z"/><path class="o" d="M2.6 14.8l9-4.2c1.4-2 2.6-3.2 4-4L18.6 1.2l2.8 6.4c4.2 1.8 7 6 7.4 11.4l.8 10.5h-13l-.8-5.9c-2.2-.6-3.8-1.4-5.2-2.6l-5-1c-.8-.2-.8-1 0-1.4l4-1-6-.4c-1.4-.2-1.8-1.6-1-2.4z"/><path class="a" d="M13 12.6l3.6-1.6-.4 2.4z"/><circle class="k" cx="3.4" cy="15.4" r="1"/><path class="ks" style="stroke-width:1.1" d="M20.6 17c1.4 2.4 1.6 5 1 7.6M24.4 15.6c1.2 2.6 1.4 5.6.8 8.6"/>',
  colossus: skull + '<path class="a" d="M7.6 9.4C3.4 8.6 1 4.8 1.8 1c1.8 3 4 4.2 7.4 4.4z"/><path class="a" d="M24.4 9.4c4.2-.8 6.6-4.6 5.8-8.4-1.8 3-4 4.2-7.4 4.4z"/>',
  haint: '<path class="o" d="M14.4 3c6 0 10 4 10 10v6c2 2 4.6 3 6.8 3-2 3-6 4-9 3-2 3-6 4-10 2-2 2-5 2-7.2 1 2-2 3.4-4 3.4-7V13c0-6 0-10 6-10z"/><circle class="k" cx="12.2" cy="12" r="2.1"/><circle class="k" cx="18.6" cy="12" r="2.1"/><ellipse class="k" cx="15.4" cy="18.6" rx="1.6" ry="2.2"/>',

  // ---- buildings (by role and type, not by mesh) ----
  townhall: '<path class="s" style="stroke-width:1.6" d="M16 5V1"/><path class="a" d="M16.6 1h6l-1.6 1.8 1.6 1.8h-6z"/><path class="o" d="M3 12.6L16 5l13 7.6z"/><rect x="4.5" y="13" width="23" height="3"/><rect x="6.2" y="16" width="3" height="9.4"/><rect x="11.4" y="16" width="3" height="9.4"/><rect x="17.6" y="16" width="3" height="9.4"/><rect x="22.8" y="16" width="3" height="9.4"/><rect class="o" x="2.5" y="25.4" width="27" height="3.6" rx=".6"/><circle class="k" cx="16" cy="10.4" r="1.6"/>',
  outpost: '<path class="a" d="M2.5 29.5c2.6-3.6 9.6-4.8 13.6-3 3-1 9.8-.6 13.4 3z"/><path class="s" style="stroke-width:2.4" d="M10 28V3.5"/><path d="M11 4l17 5.2L11 14.4z"/><circle class="a" cx="10" cy="3.2" r="1.8"/>',
  lens: '<path class="ks" style="stroke-width:1.6;stroke-dasharray:2.6 2.2" d="M3 14.4L16 3.6l13 10.8"/><rect class="o" x="5.6" y="15.4" width="20.8" height="13.6"/><path class="a" d="M5.6 20.6h20.8v3H5.6z"/><rect class="k" x="9" y="24.6" width="3" height="4.4"/><rect class="k" x="20" y="16.8" width="3" height="3"/>',
  house: '<rect x="20.6" y="4.6" width="3.4" height="7"/><path class="a" d="M1.8 15.6L16 4l14.2 11.6z"/><rect class="o" x="5.6" y="15.4" width="20.8" height="13.6"/><path class="ks" style="stroke-width:1.2" d="M5.6 19.5h20.8M5.6 23.6h20.8"/><rect class="k" x="13.5" y="19.5" width="5" height="9.5"/><rect class="k" x="8" y="17.2" width="3.4" height="3"/>',
  farm: '<path class="o" d="M4 14.4l4-7.4 8-4 8 4 4 7.4V29H4z"/><path class="as" style="stroke-width:1.8" d="M4 14.4l4-7.4 8-4 8 4 4 7.4"/><rect class="k" x="10.5" y="17" width="11" height="12"/><path class="s" style="stroke-width:1.6" d="M10.5 17l11 12M21.5 17l-11 12"/><rect class="k" x="14" y="8.4" width="4" height="4"/>',
  mill: '<path class="o" d="M12 29.5l2.2-17h3.6l2.2 17z"/><path d="M12.4 13L16 8.6l3.6 4.4z"/><g transform="rotate(45 16 11)"><rect class="a" x="14.4" y="-1" width="3.2" height="10.5"/><rect class="a" x="14.4" y="12.5" width="3.2" height="10.5"/><rect class="a" x="4" y="9.4" width="10.5" height="3.2"/><rect class="a" x="17.5" y="9.4" width="10.5" height="3.2"/></g><g transform="rotate(45 16 11)" class="ks" style="stroke-width:.9"><path d="M14.4 3h3.2M14.4 6h3.2M14.4 16h3.2M14.4 19h3.2M7 9.4v3.2M10 9.4v3.2M22 9.4v3.2M25 9.4v3.2"/></g><circle cx="16" cy="11" r="2.2"/><rect class="k" x="14.6" y="24" width="2.8" height="5.5"/>',
  lumber: '<path d="M6 21c0-2 4.5-3.6 10-3.6S26 19 26 21v6.4c0 2-4.5 3.6-10 3.6S6 29.4 6 27.4z"/><ellipse class="a" cx="16" cy="21" rx="10" ry="3.6"/><ellipse class="ks" style="stroke-width:1.1" cx="16" cy="21" rx="5.4" ry="1.8"/><path class="as" style="stroke-width:2.8" d="M16.8 15.8L25.6 3"/><path class="o" d="M10.4 12.6l7.6 1.4.6 6.4-9.2.4c-.9-3-.9-5.2 1-8.2z"/>',
  mine: '<path class="s" style="stroke-width:1.6" d="M1.5 29.6h29"/><circle class="a" cx="10" cy="12.2" r="3.2"/><circle class="a" cx="16.2" cy="10.6" r="3.8"/><circle class="a" cx="22.2" cy="12.4" r="3"/><path class="o" d="M3.5 13.2h25l-3.2 11H6.7z"/><path class="ks" style="stroke-width:1.2" d="M6 17.2h20"/><circle class="o" cx="10" cy="26" r="3"/><circle class="o" cx="22" cy="26" r="3"/>',
  barracks: '<path class="s" style="stroke-width:1.6" d="M16 9V2"/><path class="a" d="M16.6 2l6.4 2.2-6.4 2.2z"/><path class="o" d="M2.6 28.6L14 8h4l11.4 20.6z"/><path class="k" d="M16 13.6l-5.2 15h10.4z"/><path class="ks" style="stroke-width:1.1" d="M16 13.6v15"/>',
  stables: '<path class="s" style="stroke-width:5.2" d="M9 6.5v8.6a7 7 0 0 0 14 0V6.5"/><rect class="a" x="5.8" y="3.4" width="6.4" height="3.6" rx="1"/><rect class="a" x="19.8" y="3.4" width="6.4" height="3.6" rx="1"/><g class="k"><circle cx="9" cy="11" r=".95"/><circle cx="9.6" cy="17" r=".95"/><circle cx="13" cy="21.4" r=".95"/><circle cx="19" cy="21.4" r=".95"/><circle cx="22.4" cy="17" r=".95"/><circle cx="23" cy="11" r=".95"/></g>',
  foundry: '<path class="a" d="M14.2 10.6c-3.2-3 .2-6.4 2.2-8.6.2 3.2 3.2 3.2 3.2 6.4.8-.8 1-2 .9-3.1 2 2 2.2 4.2 1 5.3z"/><circle class="a" cx="10" cy="5.5" r="1"/><circle class="a" cx="24.5" cy="4" r=".9"/><path class="o" d="M3.5 12.4h19c0 2.8 2.8 4 6 4v2.2H20c-1.1 0-2 .9-2 2v2.6l3.4 3.2v2.4H8.8v-2.4l3.4-3.2v-2.6c0-1.1-.9-2-2-2H7.8c-2.4 0-4.3-2-4.3-4.4z"/>',
  chapel: '<path class="as" style="stroke-width:1.6" d="M16 .5v5M13.8 2.6h4.4"/><path d="M13 9.6l3-5 3 5z"/><rect class="o" x="13.3" y="9" width="5.4" height="6"/><path class="a" d="M6.5 15.4L16 12l9.5 3.4z"/><rect class="o" x="8" y="15.2" width="16" height="13.8"/><path class="k" d="M14 29v-5a2 2 0 0 1 4 0v5z"/><circle class="k" cx="16" cy="19.2" r="1.8"/><circle class="a" cx="16" cy="11.6" r="1"/>',
  opera: '<path class="a" d="M4 11L16 4l12 7z"/><rect class="o" x="5" y="11" width="22" height="3"/><path class="s" style="stroke-width:2" d="M8 14v11M13 14v11M19 14v11M24 14v11"/><rect class="o" x="4" y="25" width="24" height="4"/><path class="ks" style="stroke-width:1.3" d="M14 6.4c-.2 2 .8 3.2 2 3.2s2.2-1.2 2-3.2M15.3 7.4v2M16.7 7.4v2"/>',
  lyceum: '<rect class="o" x="4" y="16" width="24" height="13"/><path class="a" d="M3 16.5L16 12l13 4.5z"/><rect class="o" x="12" y="7" width="8" height="10"/><path class="a" d="M11 7.5L16 2l5 5.5z"/><circle class="k" cx="16" cy="11.4" r="2"/><path class="k" d="M14 29v-5h4v5z"/><path class="ks" style="stroke-width:1.2" d="M7 20h3M22 20h3M7 24h3M22 24h3"/>',
  academy: '<path class="o" d="M16 9.4C12 6.4 7 6.2 2.6 7.2v17.6c4.4-1 9.4-.8 13.4 2.2z"/><path class="o" d="M16 9.4c4-3 9-3.2 13.4-2.2v17.6c-4.4-1-9.4-.8-13.4 2.2z"/><path class="ks" style="stroke-width:1.1" d="M5.6 11.4c2.6-.4 5-.2 7.4.8M5.6 15c2.6-.4 5-.2 7.4.8M5.6 18.6c2.6-.4 5-.2 7.4.8M19 12.2c2.4-1 4.8-1.2 7.4-.8M19 15.8c2.4-1 4.8-1.2 7.4-.8"/><path class="a" d="M21 7.2v9.2l2-1.6 2 1.6V6.6z"/>',
  gazette: '<rect class="a" x="7" y="2.6" width="22" height="22" rx="1.2"/><rect class="o" x="3.5" y="6" width="22" height="23" rx="1.2"/><rect class="k" x="6.4" y="8.8" width="16.2" height="3.6"/><path class="ks" style="stroke-width:1.2" d="M6.4 15.6h6.8M6.4 18.6h6.8M6.4 21.6h6.8M6.4 24.6h6.8M15.8 24.6h6.8"/><rect class="a" x="15.8" y="14.6" width="6.8" height="6.4"/>',
  tower: '<path class="s" style="stroke-width:2.4" d="M11 12.5L8 29.5M21 12.5l3 17"/><path class="s" style="stroke-width:1.4" d="M10.4 17.5L22.6 24M21.6 17.5L9.4 24"/><path class="a" d="M7 6.6L16 1.2l9 5.4z"/><rect class="o" x="8.6" y="6.2" width="14.8" height="7"/><rect class="k" x="11.6" y="8" width="8.8" height="3"/>',
  fort: `<polygon class="o" points="${star(16, 17, 5, 14, 8.8)}"/><polygon class="k" points="${star(16, 17, 5, 7.2, 4.6)}"/><path class="s" style="stroke-width:1.4" d="M16 18V9.6"/><path class="a" d="M16.6 9.6l5 1.8-5 1.8z"/>`,
  lodge: '<path class="a" d="M8 30c1.6-2.6 4.6-3.6 8-3.6s6.4 1 8 3.6z"/><path class="s" style="stroke-width:2.8" d="M16 4.5V28"/><path class="o" d="M4.6 7.6h17.2l3.2 3.1-3.2 3.1H4.6z"/><path class="o" d="M27.4 15.2H10.2L7 18.3l3.2 3.1h17.2z"/><circle class="a" cx="16" cy="4.2" r="2.2"/><path class="ks" style="stroke-width:1.1" d="M7.4 10.7h9M13.8 18.3h9.8"/>',
  market: '<path class="s" style="stroke-width:2.4" d="M16 5v21"/><path d="M9 29.5h14l-2-3.4H11z"/><path class="s" style="stroke-width:2.2" d="M4.5 8h23"/><path class="s" style="stroke-width:1.1" d="M5 8l-3.4 9M5 8l3.4 9M27 8l-3.4 9M27 8l3.4 9"/><path class="a" d="M.8 17h8.4a4.2 4.2 0 0 1-8.4 0zM22.8 17h8.4a4.2 4.2 0 0 1-8.4 0z"/><circle class="a" cx="16" cy="4.8" r="2.4"/>',
  lodestar: `<polygon points="${gear(16, 16, 10, 14.4, 11.6)}"/><circle class="k" cx="16" cy="16" r="9"/><polygon class="a" points="${star(16, 16, 8, 8.2, 2.8)}"/><circle cx="16" cy="16" r="1.6"/>`,
  rift: '<ellipse class="a" cx="16" cy="16" rx="8.4" ry="14.6" style="opacity:.45"/><path d="M17.6 1l-4.4 8.4 3.2 3-5.4 6.2 3.2 3-3 9.4 7.4-11.2-3.2-3.2 5.2-6-3.2-3z"/>',
  town: '<path class="s" style="stroke-width:1.6" d="M1 29.5h30"/><rect class="o" x="2.5" y="8" width="12.5" height="21"/><rect class="a" x="4.5" y="10" width="8.5" height="3.2"/><rect class="k" x="6.8" y="21" width="4" height="8"/><rect class="k" x="4.4" y="15.4" width="3" height="3"/><rect class="k" x="10.6" y="15.4" width="3" height="3"/><rect class="o" x="17" y="12" width="12.5" height="17"/><rect class="a" x="19" y="14" width="8.5" height="3"/><rect class="k" x="21.2" y="22" width="4" height="7"/><path class="s" style="stroke-width:1.6" d="M16 20.4h14.5"/>',

  // ---- orders ----
  build: '<path class="as" style="stroke-width:3.2" d="M5.6 28.6L19 15.2"/><rect x="13" y="10" width="16" height="6.4" rx="1.5" transform="rotate(45 21 13.2)"/><path class="ks" style="stroke-width:1.2" d="M17.6 9.2l7.8 7.8"/>',
  back: '<path class="s" style="stroke-width:3.4" d="M12 9.4h8a7 7 0 0 1 0 14H8.5"/><path d="M14 2.8L4.4 9.4l9.6 6.6z"/>',
  amove: '<path d="M27.8 2.2l-1.6 7.4L12.6 23.2l-3.4-3.4L22.8 6.2z"/><path class="as" style="stroke-width:2.6" d="M6.6 17.8l7.6 7.6"/><path class="s" style="stroke-width:3.2" d="M8.8 23.2l-4 4"/><circle class="a" cx="4" cy="28" r="2"/><path class="ks" style="stroke-width:1" d="M24 7.8L13.6 18.2"/>',
  stop: `<polygon points="${star(16, 16, 4, 13.2, 13.2, -112.5)}"/><rect class="k" x="8.4" y="13.8" width="15.2" height="4.4" rx="1"/>`,
  hold: '<path d="M16 2.6l11.4 4.2v8.4c0 7.2-5 12.2-11.4 14.4C9.6 27.4 4.6 22.4 4.6 15.2V6.8z"/><path class="as" style="stroke-width:1.8" d="M16 7l7.2 2.6v5.6c0 4.8-3.4 8.3-7.2 9.8-3.8-1.5-7.2-5-7.2-9.8V9.6z"/>',
  fallback: '<path class="a" d="M26.4 5.4L15.6 16l10.8 10.6 3-3-7.6-7.6 7.6-7.6z"/><path d="M15.4 5.4L4.6 16l10.8 10.6 3-3-7.6-7.6 7.6-7.6z"/>',
  idle: '<path class="s" style="stroke-width:2.4" d="M17.6 3.6h9.6l-9.6 9.6h9.6"/><path class="as" style="stroke-width:2" d="M12.4 13.6h5l-5 5h5"/><rect class="o" x="3" y="20.4" width="9.4" height="6" rx="1.8"/><ellipse class="o" cx="7.7" cy="26.6" rx="6.8" ry="1.8"/><path class="a" d="M3 23.4h9.4v1.6H3z"/>',
  cancel: '<circle cx="16" cy="16" r="12.6"/><path class="ks" style="stroke-width:3.2" d="M10.6 10.6l10.8 10.8M21.4 10.6L10.6 21.4"/>',
  advance: `<polygon class="a" points="${star(13, 14, 12, 12.4, 8.6, -90)}"/><circle cx="13" cy="14" r="7.8"/><circle class="k" cx="13" cy="14" r="6.2"/><path d="M23.4 30.5v-7h-3.6l5.6-7.4 5.6 7.4h-3.6v7z"/>`,
  lock: '<path class="s" style="stroke-width:2.8" d="M10.6 14.6V10a5.4 5.4 0 0 1 10.8 0v4.6"/><rect x="6.5" y="14" width="19" height="15" rx="2.6"/><circle class="k" cx="16" cy="20.2" r="2.2"/><rect class="k" x="15" y="20.8" width="2" height="4.6"/>',
  claim: '<path class="o" d="M2.5 9l8.5-3.4 10 3.4 8.5-3.4v19.4l-8.5 3.4-10-3.4-8.5 3.4z"/><path class="ks" style="stroke-width:1.2" d="M11 5.6v19.4M21 9v19.4"/><path class="s" style="stroke-width:2.2" d="M16 23V6"/><path class="a" d="M16.8 6l8 2.8-8 2.8z"/><ellipse class="k" cx="16" cy="23.4" rx="2.8" ry="1"/>',
  hex: `<polygon class="a" points="${star(16, 16, 10, 15, 8, -90)}"/><circle class="k" cx="16" cy="16" r="8.4"/><circle class="s" style="stroke-width:1.6" cx="16" cy="16" r="5"/><path class="s" style="stroke-width:1.6" d="M16 9.5v13M9.5 16h13"/>`,
  rite: `<polygon class="a" points="${star(16, 16, 16, 15.4, 10, -90)}"/><circle cx="16" cy="16" r="9.4"/><circle class="k" cx="16" cy="16" r="6.6"/><path class="as" style="stroke-width:1.8" d="M16 11v10M11 16h10"/>`,
  sell: '<circle cx="12" cy="12" r="9.6"/><polygon class="a" points="' + star(12, 12.4, 5, 5.2, 2.2) + '"/><path class="o" d="M20.2 17.4v6.2h-3.6l6.4 7 6.4-7h-3.6v-6.2z"/>',
  buy: '<circle cx="12" cy="12" r="9.6"/><polygon class="a" points="' + star(12, 12.4, 5, 5.2, 2.2) + '"/><path class="o" d="M20.2 30.6v-6.2h-3.6l6.4-7 6.4 7h-3.6v6.2z"/>',

  // ---- technologies ----
  minie: '<g transform="rotate(35 16 16)"><path d="M16 2.5c4.4 3.2 6.4 8 6.4 13.4V28H9.6V15.9c0-5.4 2-10.2 6.4-13.4z"/><path class="ks" style="stroke-width:1.3" d="M9.6 20.6h12.8M9.6 24h12.8"/><rect class="a" x="9.6" y="26.6" width="12.8" height="2.6" rx=".6"/></g>',
  croprot: '<path class="as" style="stroke-width:2.6" d="M5.6 12.4A11 11 0 0 1 22.4 6.8M26.4 19.6A11 11 0 0 1 9.6 25.2"/><path class="a" d="M25.8 2.6l-.6 8.2-6.8-4.6zM6.2 29.4l.6-8.2 6.8 4.6z"/><path class="s" style="stroke-width:2" d="M16 25v-9.4"/><path d="M16 18.6c-4.2 0-6.2-2-6.2-6.2 4.2 0 6.2 2 6.2 6.2zM16 16.2c0-4.2 2-6.2 6.2-6.2 0 4.2-2 6.2-6.2 6.2z"/>',
  sawmill: `<polygon points="${saw(16, 16, 16, 14.6, 11)}"/><circle class="as" style="stroke-width:1.6" cx="16" cy="16" r="7"/><circle class="k" cx="16" cy="16" r="3"/>`,
  telegraph: '<path class="s" style="stroke-width:1" d="M7 5.2C4 8.4 2.2 8.6 0 8.6M25 5.2c3 3.2 4.8 3.4 7 3.4"/><path class="s" style="stroke-width:2.6" d="M16 3v26.5"/><rect x="4.6" y="6.2" width="22.8" height="3" rx=".8"/><g class="a"><circle cx="7" cy="5.2" r="1.6"/><circle cx="12" cy="5.2" r="1.6"/><circle cx="20" cy="5.2" r="1.6"/><circle cx="25" cy="5.2" r="1.6"/></g><path class="a" d="M25.4 13.4l-4.6 7.2h3.2l-2 6.6 6.2-8.4h-3.2l2.2-5.4z"/>',
  rifled: `<circle cx="16" cy="16" r="13.4"/><circle class="k" cx="16" cy="16" r="9.6"/><path class="as" style="stroke-width:1.6" d="${rifling()}"/><circle class="k" cx="16" cy="16" r="3"/>`,
  lenses: '<g transform="rotate(-35 16 16)"><rect x="1.6" y="13.6" width="9.4" height="4.8" rx="1"/><rect class="a" x="10.4" y="12.6" width="8.6" height="6.8" rx="1"/><rect x="18.4" y="11" width="11.8" height="10" rx="1.2"/><ellipse class="k" cx="29.6" cy="16" rx="1.2" ry="4"/></g>',
  hospitals: '<path class="s" style="stroke-width:2.2" d="M12 9.6V6.2c0-1.1.9-2 2-2h4c1.1 0 2 .9 2 2v3.4"/><path d="M4 13.4c0-2.2 1.8-4 4-4h16c2.2 0 4 1.8 4 4v13.2c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2z"/><path class="ks" style="stroke-width:1.2" d="M4 15.4h24"/><path class="a" d="M14.4 17h3.2v3.2h3.2v3.2h-3.2v3.2h-3.2v-3.2h-3.2v-3.2h3.2z"/>',
  wards: '<path class="o" d="M7 28V12.4a9 9 0 0 1 18 0V28z"/><circle class="as" style="stroke-width:1.6" cx="16" cy="15" r="4.6"/><path class="as" style="stroke-width:1.4" d="M16 8.4v13.2M9.4 15h13.2"/><rect x="3.5" y="27" width="25" height="3" rx=".8"/>',
  rails: '<g class="a"><rect x="4" y="25.6" width="24" height="3" rx=".6"/><rect x="6.6" y="19.4" width="18.8" height="2.6" rx=".6"/><rect x="8.6" y="13.8" width="14.8" height="2.2" rx=".5"/><rect x="10.2" y="8.8" width="11.6" height="1.8" rx=".4"/><rect x="11.4" y="4.4" width="9.2" height="1.5" rx=".4"/></g><path class="s" style="stroke-width:2.2" d="M5.4 30.5L13 2M26.6 30.5L19 2"/>',
  observatory: '<path d="M5 28h22v-2H5z"/><path class="o" d="M7 26V17h18v9z"/><path class="o" d="M7 17a9 8 0 0 1 18 0z"/><path class="a" d="M14.6 9.6l9.8-7.4 1.8 2.4-9.6 7.6z"/><path class="ks" style="stroke-width:1.2" d="M14 26v-5h4v5"/>',
  galvlab: '<path class="o" d="M3 28V16l8-5 8 5v12z"/><path class="o" d="M22 28V9h5v19z"/><path class="a" d="M24.5 1.5l-3 5h2.4l-1.6 4 4-5.6h-2.6l2-3.4z"/><path class="ks" style="stroke-width:1.2" d="M7 28v-6h4v6M14 19h3"/><circle class="a" cx="15.5" cy="24" r="1.6"/>',
  loco: '<path class="o" d="M3 24V14h4V9h6v5h8l4-4h3v14z"/><path class="o" d="M18 9h3v5h-3z"/><circle class="a" cx="8" cy="26" r="3"/><circle class="a" cx="17" cy="26" r="3"/><circle cx="25" cy="26" r="2"/><path class="a" d="M9 4h3v5H9z"/>',
  monument: '<path d="M4 28h24v-2H4z"/><path class="o" d="M6 26V14h20v12z"/><path class="o" d="M4 14l12-9 12 9z"/><path class="ks" style="stroke-width:1.4" d="M10 16v8M14 16v8M18 16v8M22 16v8"/><circle class="a" cx="16" cy="10.6" r="1.8"/>',
  refit: '<path class="o" d="M6 26l10-10 10 10z"/><path class="a" d="M16 3l8 8h-5v6h-6v-6H8z"/>',
  seer: '<path class="o" d="M2 16c4-6 9-9 14-9s10 3 14 9c-4 6-9 9-14 9S6 22 2 16z"/><circle class="a" cx="16" cy="16" r="5"/><circle class="k" cx="16" cy="16" r="2"/>',
  mend: '<path class="o" d="M16 28C7 21 3 16 3 11a6 6 0 0 1 13-3 6 6 0 0 1 13 3c0 5-4 10-13 17z"/><path class="a" d="M14 10h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/>',
  galvanic: '<path class="a" d="M19.6 1.5L6.6 18h7.2l-3.4 12.5L24.6 13h-7.4l4.4-11.5z"/><path class="ks" style="stroke-width:1.1" d="M17.6 4.4L10 15"/><g><circle cx="4.5" cy="7" r="1.5"/><circle cx="27.5" cy="23" r="1.5"/><circle cx="25" cy="5" r="1.1"/><circle cx="6.5" cy="26.5" r="1.1"/></g>',
  lodestar_t: `<polygon class="a" points="${star(16, 16, 4, 10, 3, -45)}"/><polygon points="${star(16, 16, 4, 15, 3.2, -90)}"/><circle class="k" cx="16" cy="16" r="2.2"/>`,

  // ---- status, diplomacy ----
  suppress: '<path class="a" d="M16 2.6l14 25H2z"/><rect class="k" x="14.4" y="10" width="3.2" height="9.6" rx="1"/><circle class="k" cx="16" cy="23.2" r="1.9"/>',
  pinned: '<path class="a" d="M7 2.6h5v8h3.6L9.5 18 3.4 10.6H7zM20 2.6h5v8h3.6L22.5 18l-6.1-7.4H20z"/><rect x="2" y="21.6" width="28" height="4" rx="1"/><path class="ks" style="stroke-width:1.1" d="M6 23.6h20"/>',
  peace: '<path class="s" style="stroke-width:2.4" d="M7 30V2.5"/><path d="M8.2 3.6c5-2 8 2 13 0s5-1 7.6 0v11.6c-2.6-1-4.6-2-7.6 0s-8-2-13 0z"/><circle class="a" cx="7" cy="2.6" r="1.8"/>',
  war: sabre(0) + sabre(1),
  // ---- 2.4 cover and the field manual ----
  hq: '<rect class="o" x="5" y="13" width="16" height="15"/><path class="a" d="M3.5 13.6L13 6l9.5 7.6z"/><rect class="k" x="8" y="17" width="3" height="3"/><rect class="k" x="15" y="17" width="3" height="3"/><rect class="k" x="11.5" y="22" width="3" height="6"/><path class="s" style="stroke-width:1.4" d="M26 29V4"/><path class="a" d="M26.6 4.4l4.4 2-4.4 2z"/>',
  depot: '<rect class="o" x="3" y="12" width="19" height="13"/><path class="a" d="M1.6 12.6L12.5 6.4l10.9 6.2z"/><rect class="k" x="8" y="16" width="8" height="9"/><rect class="o" x="22.4" y="18.6" width="8" height="8"/><path class="ks" style="stroke-width:1" d="M22.4 18.6l8 8M30.4 18.6l-8 8"/><rect class="o" x="1" y="25.4" width="30" height="3"/>',
  hospital: '<path class="o" d="M2 28L12 9l10 19z"/><path class="k" d="M10 28l2-7 2 7z"/><path class="s" style="stroke-width:1.4" d="M25 29V5"/><rect class="a" x="25.6" y="5" width="6" height="5"/><path class="ks" style="stroke-width:1" d="M27 6v3M30.2 6v3M27 7.5h3.2"/>',
  bank: '<path class="a" d="M3 11L16 4l13 7z"/><rect class="o" x="4" y="11" width="24" height="3"/><path class="s" style="stroke-width:2.2" d="M8 14v11M13 14v11M19 14v11M24 14v11"/><rect class="o" x="3" y="25" width="26" height="4"/><circle class="k" cx="16" cy="8.4" r="1.6"/>',
  stockade: '<path class="o" d="M3 28V14l2-3 2 3v14zM8 28V14l2-3 2 3v14zM20 28V14l2-3 2 3v14zM25 28V14l2-3 2 3v14z"/><rect class="k" x="12.5" y="18" width="7" height="10"/><rect class="o" x="11" y="7" width="10" height="7"/><path class="a" d="M10 7.5L16 3l6 4.5z"/><rect class="k" x="14.5" y="9.4" width="3" height="1.6"/>',
  emplacement: '<path class="o" d="M2 27C4 16 10 11 16 11s12 5 14 16z"/><path class="k" d="M13.4 11.2h5.2v7.6h-5.2z"/><path class="s" style="stroke-width:2.8" d="M16 23V8.6"/><circle class="a" cx="16" cy="24" r="3.2"/>',
  signal: '<path class="s" style="stroke-width:2" d="M10 30L13 8M22 30L19 8"/><path class="s" style="stroke-width:1.1" d="M11.4 22L20.6 15M20.6 22L11.4 15M12.6 15L19.4 10M19.4 15L12.6 10"/><rect class="o" x="10.5" y="6" width="11" height="2.6"/><path class="s" style="stroke-width:1.2" d="M20 6V1"/><rect class="a" x="20.4" y="1" width="6.4" height="4.6"/><rect class="k" x="22.5" y="2.3" width="2.2" height="2"/>',
  bombproof: '<path class="o" d="M1.6 27C4 17 9 13 16 13s12 4 14.4 14z"/><path class="a" d="M7 17.6c3-2.4 6-3.4 9-3.4s6 1 9 3.4c-3 .6-6 .8-9 .8s-6-.2-9-.8z"/><rect class="k" x="13" y="20" width="6" height="7"/><path class="ks" style="stroke-width:1.1" d="M5 24.4h5M22 24.4h5"/><path class="s" style="stroke-width:1.4" d="M23 13.2V8"/>',
  berm: '<path class="o" d="M1.6 27.4C6 19 10.4 14.2 16 13.6s10 5.4 14.4 13.8z"/><path class="a" d="M9.6 17.4c2.2-2.4 4.4-3.6 6.4-3.8s4.4 1.4 6.6 3.8c-2.2.6-4.4.8-6.6.8s-4.2-.2-6.4-.8z"/><path class="ks" style="stroke-width:1.2" d="M6 23.6l3-1.2M12 25.4l3.2-.8M19 25.2l3 .4M24.6 22.6l2.6 1.4"/><rect class="o" x="12.4" y="10.6" width="7.2" height="3" rx="1.4"/>',
  garrison: '<path class="o" d="M10.6 29.6V9.4L20.4 4l9.2 5.4v20.2z"/><rect class="k" x="16.4" y="17.6" width="7.4" height="12"/><path class="ks" style="stroke-width:1.4" d="M14.4 12.8h3.4M22.2 12.8h3.4"/><path class="as" style="stroke-width:3" d="M1.6 23.4h11"/><path class="a" d="M10.6 18.2l6 5.2-6 5.2z"/>',
  leave: '<path class="o" d="M2.4 29.6V9.4L12.2 4l9.2 5.4v20.2z"/><rect class="k" x="8.2" y="17.6" width="7.4" height="12"/><path class="ks" style="stroke-width:1.4" d="M6.2 12.8h3.4M14 12.8h3.4"/><path class="as" style="stroke-width:3" d="M16 23.4h10"/><path class="a" d="M24.6 18.2l6 5.2-6 5.2z"/>',
  dig: '<path class="as" style="stroke-width:3" d="M24.6 3.4L13.4 17"/><path class="o" d="M10.4 14.6l6.2 5.2-5.8 7c-1.8 2.2-5 2.4-6.8.8s-1.8-4.8 0-7z"/><path class="ks" style="stroke-width:1.2" d="M8.4 20.6l4 3.4"/><rect class="o" x="21.4" y="1.6" width="8.4" height="3.6" rx="1.6" transform="rotate(40 25.6 3.4)"/><path class="a" d="M2 30.4h28v-2.6c-5-2-10-2.6-14-2.6S7 25.8 2 27.8z"/>',
  flank: '<path class="o" d="M6 26.6V12.4c0-3 2.4-5.4 5.4-5.4h9.4V2.4l9 7.6-9 7.6v-4.6h-8.6v13.6z"/><path class="a" d="M2 22.4h9.6v6.4H2z"/><path class="ks" style="stroke-width:1.1" d="M4 25.6h5.6"/>',
  conceal: '<path d="M1.8 16C6 9 11 5.8 16 5.8S26 9 30.2 16C26 23 21 26.2 16 26.2S6 23 1.8 16z"/><circle class="a" cx="16" cy="16" r="6"/><path class="ks" style="stroke-width:3.2" d="M5 27L27 5"/><path class="as" style="stroke-width:1.4" d="M5 27L27 5"/>',
  crater: '<ellipse class="k" cx="16" cy="20" rx="10" ry="5"/><path class="o" d="M2 20.4c1.6-3.4 4.4-4.4 6.4-4.6l1.4 3.4C7 19.6 5.6 21 6 22.6zM30 20.4c-1.6-3.4-4.4-4.4-6.4-4.6l-1.4 3.4c2.8.4 4.2 1.8 3.8 3.4zM10 26.4c3.6 1.4 8.4 1.4 12 0l-1-2.8c-3 .8-7 .8-10 0z"/><g class="a"><circle cx="11" cy="8" r="2"/><circle cx="20" cy="5.4" r="1.6"/><circle cx="16" cy="10.4" r="1.3"/><circle cx="24.4" cy="10" r="1.2"/></g>',
  high: '<path d="M1.6 29.4L12.4 10l5 7.4 3.2-4.4 9.8 16.4z"/><path class="a" d="M12.4 10l2.6 3.8-2.6 1.4-2.4-1.6z"/><path class="as" style="stroke-width:2" d="M19 3.4l6.4 4.6M25.4 8l-1.2-4M25.4 8l-4 .6"/>',
  // ---- 2.6 field journal sketches ----
  wall: '<path class="o" d="M2 26h28v4H2z"/><path class="o" d="M3 18.6h8.6v7.4H3zM12.2 18.6h8v7.4h-8zM20.8 18.6H29v7.4h-8.2z"/><path class="o" d="M6.4 11.6h9.2v7H6.4zM16.2 11.6h9.4v7h-9.4z"/><path class="a" d="M10 5.6c2.4-1.6 5-1.6 7.4 0v6H10z"/>',
  fence: '<g class="o"><path d="M5 6l2.4-2.4L9.8 6v24H5zM14.4 6l2.4-2.4 2.4 2.4v24h-4.8zM23.8 6l2.4-2.4 2.4 2.4v24h-4.8z"/></g><path class="a" d="M2 10.8h28v3.4H2zM2 19.4h28v3.4H2z"/>',
  boulder: '<path class="o" d="M3 26.6c-.6-5 1.4-10.2 5.4-13.6 2.8-2.4 5.6-5.6 10-5.8 5.6-.2 10 4.2 11 9.6.8 4-.2 7.6-1.4 9.8z"/><path class="ks" style="stroke-width:1.2" d="M10.6 13.8c2 1 3.4 3.4 3.4 6M19.6 9.6c-.4 2.6.8 5 3 6.4"/><path class="a" d="M1 26.6h30v3H1z"/>',
  log: '<path class="o" d="M4.4 14.6l20-4.4c2.4-.4 4.4 1.6 4.4 4.4s-1.6 5-4 5.4l-20 4.4z"/><ellipse class="a" cx="5" cy="19.4" rx="3" ry="4.8" transform="rotate(-12 5 19.4)"/><path class="ks" style="stroke-width:1.1" d="M5 17.6v3.6M11.6 15.4l9.4-2"/><path class="o" d="M16 12.2l2.8-6 2 .8-2 5.6z"/>',
  tree: '<path class="o" d="M14.2 30v-9.4h3.6V30z"/><path d="M16 1.8c5.2 0 9.6 3.8 9.6 8.4 2.6 1.4 4 3.6 4 6 0 4.2-4 7.2-9 7.2h-9.2c-5 0-9-3-9-7.2 0-2.4 1.4-4.6 4-6 0-4.6 4.4-8.4 9.6-8.4z"/><path class="a" d="M9.6 12.8c1.6-2.4 4.4-3.4 7-3"/>',
  water: '<path class="as" style="stroke-width:2.4" d="M2 9.6c3.4-3 6.6-3 10 0s6.6 3 10 0 5.4-2.4 8 0M2 17.6c3.4-3 6.6-3 10 0s6.6 3 10 0 5.4-2.4 8 0M2 25.6c3.4-3 6.6-3 10 0s6.6 3 10 0 5.4-2.4 8 0"/>',
  field: '<path d="M1.6 22.4c8-3.6 20.8-3.6 28.8 0V30H1.6z"/><path class="as" style="stroke-width:1.6" d="M6 22v-5M9 21.4v-4.6M12 21v-6M20 21v-5.4M23 21.4v-4M26 22v-5.6"/><circle class="a" cx="23.4" cy="7.4" r="4.4"/>',
  bookmark: '<path class="o" d="M8 2h16v27l-8-6-8 6z"/>',
  manual: '<path d="M4 5.6c4.4-1.6 8.4-1.2 12 1.6 3.6-2.8 7.6-3.2 12-1.6v21c-4.4-1.4-8.4-1-12 1.6-3.6-2.6-7.6-3-12-1.6z"/><path class="ks" style="stroke-width:1.3" d="M16 7.2v20.4M7.4 10.4c2.4-.6 4.6-.4 6.4.6M7.4 14.4c2.4-.6 4.6-.4 6.4.6M18.2 11c1.8-1 4-1.2 6.4-.6M18.2 15c1.8-1 4-1.2 6.4-.6"/><path class="a" d="M21 3.4h4v9l-2-1.6-2 1.6z"/>',
};
ICONS.military = ICONS.war;
ICONS.culture = ICONS.influence;
ICONS.science = ICONS.lodestar_t;

// What each piece of game data draws with. Buildings are drawn from their role, so a new model doesn't change the icon.
export const ROLE_ICON = { homesteader: 'claim', worker: 'worker', line: 'line', sharp: 'sharp', cav: 'cav', art: 'art', healer: 'healer', root: 'root', elder: 'elder', elite: 'elite', titan: 'titan', ghoul: 'ghoul', wailer: 'wailer', hound: 'hound', colossus: 'colossus', haint: 'haint' };
export const BUILDING_ICON = { townhall: 'townhall', outpost: 'outpost', house: 'house', farm: 'farm', mill: 'mill', lumber: 'lumber', mine: 'mine', barracks: 'barracks', stables: 'stables', foundry: 'foundry', chapel: 'chapel', academy: 'academy', gazette: 'gazette', tower: 'tower', fort: 'fort', berm: 'berm', lodge: 'lodge', market: 'market', lodestar: 'lodestar', rift: 'rift', town: 'town', hq: 'hq', depot: 'depot', hospital: 'hospital', bank: 'bank', stockade: 'stockade', emplacement: 'emplacement', signal: 'signal', bombproof: 'bombproof', opera: 'opera', lyceum: 'lyceum', rail: 'rails', observatory: 'observatory', galvlab: 'galvlab', loco: 'loco', monument: 'monument' };
export const TECH_ICON = { minie: 'minie', croprot: 'croprot', sawmill: 'sawmill', telegraph: 'telegraph', rifled: 'rifled', lenses: 'lenses', hospitals: 'hospitals', wards: 'wards', rails: 'rails', galvanic: 'galvanic', lodestar: 'lodestar_t' };
export const ABILITY_ICON = { hex: 'hex', rite: 'rite', seer: 'seer', bolt: 'galvanic', mend: 'mend' };
export const RES_ICON = { food: 'food', wood: 'wood', silver: 'silver', glass: 'glass', influence: 'influence', dread: 'dread' };

// Markup for one icon. cls adds tint classes such as "r-food" or "hollow".
export const ic = (name, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

export const ICON_CSS = `
.ic{width:1.15em;height:1.15em;display:inline-block;vertical-align:-.2em;fill:currentColor;flex:none;overflow:visible;--ia:#d8b04a;--ik:#1a1009}
#iconSprite .a{fill:var(--ia)}#iconSprite .k{fill:var(--ik)}#iconSprite .o{stroke:var(--ik);stroke-width:1.2;stroke-linejoin:round}
#iconSprite .s{fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round}
#iconSprite .as{fill:none;stroke:var(--ia);stroke-linecap:round;stroke-linejoin:round}
#iconSprite .ks{fill:none;stroke:var(--ik);stroke-linecap:round;stroke-linejoin:round}
.r-food{color:#ecc85a;--ia:#7fa63e}.r-wood{color:#c08a52;--ia:#ecc890}.r-silver{color:#d8dee6;--ia:#7e8a9c}.r-glass{color:#a888ec;--ia:#ece0ff}
.r-influence{color:#efe2c4;--ia:#b8382e}.r-dread{color:#cdbcec;--ia:#8a40c8}.r-pop{color:#efe2c4;--ia:#9a8a6a}.r-clock{color:#d8b04a;--ia:#efe2c4}
.hollow{color:#cdb4f0;--ia:#a060f0}.union{color:#8aa8f0;--ia:#efe2c4}.neutral{color:#e0d0a8}
`;

let installed = false;
// Puts the sprite in the page once. Safe to call again.
export function installIcons(doc = document) {
  if (installed || doc.getElementById('iconSprite')) { installed = true; return; }
  const style = doc.createElement('style'); style.id = 'iconStyle'; style.textContent = ICON_CSS; doc.head.appendChild(style);
  const sym = Object.entries(ICONS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 32 32">${v}</symbol>`).join('');
  const holder = doc.createElement('div');
  holder.innerHTML = `<svg id="iconSprite" xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs>${sym}</defs></svg>`;
  doc.body.insertBefore(holder.firstChild, doc.body.firstChild);
  // Static buttons and labels in index.html carry data-ic="name"; give each its icon once.
  for (const e of doc.querySelectorAll('[data-ic]')) {
    if (e.querySelector(':scope > svg.ic')) continue;
    e.insertAdjacentHTML('afterbegin', ic(e.dataset.ic, e.dataset.icc || ''));
    if (e.dataset.hk) e.insertAdjacentHTML('beforeend', `<kbd class="hk">${e.dataset.hk}</kbd>`);
  }
  installed = true;
}
