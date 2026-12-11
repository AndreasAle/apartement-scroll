// Isi nomor WhatsApp (format 628xxxx) atau email agar formulir kontak bisa dipakai.
const CONTACT = { whatsapp: '', email: '' };

// img  : nomor foto di assets/
// door : lubang pintu di foto [x0,y0,x1,y1] (0..1, dari kiri atas). Isinya diganti
//        dengan foto ruang berikutnya, jadi yang terlihat di balik pintu pasti
//        sama dengan ruang yang dimasuki.
// fg   : benda di depan pintu (pegangan tangga) yang tetap digambar di atas isi pintu
// fx   : posisi potong horizontal di layar tegak
const SCENES = [
  { img: 0, kicker: 'Apartement — Hunian Interior', title: 'Apartement', sub: 'Satu hunian, terbentang dalam satu alur.<br>Gulir untuk masuk.', at: 'at-top',
    door: [.350, .195, .649, .772], fx: .5 },
  { img: 1, kicker: '01 / Ruang Keluarga', title: 'Ruang<br>Keluarga', sub: 'Tempat hari berkumpul.', at: 'at-left',
    door: [.447, .262, .595, .494], fx: .45 },
  { img: 2, kicker: '02 / Ruang Makan', title: 'Ruang<br>Makan', sub: 'Untuk meja panjang, malam yang panjang.', at: 'at-right',
    door: [.388, .205, .611, .580], fx: .5 },
  { img: 3, kicker: '03 / Dapur', title: 'Dapur', sub: 'Material jujur, fungsi yang tenang.', at: 'at-low-left',
    door: [.4745, .099, .600, .2235], fx: .55, climb: true,
    fg: [ [[.4855, .2235], [.5812, .099], [.5848, .099], [.4905, .2235]], [[.600, .170], [.600, .2235], [.577, .2235]] ] },
  { img: 5, kicker: '04 / Kamar Tidur', title: 'Kamar<br>Tidur', sub: 'Saat malam jadi pelan.', at: 'at-left',
    door: [.614, .036, .811, .812], fx: .62, lamps: [[.455, .670]] },
  { img: 6, kicker: '05 / Kamar Mandi', title: 'Kamar<br>Mandi', sub: 'Batu, air, dan keheningan.', at: 'at-right',
    door: [.394, .121, .617, .760], fx: .5 },
  { img: 7, kicker: '06 / Pemandangan', title: 'Pemandangan Laut', sub: 'Lengkap dengan perabot.<br>Gulir lagi untuk mengenal studio.', at: 'at-top',
    door: null, fx: .35 },
];
// Jika 7 klip video sudah disiapkan (lihat RENCANA.md), tur memakai klip dan
// Kamar Utama masuk lagi: 8 ruang.
const CLIPS = window.CLIPS || null;
if (CLIPS) {
  SCENES.splice(4, 0, { img: 4, kicker: '', title: 'Kamar<br>Utama', sub: 'Kamar yang menyimpan cahaya.', at: 'at-right', door: null, fx: .5 });
  Object.assign(SCENES[5], { title: 'Kamar<br>Taman', sub: 'Saat interior bertemu hijau.' });
  SCENES.forEach((s, i) => { if (i) s.kicker = `0${i} / ${s.title.replace('<br>', ' ')}`; s.door = null; s.lamps = null; s.climb = false; });
}
// k, o : ukuran dan titik tengah foto berikutnya di dalam foto ini (rasionya sama,
//        jadi kamera cukup membesar lurus sampai foto itu memenuhi layar)
for (const s of SCENES) {
  const d = s.door;
  s.k = d ? Math.max(d[2] - d[0], d[3] - d[1]) : .5;
  s.o = d ? [(d[0] + d[2]) / 2, (d[1] + d[3]) / 2] : [.5, .45];
}
const LAST = SCENES.length - 1;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = s => document.querySelector(s);
const canvas = $('#stage');
const plain = t => t.replace(/<br>/g, ' ');

