// The vault: a dragon asleep on a hoard, drawn a pixel at a time in the page's own colours.
// It breathes, lets out smoke, and now and then opens one eye. Tapping the hoard wakes the eye.
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const HIDE = ['#2a0711', '#450a14', '#6b0d13', '#9c150f', '#cf3310', '#f56a1c', '#ffa13a', '#ffd070'].map(hex);
const BELLY = ['#3a130c', '#6b2a10', '#9a4a14', '#c8701c', '#ee9a2c', '#ffc451', '#ffe08a'].map(hex);
const BONE = ['#3b1d18', '#6d3d2a', '#a8704a', '#d7a672', '#f6d9a4', '#fff0c8'].map(hex);
const WEB = ['#1f050f', '#350814', '#520b17', '#74101a', '#98191a', '#bd2c17'].map(hex);
const GOLD = ['#2b1006', '#4e2207', '#7c3c0a', '#ad610f', '#d98f19', '#f7bd33', '#ffe070', '#fff7c2'].map(hex);
const LINE = hex('#14030a');
const STEPS = 8, DEEP = .085, BREATH = 4.2; // frames in a breath, how far the ribs swell, seconds per breath
const W0 = 220, H0 = 132; // the drawing's own units: the dragon lives inside this box
const rnd = (n) => { const x = Math.sin(n * 91.17 + 3.1) * 43758.5453; return x - Math.floor(x); };

// a smooth curve through the given [x, y, radius] points
function curve(pts, step = .6) {
  const out = []; let len = 0, last = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step) + 1;
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      const at = (k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
      const p = { x: at(0), y: at(1), r: at(2) };
      if (last) len += Math.hypot(p.x - last.x, p.y - last.y);
      p.len = len; p.tx = c[0] - b[0]; p.ty = c[1] - b[1];
      const m = Math.hypot(p.tx, p.ty) || 1; p.tx /= m; p.ty /= m;
      out.push(last = p);
    }
  }
  return out;
}