/* ---------- teks, titik, menu, galeri ---------- */
const caps = SCENES.map(s => {
  const el = document.createElement('div');
  el.className = 'cap ' + s.at;
  el.innerHTML = `<span class="kicker">${s.kicker}</span><h1>${s.title}</h1><p class="sub">${s.sub}</p>`;
  $('#captions').append(el);
  return el;
});
const roomName = (s, i) => i ? plain(s.title) : 'Pintu Masuk';
SCENES.forEach((s, i) => {
  const li = document.createElement('li');
  li.innerHTML = `<button data-scene="${i}" aria-label="${roomName(s, i)}"></button>`;
  $('#dots').append(li);
  $('#menu').insertAdjacentHTML('beforeend', `<button data-scene="${i}"><small>0${i}</small>${roomName(s, i)}</button>`);
  if (i) $('#gallery').insertAdjacentHTML('beforeend',
    `<button data-scene="${i}"><img src="assets/s${s.img}.jpg" alt="${roomName(s, i)}" loading="lazy"><span>${roomName(s, i)}</span></button>`);
});

/* ---------- WebGL ---------- */
const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'high-performance' });

const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D tA, tB;
uniform vec2 res, imgA, imgB, origin, focus, look;
uniform vec4 door, lamp;
uniform float fxA, fxB, t, vel, climb, glow, k, push, time;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
// layar -> koordinat foto (seperti object-fit: cover)
vec2 cover(vec2 q, vec2 img, float fx){
  float r = (res.x/res.y) / (img.x/img.y);
  if(r < 1.) return vec2(fx*(1.-r) + q.x*r, q.y);
  return vec2(q.x, .5 + (q.y-.5)/r);
}
vec3 blurred(sampler2D tex, vec2 u, vec2 blur){
  if(dot(blur,blur) < .000001) return texture2D(tex, u).rgb;   // diam: cukup satu sampel
  vec3 c = vec3(0.);
  for(int i=0;i<7;i++){ float f = float(i)/6. - .5; c += texture2D(tex, u + blur*f).rgb; }
  return c/7.;
}
// dinding di sekitar pintu bergeser menyingkir saat lubangnya melebar
float slide(float x, float d0, float d1, float h0, float h1){
  if(x < h0) return x + (d0-h0);
  if(x > h1) return x - (h1-d1);
  return d0 + (x-h0)*(d1-d0)/(h1-h0);
}