// one picture of the dragon: every part is a tube of spheres, so overlaps and shading come out right
function dragon(W, H, s, ox, oy, breath) {
  const n = W * H, z = new Float32Array(n).fill(-1e9), lum = new Float32Array(n), mat = new Uint8Array(n), part = new Uint8Array(n);
  const L = [-.52, -.68, .52];
  const put = (i, depth, l, m, id) => { if (depth > z[i]) { z[i] = depth; lum[i] = l; mat[i] = m; part[i] = id; } };
  function tube(pts, { base, id, m = 1, belly = 0, scales = 1, grow = 1, side = 1 }) {
    for (const p of curve(pts)) {
      const r = p.r * grow * s, cx = ox + p.x * s, cy = oy + p.y * s;
      if (r <= .3) continue;
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++)
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) {
          const dx = (x + .5 - cx) / r, dy = (y + .5 - cy) / r, d2 = dx * dx + dy * dy;
          if (d2 > 1) continue;
          const dz = Math.sqrt(1 - d2), depth = base * s + dz * r;
          const i = y * W + x; if (depth <= z[i]) continue;
          let l = Math.max(0, dx * L[0] + dy * L[1] + dz * L[2]) * .78 + .16;
          l += Math.max(0, dy) * Math.pow(1 - dz, 1.4) * .5; // gold light thrown back up from the hoard
          const across = dx * -p.ty * side + dy * p.tx * side; // -1 back .. 1 belly
          let mm = m;
          if (belly && across > .42) { mm = 2; l += .06; if (((p.len / 4.2) % 1) < .22) l -= .22; }
          else if (scales) { const row = Math.floor((across + 2) * 4.2), u = (p.len / 4.6 + (row & 1) * .5) % 1; if (u < .2) l -= .15; else if (u > .76) l += .08; }
          put(i, depth, l, mm, id);
        }
    }
  }
  // flat shapes (wing skin, spines, claws, horn tips)
  function poly(pts, depth, l, m, id, shade) {
    const P = pts.map(([x, y]) => [ox + x * s, oy + y * s]); const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(H - 1, Math.ceil(Math.max(...ys))); y++)
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(W - 1, Math.ceil(Math.max(...xs))); x++) {
        let inside = false; const px = x + .5, py = y + .5;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > py) !== (P[j][1] > py) && px < (P[j][0] - P[i][0]) * (py - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) inside = !inside;
        if (inside) put(y * W + x, depth * s, shade ? shade((px - ox) / s, (py - oy) / s) : l, m, id);
      }
  }
  const lift = (breath - 1) * 92; // the ribs, neck and wing rise as it breathes
  // tail: from the hip, round the back of the hoard and along the front
  const tail = [[176, 84, 21], [202, 90, 14], [208, 106, 10], [192, 117, 8], [162, 119, 6.5], [128, 121, 5], [100, 119, 3.6], [84, 112, 2.2]];
  // body: a sleeping hump
  const body = [[92, 88 - lift * .4, 19], [112, 74 - lift, 28], [142, 70 - lift, 31], [168, 78 - lift * .6, 26], [182, 88, 19]];
  const neck = [[104, 80 - lift * .7, 19], [86, 66 - lift * .4, 13], [68, 68, 11], [57, 82, 10.5], [52, 95, 10.5]];
  // spines along the back, neck and tail
  for (const [pts, from, to, size, depth] of [[body, 6, 1e9, 8, 14], [neck, 4, 66, 6, 30], [tail, 6, 70, 5, 8]]) {
    let next = from;
    for (const p of curve(pts)) {
      if (p.len < next || p.len > to) continue; next = p.len + size * 1.15;
      const up = p.ty * p.ty > p.tx * p.tx ? (p.ty < 0 ? [p.ty, -p.tx] : [-p.ty, p.tx]) : (p.tx > 0 ? [p.ty, -p.tx] : [-p.ty, p.tx]);
      const out = p.r * .82 * (pts === body ? breath : 1), bx = p.x + up[0] * out, by = p.y + up[1] * out, w = size * .55;
      poly([[bx - p.tx * w, by - p.ty * w], [bx + up[0] * size * 1.25 + p.tx * size * .5, by + up[1] * size * 1.25 + p.ty * size * .5], [bx + p.tx * w, by + p.ty * w]], depth, .62, 3, 9);
    }
  }
  tube(tail, { base: 4, id: 1, belly: 1, side: 1 });
  tube(body, { base: 0, id: 2, grow: breath, side: 1 });
  poly([[82, 112], [86, 118], [80, 116]], 30, .7, 3, 1); // tail tip
  poly([[84, 112], [70, 104], [80, 118], [90, 117]], 28, .55, 1, 1);
  // back leg folded under the haunch
  tube([[170, 88, 17], [160, 104, 12], [142, 110, 8], [130, 111, 6.5]], { base: 22, id: 3, belly: 0 });
  for (let i = 0; i < 3; i++) poly([[128, 108 + i * 3], [119, 112 + i * 3], [130, 112 + i * 3]], 40, .66, 3, 3);
  // wing folded over the back
  const wy = -lift;
  const membrane = [[108, 62 + wy], [128, 28 + wy], [146, 44 + wy], [186, 36 + wy], [180, 56 + wy], [206, 68 + wy], [186, 72 + wy], [198, 92 + wy], [172, 84 + wy], [166, 98 + wy], [150, 82 + wy], [126, 80 + wy]];
  poly(membrane, 36, .4, 4, 4, (x, y) => .34 + .34 * Math.max(0, 1 - Math.hypot(x - 128, y - 34 - wy) / 80) + .1 * Math.sin(Math.atan2(y - 28 - wy, x - 128) * 17));
  for (const [ex, ey, w] of [[186, 36, 3], [206, 68, 2.8], [198, 92, 2.6], [166, 98, 2.4]]) tube([[128, 29 + wy, 3.6], [(128 + ex) / 2 + 3, (29 + ey) / 2 - 3 + wy, w], [ex, ey + wy, .9]], { base: 36, id: 5, scales: 0 });
  tube([[108, 70 + wy, 9], [112, 48 + wy, 6], [129, 28 + wy, 4.6]], { base: 36, id: 5 });
  poly([[125, 27 + wy], [124, 14 + wy], [132, 26 + wy]], 46, .8, 3, 5); // thumb claw
  // neck, coming down to rest the head on the gold
  tube(neck, { base: 24, id: 6, belly: 1, side: -1 });
  // far horn sits behind the skull
  tube([[56, 90, 4], [70, 80, 3], [86, 79, 1.8], [96, 72, .5]], { base: 20, id: 7, m: 3, scales: 0 });
  // front paw, under the chin
  tube([[98, 94, 11], [84, 108, 8], [66, 113, 6], [50, 113, 6.5]], { base: 30, id: 8 });
  for (let i = 0; i < 3; i++) poly([[50 - i * 1, 108 + i * 4], [37 - i * 2, 114 + i * 3.6], [50, 113 + i * 4]], 52, .72, 3, 8);
  // head: skull, long snout, jaw, brow
  tube([[56, 97, 13], [47, 99, 12], [38, 102, 8.6], [27, 104, 7.4], [18, 105, 6.6], [13, 106, 4.8]], { base: 46, id: 10, scales: 1 });
  tube([[54, 108, 6], [40, 111, 4.6], [26, 112, 3.6], [16, 112, 2.4]], { base: 45, id: 11, m: 2, scales: 0 });
  tube([[55, 89, 5], [46, 91, 5], [37, 96, 3]], { base: 54, id: 12 }); // brow ridge
  tube([[20, 100, 3.6], [15, 101, 2.6]], { base: 54, id: 13 }); // nostril bump
  // near horn and ear frill
  tube([[58, 88, 5.2], [72, 76, 3.8], [88, 75, 2.3], [100, 66, .5]], { base: 56, id: 14, m: 3, scales: 0 });
  tube([[61, 96, 3.4], [74, 92, 2.4], [84, 96, .5]], { base: 56, id: 15, m: 3, scales: 0 });
  for (const [x, y] of [[62, 104], [59, 110]]) poly([[x - 5, y - 4], [x + 11, y + 1], [x - 4, y + 3]], 60, .5, 1, 16);
  for (let i = 0; i < 6; i++) poly([[19 + i * 5, 108.4], [21 + i * 5, 112.6], [23 + i * 5, 108.4]], 70, .9, 3, 17); // teeth peeking over the jaw

  const img = new ImageData(W, H), d = img.data, ramps = [null, HIDE, BELLY, BONE, WEB];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, m = mat[i]; let c = null;
    const near = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
    if (!m) { if (near.some((j) => j >= 0 && mat[j])) c = LINE; }
    else {
      // a dark line where one part passes in front of another
      if (near.some((j) => j >= 0 && mat[j] && part[j] !== part[i] && z[j] - z[i] > 5 * s)) c = HIDE[0];
      else {
        const r = ramps[m], v = lum[i] * (r.length - 1) + (BAY[(y & 3) * 4 + (x & 3)] - .5) * .85;
        c = r[Math.max(0, Math.min(r.length - 1, Math.round(v)))];
        if ((x > 0 && !mat[i - 1]) || (y > 0 && !mat[i - W])) c = m === 3 ? BONE[5] : HIDE[6]; // torch rim on the lit edge
      }
    }
    if (c) { d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; }
  }
  return img;
}