void main(){
  // dorongan pelan ke arah pintu saat diam, plus sedikit gerak mengikuti kursor
  vec2 q = focus + (v - focus)*(1. - push);
  q = .5 + (q - .5)*.985 + look*.01;
  // naik tangga: badan terayun tiap anak tangga
  q.y += climb * abs(sin(t*3.14159*5.)) * .012 * sin(t*3.14159);

  // satu gerak maju: dari foto ini (t=0) sampai tepat pas di foto berikutnya (t=1)
  float s = pow(k, t);
  vec2 p = mix(vec2(.5), origin, (1.-s)/(1.-k));
  vec2 u = p + (cover(q, imgA, mix(fxA, fxB, t)) - .5)*s;

  float e = smoothstep(.18, .96, t);
  vec2 kmin = origin - .5*k, kmax = origin + .5*k;
  vec2 h0 = mix(door.xy, kmin, e), h1 = mix(door.zw, kmax, e);
  vec2 blur = (u - origin) * vel * .06;

  vec2 edge = max(h0 - u, u - h1);
  float inside = t > 0. ? 1. - smoothstep(-.0015*s, .0015*s, max(edge.x, edge.y)) : 0.;

  vec2 ua = vec2(slide(u.x, door.x, door.z, h0.x, h1.x), slide(u.y, door.y, door.w, h0.y, h1.y));
  vec3 col = blurred(tA, ua, blur);
  vec2 d = (u - lamp.xy)*vec2(1.78,1.), d2 = (u - lamp.zw)*vec2(1.78,1.);
  float a = exp(-dot(d,d)*190.) + exp(-dot(d2,d2)*190.);
  col = 1. - (1.-col)*(1. - vec3(1.,.66,.30)*a*glow*.55);

  if(inside > 0.){
    vec3 next = blurred(tB, (u - origin)/k + .5, blur/k*.5);
    // di dalam pintu asli, foto A dan B sama persis: pakai versi halus dulu, lalu yang tajam
    vec2 in0 = step(door.xy, u) * step(u, door.zw);
    float same = in0.x*in0.y * (1. - smoothstep(.05, .45, t));
    col = mix(col, mix(next, blurred(tA, u, blur), same), inside);
  }
  // saat diam: pertajam halus detail foto
  if(t <= 0.){
    vec2 px = vec2(1.)/imgA;
    vec3 soft = (texture2D(tA, ua + vec2(px.x,0.)).rgb + texture2D(tA, ua - vec2(px.x,0.)).rgb
               + texture2D(tA, ua + vec2(0.,px.y)).rgb + texture2D(tA, ua - vec2(0.,px.y)).rgb) * .25;
    col += clamp((texture2D(tA, ua).rgb - soft) * .55, -.07, .07);
  }
  vec2 vg = v - .5;
  col *= 1. - dot(vg,vg)*.28;
  col += (hash(v*res + fract(time)) - .5)*.012;   // butiran film
  gl_FragColor = vec4(col, 1.);
}`;

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
const U = {};
function setupGL() {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  for (const n of 'tA tB res imgA imgB origin focus look door lamp fxA fxB t vel climb glow k push time'.split(' '))
    U[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(U.tA, 0);
  gl.uniform1i(U.tB, 1);
}

// Rakit foto dari belakang: foto berikutnya (yang sudah berisi foto sesudahnya)
// ditempel ke dalam pintu foto sebelumnya.
function compose(images) {
  // layar besar memakai foto ukuran asli; HP cukup 2048 agar hemat memori
  const small = Math.max(screen.width, screen.height) < 1000;
  const max = Math.min(small ? 2048 : 4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const out = [];
  for (let i = images.length - 1; i >= 0; i--) {
    const img = images[i], s = SCENES[i];
    const W = Math.min(max, img.width), H = Math.round(img.height * W / img.width);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, W, H);
    if (s.door) {
      const [x0, y0, x1, y1] = s.door;
      g.save();
      g.beginPath(); g.rect(x0 * W, y0 * H, (x1 - x0) * W, (y1 - y0) * H); g.clip();
      g.drawImage(out[i + 1], (s.o[0] - s.k / 2) * W, (s.o[1] - s.k / 2) * H, s.k * W, s.k * H);
      for (const poly of s.fg || []) {
        g.save();
        g.beginPath();
        poly.forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](x * W, y * H));
        g.closePath(); g.clip();
        g.drawImage(img, 0, 0, W, H);
        g.restore();
      }
      g.restore();
    }
    out[i] = c;
  }
  return out;
}

function texture(src) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
  for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D, k, val);
  return { tex, size: [src.width, src.height] };
}

/* ---------- gerak ---------- */
// pegas bermassa: percepatan dan perlambatan alami, bukan geseran linear
function spring(s, target, k, c, dt) {
  s.v += ((target - s.x) * k - s.v * c) * dt;
  s.x += s.v * dt;
}

let textures = [], current = 0, from = 0, to = 0, moving = false, arrived = 0;
const cam = { x: 0, v: 0 }, drive = { x: 0 };
let pushNow = 0, swayNow = 0, push0 = 0, sway0 = 0;
const look = [0, 0], lookTarget = [0, 0];
let clipTime = 0, queued = 0;
let frozen = null; // hanya untuk pengecekan: tahan transisi di titik tertentu

function showCaption(i) {
  caps.forEach((c, n) => c.classList.toggle('on', n === i));
  document.querySelectorAll('#dots button').forEach((b, n) => b.setAttribute('aria-current', n === i));
  $('#next span').textContent = i === LAST ? 'Studio' : 'Gulir';
}

// lompat lewat menu/titik: yang jauh dipudarkan, supaya tidak terasa menembus tembok
function cut(i) {
  canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease-out' });
  current = from = to = i;
  moving = false;
  queued = 0;
  arrived = performance.now();
  pushNow = swayNow = 0;
  showCaption(i);
}

/* ---------- klip video (rangkaian gambar) ---------- */
// Berkas diambil lebih dulu, tetapi hanya sekitar posisi putar yang di-decode,
// supaya memori tetap ringan di laptop 8 GB.
const CLIP_SECONDS = 2.8;
const files = new Map(), bitmaps = new Map();
const key = (c, n) => c * 1000 + n;
function file(c, n) {
  const id = key(c, n);
  if (!files.has(id)) files.set(id, fetch(`klip/frames/${c + 1}/${String(n).padStart(3, '0')}.jpg`)
    .then(r => { if (!r.ok) throw new Error('gambar klip hilang'); return r.blob(); })
    .catch(err => { files.delete(id); console.error(err); return null; }));
  return files.get(id);
}
function decode(c, n) {
  const id = key(c, n);
  if (n < 0 || n >= CLIPS.frames || bitmaps.has(id)) return;
  bitmaps.set(id, null);
  file(c, n).then(b => b && createImageBitmap(b))
    .then(bm => { if (!bm) bitmaps.delete(id); else if (bitmaps.has(id)) bitmaps.set(id, bm); else bm.close(); })
    .catch(() => bitmaps.delete(id));
}
function around(c, n, dir) {
  for (let d = -3; d <= 14; d++) decode(c, n + d * dir);
  for (const [id, bm] of bitmaps) {
    const same = Math.floor(id / 1000) === c, m = id % 1000;
    if (!same || Math.abs(m - n) > 20) { bm?.close(); bitmaps.delete(id); }
  }
  // klip tetangga diunduh lebih dulu agar tidak ada jeda saat digulir
  for (const next of [c - 1, c + 1]) if (next >= 0 && next < LAST) for (let m = 0; m < CLIPS.frames; m++) file(next, m);
}
// ruang i diam = awal klip i (ruang terakhir = akhir klip terakhir)
const restFrame = i => i < LAST ? [i, 0] : [LAST - 1, CLIPS.frames - 1];
let clipTex = null, shown = -1;
function showFrame(c, n) {
  for (let d = 0; d < CLIPS.frames; d++) {
    const m = bitmaps.get(key(c, n - d)) ? n - d : n + d, bm = bitmaps.get(key(c, m));
    if (!bm) continue;
    gl.bindTexture(gl.TEXTURE_2D, clipTex.tex);
    if (shown !== key(c, m)) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bm);
      clipTex.size = [bm.width, bm.height];
      shown = key(c, m);
    }
    return;
  }
}

function go(i, instant) {
  i = Math.max(0, Math.min(LAST, i));
  if (moving || i === current) return false;
  frozen = null;
  if (instant || reduced || Math.abs(i - current) > 1) { cut(i); return true; }
  from = current; to = i; moving = true;
  push0 = pushNow; sway0 = swayNow;
  cam.x = cam.v = drive.x = clipTime = 0;
  showCaption(-1);
  return true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, .2);
  last = now;
  let t = 0, vel = 0, p = 0;
  // saat mundur, gerak yang sama diputar terbalik
  const back = moving && to < from;
  let a = current;

  if (moving && frozen !== null) { cam.x = frozen; cam.v = .5; drive.x = frozen; }
  if (moving) {
    if (frozen === null && CLIPS) {
      // waktu hanya berjalan kalau gambarnya sudah siap: tidak ada frame yang dilompati jauh
      const c = Math.min(from, to), x = to > from ? cam.x : 1 - cam.x;
      if (bitmaps.get(key(c, Math.round(x * (CLIPS.frames - 1))))) clipTime += Math.min(dt, .05);
      const u = Math.min(1, clipTime / CLIP_SECONDS);
      const next = u * u * (3 - 2 * u);
      cam.v = (next - cam.x) / Math.max(dt, .001); cam.x = next;
    } else if (frozen === null) {
      // langkah kecil agar pegas tetap stabil dan tepat waktu di perangkat lambat
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        drive.x += (1 - drive.x) * (1 - Math.exp(-h / .16));
        spring(cam, drive.x, 17, 8.2, h);
      }
    }
    p = Math.min(Math.max(cam.x, 0), 1);
    a = back ? to : from;
    t = Math.max(.0001, back ? 1 - p : p);
    vel = Math.min(Math.abs(cam.v), 1.2);
    if (p > .72 && !caps[to].classList.contains('on')) showCaption(to);
    if (p > .995 && Math.abs(cam.v) < .05) {
      current = to; moving = false; arrived = now;
      a = current; t = vel = 0;
      if (queued) { const dir = queued; queued = 0; setTimeout(() => dir > 0 ? forward() : backward()); }
    }
  }

  // setelah tiba, kamera tetap merayap pelan menuju pintu berikutnya
  const idle = moving ? 0 : (now - arrived) / 1000;
  const A = SCENES[a], b = Math.min(a + 1, LAST), B = SCENES[b];
  const TA = textures[a], TB = textures[b];
  const portrait = canvas.width < canvas.height * 1.4;
  let push = .05 * (1 - Math.exp(-idle / 5));
  const sway = portrait && !moving ? Math.sin(idle * .28) * .07 : 0;
  if (!moving) { pushNow = push; swayNow = sway; }
  else push = push0 * (1 - p);   // sisa dorongan dilepas halus, tanpa lompatan

  const clamp = x => Math.min(1, Math.max(0, x));
  const fxOf = i => SCENES[i].fx + (moving ? (i === from ? sway0 * (1 - p) : 0) : (i === current ? sway : 0));
  const fxA = clamp(fxOf(a)), fxB = clamp(fxOf(b));

  // titik pintu (di layar) milik ruang tempat kamera berangkat
  const F = SCENES[moving ? from : current];
  const r = (canvas.width / canvas.height) / (textures[0].size[0] / textures[0].size[1]);
  const focus = r < 1 ? [clamp((F.o[0] - F.fx * (1 - r)) / r), F.o[1]] : [F.o[0], clamp((F.o[1] - .5) * r + .5)];

  look[0] += (lookTarget[0] - look[0]) * (1 - Math.exp(-dt * 3));
  look[1] += (lookTarget[1] - look[1]) * (1 - Math.exp(-dt * 3));

  let imageA = TA;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TA.tex);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, TB.tex);
  if (CLIPS) {
    let c, n, dir = 1;
    if (moving) {
      c = Math.min(from, to); dir = to > from ? 1 : -1;
      n = Math.round((dir > 0 ? p : 1 - p) * (CLIPS.frames - 1));
    } else [c, n] = restFrame(current);
    around(c, n, dir);
    gl.activeTexture(gl.TEXTURE0);
    showFrame(c, n);
    if (shown >= 0) imageA = clipTex; else gl.bindTexture(gl.TEXTURE_2D, TA.tex);
    t = vel = push = 0;
  }
  gl.uniform2f(U.res, canvas.width, canvas.height);
  gl.uniform2fv(U.imgA, imageA.size); gl.uniform2fv(U.imgB, TB.size);
  gl.uniform4fv(U.door, A.door || [0, 0, 0, 0]);
  gl.uniform1f(U.k, A.k);
  gl.uniform2fv(U.origin, A.o);
  gl.uniform2fv(U.focus, focus);
  gl.uniform1f(U.fxA, fxA); gl.uniform1f(U.fxB, fxB);
  gl.uniform1f(U.t, t);
  gl.uniform1f(U.vel, vel);
  gl.uniform1f(U.climb, A.climb ? 1 : 0);
  gl.uniform1f(U.push, push);
  const l = A.lamps || [];
  gl.uniform4fv(U.lamp, [...(l[0] || [-9, -9]), ...(l[1] || [-9, -9])]);
  // lampu menyala bertahap setelah kamera tiba
  const on = moving ? 0 : Math.min(1, Math.max(0, (idle - .35) / 1.1));
  gl.uniform1f(U.glow, on * on * (3 - 2 * on));
  gl.uniform2fv(U.look, reduced || CLIPS ? [0, 0] : look);
  gl.uniform1f(U.time, now / 1000);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  measure(now, dt);
  requestAnimationFrame(frame);
}

// Mutu adaptif: kalau gerak tersendat, resolusi diturunkan setelah kamera berhenti.
let dprCap = 2, slow = 0, counted = 0, fpsFrames = 0, fpsAt = 0;
const meter = /[?&]fps=1/.test(location.search) ? document.body.appendChild(document.createElement('div')) : null;
if (meter) meter.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;padding:4px 8px;background:#000;color:#fff;font:12px monospace';
function measure(now, dt) {
  if (moving && frozen === null) { counted++; if (dt > .024) slow++; }
  else if (counted > 30) {
    if (slow / counted > .35 && dprCap > 1.25 && devicePixelRatio > 1.25) { dprCap -= .25; resize(); }
    counted = slow = 0;
  }
  if (meter && ++fpsFrames && now - fpsAt > 500) {
    meter.textContent = `${Math.round(fpsFrames * 1000 / (now - fpsAt))} fps · ${canvas.width}x${canvas.height}`;
    fpsFrames = 0; fpsAt = now;
  }
}

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, dprCap);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
}

/* ---------- halaman studio ---------- */
const page = $('#page');
const pageOpen = () => document.body.classList.contains('page-open');
function openPage(id) {
  const target = id ? document.getElementById(id) : null;
  const top = target ? target.offsetTop : 0;
  if (pageOpen()) page.scrollTo({ top, behavior: 'smooth' });
  else { page.scrollTop = top; document.body.classList.add('page-open'); }
  page.focus({ preventScroll: true });
}
const closePage = () => document.body.classList.remove('page-open');

// gestur yang datang di paruh kedua gerak disimpan satu, tidak ditumpuk
function nudge(dir) { if (moving && cam.x > .5 && to + dir >= 0 && to + dir <= LAST) queued = dir; }
function forward() { if (moving) nudge(1); else if (current === LAST) openPage(); else go(current + 1); }
function backward() { if (moving) nudge(-1); else go(current - 1); }

/* ---------- input: satu gerakan = satu ruang ---------- */
// Trackpad mengirim ratusan event dengan sisa momentum. Satu ruang per gestur:
// kunci sampai roda diam dulu, kecuali ada dorongan baru yang jelas lebih kuat.
let wheelSum = 0, locked = false, quiet, prevMag = 0, lockAt = 0, pageEdge = 0;
function lock() { locked = true; lockAt = performance.now(); wheelSum = 0; }

addEventListener('wheel', e => {
  if (!$('#menu').hidden) return;
  const dy = e.deltaY * (e.deltaMode === 1 ? 30 : 1);
  const mag = Math.abs(dy);
  clearTimeout(quiet);
  quiet = setTimeout(() => { locked = false; wheelSum = 0; prevMag = 0; }, 180);
  const fresh = mag > prevMag * 1.8 + 12 && performance.now() - lockAt > 900;
  prevMag = mag;

  if (pageOpen()) {
    // kembali ke tur hanya jika sudah di puncak halaman dan ditarik lagi
    if (page.scrollTop <= 0 && dy < 0 && (!locked || fresh)) {
      pageEdge += mag;
      if (pageEdge > 60) { closePage(); lock(); pageEdge = 0; }
    } else { pageEdge = 0; if (page.scrollTop > 0) lock(); }
    return;
  }
  e.preventDefault();
  if (locked && !fresh) return;
  if (moving && cam.x <= .5) return;
  wheelSum += dy;
  if (Math.abs(wheelSum) > 24) { wheelSum > 0 ? forward() : backward(); lock(); }
}, { passive: false });

let touch = null;
addEventListener('touchstart', e => { touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, top: page.scrollTop }; }, { passive: true });
addEventListener('touchend', e => {
  if (!touch || !$('#menu').hidden) return;
  const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
  const vertical = Math.abs(dy) > 45 && Math.abs(dy) > Math.abs(dx);
  if (vertical) {
    if (pageOpen()) { if (dy > 90 && touch.top <= 0) closePage(); }
    else dy < 0 ? forward() : backward();
  }
  touch = null;
}, { passive: true });

addEventListener('keydown', e => {
  if (e.key === 'Escape') { toggleMenu(false); closePage(); return; }
  if (pageOpen() || !$('#menu').hidden || e.target.closest?.('input,textarea,select')) return;
  if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return;
  if (['ArrowDown', 'PageDown', ' ', 'ArrowRight'].includes(e.key)) { e.preventDefault(); if (!e.repeat) forward(); }
  if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); if (!e.repeat) backward(); }
});

addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  lookTarget[0] = e.clientX / innerWidth - .5;
  lookTarget[1] = e.clientY / innerHeight - .5;
});

function toggleMenu(open) {
  $('#menu').hidden = !open;
  $('.menu-btn').setAttribute('aria-expanded', open);
}
$('.menu-btn').addEventListener('click', () => toggleMenu($('#menu').hidden));
$('#next').addEventListener('click', forward);
document.addEventListener('click', e => {
  const s = e.target.closest('[data-scene]'), p = e.target.closest('[data-page]');
  if (s) { toggleMenu(false); const wasPage = pageOpen(); closePage(); moving = false; go(+s.dataset.scene, wasPage); }
  if (p) { toggleMenu(false); openPage(p.dataset.page); }
});

$('#form').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const text = `Halo, saya ${f.get('nama')}. Tipe unit: ${f.get('tipe')}.\n${f.get('pesan')}`;
  if (CONTACT.whatsapp) window.open(`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  else if (CONTACT.email) location.href = `mailto:${CONTACT.email}?subject=Konsultasi%20interior&body=${encodeURIComponent(text)}`;
  else $('#status').textContent = 'Formulir belum aktif. Pesan belum terkirim.';
});

/* ---------- mulai ---------- */
const load = ({ img: i }) => new Promise((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => fail(new Error('Gagal memuat assets/s' + i + '.jpg'));
  img.src = window.PHOTOS?.[i] || `assets/s${i}.jpg`;
});

Promise.all(SCENES.map(load)).then(images => {
  setupGL();
  textures = compose(images).map(texture);
  if (CLIPS) { clipTex = texture(images[0]); around(0, 0, 1); }
  resize();
  addEventListener('resize', resize);
  arrived = last = performance.now();
  showCaption(0);
  $('#loader').classList.add('done');
  requestAnimationFrame(frame);
}).catch(err => {
  console.error(err);
  $('#loader').textContent = 'Tur tidak bisa dimuat. Jalankan lewat server lokal.';
});

// alat bantu pengecekan
window.tour = { go, show: cut, openPage, closePage, freeze(a, b, p) { moving = false; go(a, true); go(b); frozen = p; }, state: () => ({ current, moving, page: pageOpen() }) };