// the hoard: a heap of coins across the whole width, with a few jewels and cups
function hoard(W, H, s, ox, floor, bottom, front, glints) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const top = (x) => { // height of the heap at screen column x
    const u = (x - ox) / s, hill = (m, sd, h) => h * Math.exp(-(((u - m) / sd) ** 2));
    const v = front ? 7 + hill(20, 34, 10) + hill(120, 46, 8) + hill(214, 34, 22) + hill(-40, 40, 16) + hill(280, 50, 18)
      : 17 + hill(110, 80, 24) + hill(196, 30, 20) + hill(-26, 34, 40) + hill(250, 36, 36) + hill(330, 40, 18) + hill(-110, 40, 16);
    return floor - v * s + Math.sin(u * .21 + (front ? 2 : 0)) * 1.2 * s;
  };
  const col = (k) => `rgb(${GOLD[k]})`;
  g.fillStyle = col(front ? 2 : 1); g.beginPath(); g.moveTo(0, bottom);
  for (let x = 0; x <= W; x++) g.lineTo(x, top(x)); g.lineTo(W, bottom); g.fill();
  const rw = Math.max(2, 2.9 * s), rh = Math.max(1, 1.5 * s), count = Math.round((W * (24 * s + bottom - floor)) / (rw * rh) * (front ? .9 : 1.1));
  const coins = [];
  for (let i = 0; i < count; i++) { const x = rnd(i + (front ? 500 : 9000)) * W, t = top(x), y = t + Math.pow(rnd(i * 1.7 + 11), bottom > floor + 8 ? 1 : 1.25) * (bottom - t); coins.push([x, y, rnd(i * 2.9)]); }
  coins.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k] of coins) {
    const deep = (y - top(x)) / Math.max(1, bottom - top(x)), lit = k + (front ? .1 : -.05) - deep * .42, tone = lit > .72 ? 5 : lit > .42 ? 4 : lit > .14 ? 3 : 2;
    const X = Math.round(x), Y = Math.round(y), a = Math.round(rw), b = Math.round(rh);
    const oval = (dy, rx, ry, c) => { g.fillStyle = c; for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / (ry + .5)) ** 2)); g.fillRect(X - w, Y + dy + j, w * 2 + 1, 1); } };
    oval(1, a, b, col(Math.max(0, tone - 2))); oval(0, a, b, col(tone)); g.fillStyle = col(Math.min(7, tone + 2)); g.fillRect(X - Math.round(a * .6), Y - b, Math.max(1, a), 1);
    if (k > .965 && deep < .5) glints.push([X - Math.round(a / 2), Y - b, k * 40]);
  }
  // jewels
  const gem = (u, lift, hue) => { const x = Math.round(ox + u * s), y = Math.round(top(ox + u * s) + lift * s), r = Math.max(2, Math.round(3.4 * s));
    for (let j = -r; j <= r; j++) { const w = r - Math.abs(j); g.fillStyle = j < 0 ? hue[1] : hue[0]; g.fillRect(x - w, y + j, w * 2 + 1, 1); }
    g.fillStyle = hue[2]; g.fillRect(x - Math.round(r / 2), y - Math.round(r / 2), Math.max(1, Math.round(s)), Math.max(1, Math.round(s))); };
  const RUBY = ['#8d0f1c', '#e2342c', '#ffc7a8'], AMY = ['#47146b', '#9146ff', '#e0c8ff'], EMER = ['#0b4a34', '#23a36a', '#bdf7d4'];
  for (const [u, l, h] of front ? [[72, 6, RUBY], [150, 9, AMY], [206, 8, EMER], [-20, 9, AMY], [262, 7, RUBY]] : [[6, 7, EMER], [224, 10, RUBY], [-34, 12, RUBY], [268, 9, AMY]]) gem(u, l, h);
  // goblets standing in the heap: a row-by-row cup, rim, bowl, stem and foot
  const CUP = [7, 7, 6, 5.4, 4, 2, 1, 1, 1, 3.4, 4.6];
  for (const [u, l] of front ? [[190, 2], [-8, 3]] : [[-16, 2], [238, 2]]) {
    const x = Math.round(ox + u * s), foot = Math.round(top(ox + u * s) + l * s), k = Math.max(.75, s), rows = Math.round(CUP.length * k);
    for (const [grow, tone] of [[1, -1], [0, 5]]) for (let j = -grow; j < rows + grow; j++) {
      const i = Math.max(0, Math.min(rows - 1, j)), w = Math.max(1, Math.round(CUP[Math.floor(i / k)] * k * .9)) + grow;
      g.fillStyle = tone < 0 ? `rgb(${LINE})` : col(i < k ? 7 : tone); g.fillRect(x - w, foot - rows + j, w * 2, 1);
      if (tone > 0 && i >= k) { g.fillStyle = col(3); g.fillRect(x + Math.round(w * .35), foot - rows + j, Math.ceil(w * .65), 1); g.fillStyle = col(7); g.fillRect(x - Math.round(w * .65), foot - rows + j, Math.max(1, Math.round(w * .25)), 1); }
    }
  }
  return c;
}

export function vault(el, { cell }) {
  const cv = el.querySelector('canvas'), g = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, s = 1, ox = 0, floor = 0, frames = [], back = null, fore = null, glints = [], seen = false, raf = 0, last = 0, wakeAt = null, nextWake = 2.6, key = '';
  function build() {
    const p = cell(), w = Math.round(el.clientWidth / p), h = Math.round(el.clientHeight / p);
    if (!w || !h || key === `${w}x${h}`) return; key = `${w}x${h}`;
    W = cv.width = w; H = cv.height = h;
    s = Math.min(W / (W0 * .97), H / H0); ox = Math.round((W - W0 * s) / 2); floor = H - Math.round(Math.max(0, H - H0 * s) * .5);
    const oy = Math.round(floor - 128 * s);
    glints = []; back = hoard(W, H, s, ox, floor, H, false, glints); fore = hoard(W, H, s, ox, floor, H, true, glints);
    const render = (i) => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(dragon(W, H, s, ox, oy, 1 + DEEP * i / (STEPS - 1)), 0, 0); return c; };
    frames = [render(0)]; const mine = key, more = () => { if (key !== mine || calm || frames.length >= STEPS) return; frames.push(render(frames.length)); setTimeout(more, 30); }; setTimeout(more, 30);
    { const skin = frames[0].getContext('2d').getImageData(0, 0, W, H).data; glints = glints.filter(([x, y]) => x >= 0 && x < W && y >= 0 && y < H && !skin[(y * W + x) * 4 + 3]); } // no sparkles on the dragon itself
    el.classList.add('got'); draw(performance.now());
  }
  const px = (u, v) => [ox + u * s, floor - 128 * s + v * s];
  const dot = (u, v, w, h, c) => { const [x, y] = px(u, v); g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))); };
  // a chunky pixel Z with a dark shadow, so it reads against the wall
  function zed(x, y, size) {
    const b = Math.max(1, Math.round(size / 4.5));
    const shape = (dx, dy, c) => { g.fillStyle = c; g.fillRect(x + dx, y + dy, size, b); g.fillRect(x + dx, y + dy + size - b, size, b); for (let k = b; k < size - b; k++) g.fillRect(x + dx + Math.round((size - b) * (1 - (k - b + .5) / (size - b * 2))), y + dy + k, b, 1); };
    shape(b, b, '#2b0509'); shape(0, 0, '#ffe08a'); g.fillStyle = '#fff7c2'; g.fillRect(x, y, size, 1);
  }
  // the eye: it only ever gets halfway, a heavy lid resting across the middle. open runs 0 (shut) to 1 (half open)
  function eye(open, t) {
    const [cx, cy] = px(45, 99), rx = Math.max(3, Math.round(6.2 * s)), ry = Math.max(2, Math.round(4.2 * s));
    const X = Math.round(cx), Y = Math.round(cy), shown = Math.round(ry * open), thick = Math.max(1, Math.round(1.3 * s));
    for (let x = -rx; x <= rx; x++) {
      const h = Math.round(ry * Math.pow(1 - Math.abs(x) / (rx + 1), .65)), lid = Math.round(Math.sqrt(Math.max(0, 1 - (x / (rx + .5)) ** 2)) * Math.max(1, ry * .5));
      if (shown > 0) {
        const bottom = Y + h, top = Math.max(Y - h, bottom - Math.round(h * open)); // the lower half of the eye, under a flat lid
        g.fillStyle = '#14030a'; g.fillRect(X + x, top - thick, 1, bottom - top + thick + 2);
        g.fillStyle = '#f56a1c'; g.fillRect(X + x, top - thick - 1, 1, 1);
        if (bottom > top) { g.fillStyle = '#ffb21f'; g.fillRect(X + x, top, 1, bottom - top); g.fillStyle = '#c26a0c'; g.fillRect(X + x, top, 1, 1); }
      } else { g.fillStyle = '#14030a'; g.fillRect(X + x, Y + lid - 1, 1, Math.max(1, Math.round(1.4 * s))); g.fillStyle = '#f56a1c'; g.fillRect(X + x, Y + lid - 2, 1, 1); }
    }
    if (shown > 0) { // a slit of a pupil, peering out from under the lid
      const look = Math.round(Math.sin(t * 1.4) * rx * .3), pw = Math.max(1, Math.round(1.6 * s)), top = Y + ry - shown;
      g.fillStyle = '#2a0711'; g.fillRect(X + look - Math.floor(pw / 2), top, pw, Math.max(1, shown - 1));
      g.fillStyle = '#fff0a0'; g.fillRect(X + look - pw - 1, top + 1, 1, 1);
      g.globalAlpha = .1 * open; g.fillStyle = '#ffd35a'; g.fillRect(X - rx - 2, Y - 2, rx * 2 + 5, ry + 4); g.globalAlpha = 1;
    }
  }
  function draw(now) {
    if (!W) return;
    const t = calm ? 0 : now / 1000, at = (t % BREATH) / BREATH, ease = (v) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, v)))) / 2;
    const breath = calm ? 0 : at < .42 ? ease(at / .42) : at < .5 ? 1 : 1 - ease((at - .5) / .42); // in, hold, a longer sigh out, rest
    g.clearRect(0, 0, W, H); g.drawImage(back, 0, 0);
    g.drawImage(frames[Math.min(frames.length - 1, Math.round(breath * (STEPS - 1)))], 0, 0); g.drawImage(fore, 0, 0);
    // eye: opens for a couple of seconds every so often
    let open = 0;
    if (calm) open = .7;
    else {
      if (wakeAt === null && t > nextWake) wakeAt = t;
      if (wakeAt !== null) { const a = t - wakeAt; open = a < .7 ? a / .7 : a < 2.4 ? 1 : a < 3 ? 1 - (a - 2.4) / .6 : 0; if (a >= 3) { wakeAt = null; nextWake = t + 4 + rnd(t) * 5; } }
    }
    eye(open, t);
    if (calm) { for (const [u, v, k] of [[48, 72, 7], [58, 56, 10], [66, 36, 13]]) { const [x, y] = px(u, v); zed(Math.round(x), Math.round(y), Math.max(4, Math.round(k * s))); } }
    dot(16.5, 100.5, 2.4, 1.6, '#14030a'); // nostril
    if (!calm) {
      // smoke from the nostril as it breathes out
      for (let i = 0; i < 5; i++) { const a = (at - .5 - i * .06) / .44; if (a <= 0 || a >= 1) continue; const r = 2 + a * 6;
        g.globalAlpha = (1 - a) * .75; dot(13 - a * 18 - r / 2 + Math.sin(a * 7 + i) * 2.5, 99 - a * 22 - r / 2, r, r, i % 2 ? '#8b5a5a' : '#c39484'); g.globalAlpha = 1; }
      // snores: three Z's, one after another, swaying up from its head and growing as they go
      const awake = 1 - open;
      if (awake > 0) for (let i = 0; i < 3; i++) { const a = (t / BREATH + i / 3) % 1, size = Math.max(4, Math.round((5 + a * 11) * s));
        const [x, y] = px(46 + a * 26 + Math.sin(a * 9) * 6, 76 - a * 62);
        g.globalAlpha = awake * Math.min(1, a * 6) * Math.min(1, (1 - a) * 3); zed(Math.round(x), Math.round(y), size); g.globalAlpha = 1; }
      // coins catching the torchlight
      for (const [x, y, ph] of glints) { const a = Math.sin(t * 1.7 + ph * 3.7); if (a < .9) continue; const r = a > .97 ? 2 : 1;
        g.fillStyle = '#fff7c2'; g.fillRect(x - r, y, r * 2 + 1, 1); g.fillRect(x, y - r, 1, r * 2 + 1); }
    }
  }
  const loop = (now) => { if (!seen) { raf = 0; return; } if (now - last > 50) { last = now; draw(now); } raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { build(); if (!calm && !raf) raf = requestAnimationFrame(loop); } }, { rootMargin: '60% 0px' }).observe(el);
  (window.requestIdleCallback || ((f) => setTimeout(f, 400)))(build, { timeout: 2500 });
  let pending = 0; addEventListener('resize', () => { clearTimeout(pending); pending = setTimeout(build, 200); });
  el.addEventListener('click', () => { if (wakeAt === null) wakeAt = performance.now() / 1000; });
}
