/* Straßenbahn-Simulator Dresden – voller Spielbetrieb.
   Rechts gefahren, Signale, Engstellen mit Gegenverkehr, Fahrgäste, Weichen,
   Fahrplan, Sifa, Wetter, Nacht, Querverkehr, Baustellen, Rangieren, Karriere. */
(() => {
  'use strict';

  const cv = document.getElementById('view');
  const ctx = cv.getContext('2d');
  const $ = id => document.getElementById(id);
  const BUILD = (document.querySelector('meta[name="build"]') || {}).content || 'v0';

  const LAT0 = 51.0520, LON0 = 13.7370;
  const K0 = Math.cos(LAT0 * Math.PI / 180), M_LAT = 111320;
  const MOD_GAP = 0.65, TRAM_W = 2.65;
  const TRACK_OFF = 2.0;
  const STOP_WIN = 13;
  const DOOR_RATE = 2.4;
  const SIFA_MAX = 40;
  /* Kreuzungssteuerung: Vorrang der Bahn, Raeumzeit und Autogeometrie.
     reserveT/reservePad bestimmen, wie frueh Autos vor einer herannahenden
     Bahn Rot bekommen; tClear kommt je Kreuzung aus der Geometrie dazu. */
  const XC = {
    carReq: 70, clear: 3, reserveT: 9, reservePad: 12, reserveMargin: 0.8,
    stopPad: 1.8, exitPad: 1.2, laneOff: 1.0,
    railHalf: TRACK_OFF + TRAM_W / 2 + 0.35,
    carMaxLen: 6.2, carMaxWid: 2.2,
    brakeComf: 2.6, brakeHard: 8.0, accel: 2.0, accelRun: 3.2,
  };

  const WX = {
    sun: { grip: 1.00, label: 'SONNE' },
    rain: { grip: 0.78, label: 'REGEN' },
    snow: { grip: 0.62, label: 'SCHNEE' },
    leaf: { grip: 0.70, label: 'LAUB' },
    fog: { grip: 0.90, label: 'NEBEL' },
  };

  /* Wagen mit eigener Physik; der Tatra wird per Karriere freigeschaltet */
  const VEHICLES = [
    { name: 'NGT6DD', len: 28, sec: 2, accel: 1.95, brake: 2.75, vmax: 19.4, coast: 0.42 },
    { name: 'NGT D8DD', len: 33, sec: 3, accel: 1.72, brake: 2.45, vmax: 19.4, coast: 0.46 },
    { name: 'NGT DXDD', len: 38, sec: 3, accel: 1.55, brake: 2.30, vmax: 18.1, coast: 0.50 },
    { name: 'NGT D12DD', len: 45, sec: 4, accel: 1.38, brake: 2.10, vmax: 16.7, coast: 0.55 },
    { name: 'Tatra T4D', len: 29, sec: 2, accel: 1.62, brake: 2.48, vmax: 17.2, coast: 0.48, unlock: 3000 },
  ];
  /* Designs (Skins) für die eigene Bahn; Farbe der Dachpartie, Fenster,
     Zierstreifen und kleine Muster unterscheiden die Entwürfe. */
  const SKINS = [
    { id: 'dvb', name: 'DVB Gelb', sub: 'Der Klassiker: Gelb mit weißem Band', body: '#ffd21a', roof: '#ffe06a', win: '#1e2b38', stripe: '#f7f5ec', stripe2: '#e8b90c', trim: '#2a3a4a', dot: null, style: 'plain' },
    { id: 'linie', name: 'Linienfarbe', sub: 'Cremeweiß mit dem Band der Linie', body: '#f3eee1', roof: '#fffaf0', win: '#26323c', stripe: 'line', stripe2: '#d8d0bc', trim: '#3a4750', dot: null, style: 'plain' },
    { id: 'elfenbein', name: 'Elfenbein-Rot', sub: 'Klassischer Look in Elfenbein und Rot', body: '#f2e3bf', roof: '#fbf0d8', win: '#2a2c2a', stripe: '#c8392f', stripe2: '#8f2a22', trim: '#4a2a22', dot: null, style: 'ribs' },
    { id: 'elbflorenz', name: 'Elbflorenz', sub: 'Barockblau mit Gold', body: '#2f6fb8', roof: '#4a8bd6', win: '#16253a', stripe: '#f0d58a', stripe2: '#e8c53c', trim: '#1a3352', dot: '#ffe9a8', style: 'dots' },
    { id: 'nacht', name: 'Nachtlinie', sub: 'Dunkelblau mit Sternen', body: '#1d2b4f', roof: '#2c4378', win: '#0d1526', stripe: '#ffd21a', stripe2: '#6fa8ff', trim: '#111a2c', dot: '#fff3c4', style: 'stars' },
    { id: 'weihnacht', name: 'Weihnachtsbahn', sub: 'Rot mit Gold und Schneeflocken', body: '#b3262b', roof: '#d04a4f', win: '#2a1214', stripe: '#f5e6b8', stripe2: '#ffd24a', trim: '#5a1418', dot: '#ffffff', style: 'snow' },
    { id: 'silber', name: 'Silberpfeil', sub: 'Silber mit blauem Band', body: '#c6d0d6', roof: '#e8eef1', win: '#243039', stripe: '#2f7fd0', stripe2: '#eef4f8', trim: '#3a4750', dot: null, style: 'plain' },
    { id: 'elbtal', name: 'Elbtal Grün', sub: 'Grün wie der Große Garten', body: '#3f8f55', roof: '#5cb173', win: '#16261c', stripe: '#f2e7b8', stripe2: '#ffd21a', trim: '#204a2e', dot: '#c9f0a8', style: 'dots' },
  ];
  const skinById = (id) => SKINS.find(s => s.id === id) || SKINS[0];
  const playerSkin = () => skinById(SET.skin);
  const CAR_COLS = ['#c8453a', '#3f6fb0', '#d8d8d8', '#4a8a4f', '#c9a227', '#7a5b8f', '#2f3a45', '#e6e2d8'];
  const veh = () => VEHICLES[S.veh];
  const tlen = () => veh().len * (SET.double ? 2 : 1) + (SET.double ? MOD_GAP : 0);
  const carLen = () => { const n = veh().sec; return (veh().len - MOD_GAP * (n - 1)) / n; };
  function carCenterS(i) { const L = carLen(); return S.s - (i * (L + MOD_GAP) + L / 2); }
  function carOnPlatform(i, st) {
    if (!st) return true;
    const c = carCenterS(i);
    return c >= st.s - st.plat && c <= st.s + 12;
  }
  function syncCars() {
    const n = veh().sec;
    S.car = new Array(n).fill(0);
    S.carT = new Array(n).fill(0);
    S.carPen = new Array(n).fill(false);
    S.doors = 0; S.doorTarget = 0;
  }
  function anyOpenCarOnPlatform(st) {
    for (let i = 0; i < S.car.length; i++) if (S.car[i] > 0.9 && carOnPlatform(i, st)) return true;
    return false;
  }

  /* --------------------------------------------------- Einstellungen */
  const DEF_SET = { weather: 'sun', night: false, double: false, cam: 0, voice: false, sfx: true, sifa: true, skin: 'dvb', event: 'auto', dir: 1 };
  let SET = { ...DEF_SET };
  try { Object.assign(SET, JSON.parse(localStorage.getItem('tramdd.set') || '{}')); } catch (e) {}
  if (!SKINS.some(s => s.id === SET.skin)) SET.skin = 'dvb';
  if (!['auto', 'off', 'stadion', 'markt'].includes(SET.event)) SET.event = 'auto';
  if (SET.dir !== 1 && SET.dir !== -1) SET.dir = 1;
  function saveSet() {
    /* Waehrend einer Geschichte duerfen Wetter, Nacht und Doppeltraktion
       nicht aus dem Kapitel in die freie Fahrt ueberschwappen. Kamera und
       Ansagen bleiben persoenliche Einstellungen. */
    let out = SET;
    if (setBackup) out = { ...SET, weather: setBackup.weather, night: setBackup.night, double: setBackup.double };
    try { localStorage.setItem('tramdd.set', JSON.stringify(out)); } catch (e) {}
  }

  let CAREER = { points: 0, trips: 0, best: {} };
  try { Object.assign(CAREER, JSON.parse(localStorage.getItem('tramdd.career') || '{}')); } catch (e) {}
  function saveCareer() { try { localStorage.setItem('tramdd.career', JSON.stringify(CAREER)); } catch (e) {} }
  const level = () => 1 + Math.floor(CAREER.points / 2500);

  /* Interne Auflösung: 192x108 bleibt der Maßstab (K=1). K steigt je nach
     Bildschirmgröße auf 2 bis 3, damit die Kanten feiner werden, aber die
     Pixelstruktur (image-rendering: pixelated) erhalten bleibt. */
  let W = 384, H = 216, K = 2;
  let LINES = null, line = null, map = null;
  let segs = [], total = 0, lineCol = '#48c06d';
  let loading = false;

  const S = {
    s: 40, v: 0, doors: 0, doorTarget: 0, served: new Set(), score: 0, t: 0, veh: 0,
    started: false, paused: false, finished: false, zoom: 23, camAng: 0,
    lineId: '1', dir: 1, missT: 0, pax: 0, fines: 0, prevS: 40, contactCd: 0,
    inc: null, doorFault: 0, signalFail: 0, boardT: 0, alightT: 0, alight: 0, board: 0,
    boardStop: null, msgT: 0, flavorT: 30, mood: 70, sifa: SIFA_MAX, sifaDead: false,
    sand: 0, sandCd: 0, lat: 0, shunt: null, decide: null, ctx: null, rampDown: false,
    crossT: 8, prio: 0, doorChime: 0,
    mot: 40, motMax: 40, motCut: false, motWarnT: 0, motTrips: 0, carHitT: 0,
    car: [], carT: [], carPen: [], walkers: [], tut: null,
    story: null, planBase: null, ann: null, spotted: new Set(), lmQueue: [], lmCur: null, lmT: 0, lmGap: 0,
    conn: null, connHeld: 0, connMissed: 0, eventServed: 0, tasks: [],
    stats: { bells: 0, sand: 0, conn: 0, late: 0, missed: 0, badDoors: 0, reds: 0 },
    depotRun: false, depotWarnT: 0, abgeruestet: false, finalIdleT: 0, finalHinted: false,
  };
  const keys = new Set();
  const LEV = { val: 0, thr: 0, brk: 0 };

  let items = [], grid = new Map();
  const GC = 100;

  let stops = [], signals = [], switches = [], narrows = [], sites = [], oncoming = [], ai = [], incidents = [];
  let crossers = [], streetCars = [], roadPaths = [], crossings = [];
  let bedSegs = [], railSegs = [], mapPts = [], bounds = null;
  let landmarks = [], landmarksNear = [], streetLamps = [];
  let greenery = [], parkedCars = [], ambientWalkers = [];
  let lineEvent = null;

  /* ---------------------------------------------------------------- Zufall */
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];

  /* ---------------------------------------------------------------- Welt */
  const toXY = (lat, lon) => [(lon - LON0) * M_LAT * K0, (LAT0 - lat) * M_LAT];
  const rightOf = (ang) => [-Math.sin(ang), Math.cos(ang)];

  function clearWorld() {
    segs = []; total = 0; items = []; grid = new Map();
    stops = []; signals = []; switches = []; narrows = []; sites = [];
    oncoming = []; ai = []; incidents = []; crossers = []; bedSegs = []; railSegs = [];
    streetCars = []; roadPaths = []; crossings = []; S.walkers = [];
    landmarksNear = []; streetLamps = []; greenery = []; parkedCars = []; ambientWalkers = [];
    mapPts = []; bounds = null; S.lat = 0; S.shunt = null; S.conn = null;
    lineEvent = null;
  }

  /* Andrang durch Veranstaltungen: Heimspiel am Stadion oder Markt in der Altstadt. */
  const EVENTS = {
    stadion: { label: 'STADION', title: 'Heimspiel im Rudolf-Harbig-Stadion', mult: 3, add: 4 },
    markt: { label: 'MARKT', title: 'Markt in der Altstadt', mult: 2, add: 3 },
  };
  function computeEvent() {
    const mode = SET.event || 'auto';
    if (mode === 'off') return null;
    const inner = st => !st.skip && st.idx > 0 && st.idx < stops.length - 1;
    /* Kandidaten in kanonischer Streckenordnung wählen, damit Hin- und
       Rückrichtung dieselben Halte bekommen. */
    const markt = stops.filter(st => inner(st) &&
      /Altmarkt|Postplatz|Pirnaischer Platz|Neustädter Markt|Theaterplatz/i.test(st.name))
      .sort((a, b) => (a.canonS != null ? a.canonS : a.s) - (b.canonS != null ? b.canonS : b.s))
      .slice(0, 3);
    const slm = landmarks.find(l => l.id === 'rudolf_harbig_stadion');
    let stad = [];
    if (slm) {
      stad = stops.filter(inner)
        .map(st => { const p = sample(st.s); return { st, d: Math.hypot(p.x - slm.x, p.y - slm.y) }; })
        .filter(o => o.d <= 950).sort((a, b) => a.d - b.d).slice(0, 2).map(o => o.st);
    }
    let kind = null;
    if (mode === 'stadion') kind = 'stadion';
    else if (mode === 'markt') kind = 'markt';
    else {
      const rng = mulberry32(hashStr(S.lineId + '|event'));
      kind = stad.length && rng() < 0.62 ? 'stadion' : markt.length ? 'markt' : stad.length ? 'stadion' : null;
    }
    if (!kind) return null;
    const idxs = new Set((kind === 'stadion' ? stad : markt).map(st => st.idx));
    if (!idxs.size) return null;
    return { kind, label: EVENTS[kind].label, title: EVENTS[kind].title, mult: EVENTS[kind].mult, add: EVENTS[kind].add, idxs, count: idxs.size };
  }
  function applyEvent(enabled = !S.story) {
    const ev = enabled ? computeEvent() : null;
    lineEvent = ev;
    for (const st of stops) {
      const on = !!ev && ev.idxs.has(st.idx);
      st.event = on ? ev.kind : null;
      const bw = st.baseWait != null ? st.baseWait : st.wait0;
      st.wait0 = st.skip ? 0 : on ? Math.max(ev.kind === 'stadion' ? 8 : 7, Math.round(bw * ev.mult) + ev.add) : bw;
      st.extra = (st.baseExtra != null ? st.baseExtra : st.extra) + (on ? 2 : 0);
    }
  }

  function buildPath(chain) {
    let s = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 1; i < chain.length; i++) {
      const [ax, ay] = toXY(chain[i - 1][0], chain[i - 1][1]);
      const [bx, by] = toXY(chain[i][0], chain[i][1]);
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.05) continue;
      segs.push({ x0: ax, y0: ay, x1: bx, y1: by, len, s0: s, ang: Math.atan2(by - ay, bx - ax) });
      if (ax < x0) x0 = ax; if (ax > x1) x1 = ax;
      if (ay < y0) y0 = ay; if (ay > y1) y1 = ay;
      s += len;
    }
    total = s;
    bounds = { x0, y0, x1, y1 };
    mapPts = [];
    for (let i = 0; i < segs.length; i += 5) mapPts.push(segs[i].x0, segs[i].y0);
    const last = segs[segs.length - 1];
    if (last) mapPts.push(last.x1, last.y1);
  }

  function sample(s) {
    s = Math.max(0, Math.min(total, s));
    let lo = 0, hi = segs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (segs[mid].s0 + segs[mid].len < s) lo = mid + 1; else hi = mid;
    }
    const g = segs[lo];
    const f = Math.max(0, Math.min(1, (s - g.s0) / g.len));
    return { x: g.x0 + (g.x1 - g.x0) * f, y: g.y0 + (g.y1 - g.y0) * f, ang: g.ang };
  }

  function narrowFactor(s) {
    let f = 1;
    for (const nz of narrows) {
      if (s > nz.s0 - 16 && s < nz.s1 + 16) {
        /* 0 = eingleisig, 1 = zweigleisig: ausserhalb der Rampe 1, im Abschnitt 0 */
        const a = Math.min(1, Math.max(0, (s - (nz.s0 - 16)) / 16));
        const b = Math.min(1, Math.max(0, ((nz.s1 + 16) - s) / 16));
        f = Math.min(f, 1 - Math.min(a, b));
      }
    }
    return f;
  }

  function offsetPoint(s, d) {
    const p = sample(s);
    const r = rightOf(p.ang);
    return { x: p.x + r[0] * d, y: p.y + r[1] * d, ang: p.ang };
  }

  /* Projiziert einen Punkt auf die Gleisachse in der Naehe von sCenter.
     Liefert Position, seitlichen Abstand (positiv rechts) und Abstand. */
  function trackNear(x, y, sCenter, range) {
    let best = null;
    for (const sg of segs) {
      if (sg.s0 + sg.len < sCenter - range || sg.s0 > sCenter + range) continue;
      const dx = sg.x1 - sg.x0, dy = sg.y1 - sg.y0;
      const t = Math.max(0, Math.min(1, ((x - sg.x0) * dx + (y - sg.y0) * dy) / (dx * dx + dy * dy)));
      const px = sg.x0 + dx * t, py = sg.y0 + dy * t;
      const off = (x - px) * -Math.sin(sg.ang) + (y - py) * Math.cos(sg.ang);
      const d = Math.hypot(x - px, y - py);
      if (!best || d < best.d) best = { s: sg.s0 + sg.len * t, off, d, x: px, y: py, ang: sg.ang };
    }
    return best;
  }
  /* Wie trackNear, aber nur fuer Punkte, die wirklich am Gleis liegen.
     Sonst liefert trackNear an einem Fensterrand einen weit entfernten
     Punkt mit zufaellig kleinem off (z. B. Parallelstrasse 60 m neben
     dem Gleis) und Autos wuerden Geisterunfaelle ausloesen. */
  function trackNearRail(x, y, sCenter, range) {
    const tp = trackNear(x, y, sCenter, range);
    if (!tp) return null;
    if (tp.d > 9 || tp.d - Math.abs(tp.off) > 0.75) return null;
    return tp;
  }
  /* Querlage der Fahrbahn des Zuges an Gleisstelle s: auf zweigleisigen
     Abschnitten das rechte Gleis, auf eingleisigen die Gleismitte (plus
     Rangierversatz). Autos, Querverkehr und Hinweise muessen dieselbe
     Spur benutzen wie die gezeichnete Bahn. */
  function tramOff(s) {
    return TRACK_OFF * narrowFactor(s) + S.lat;
  }

  function pointInPoly(x, y, p) {
    let c = false;
    const n = p.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1];
      if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi) c = !c;
    }
    return c;
  }
  /* Beleuchtete Fenster fuer die Nacht: ein bis zwei Punkte je Gebaeude,
     deterministisch aus der Polygonlage, nur innerhalb des Grundrisses. */
  function addWindows(it) {
    const p = it.p;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let k = 0; k < p.length; k += 2) {
      if (p[k] < x0) x0 = p[k]; if (p[k] > x1) x1 = p[k];
      if (p[k + 1] < y0) y0 = p[k + 1]; if (p[k + 1] > y1) y1 = p[k + 1];
    }
    const w = x1 - x0, h = y1 - y0;
    if (w < 4.5 || h < 4.5) return;
    let seed = (Math.abs(Math.round(x0 * 3.1 + y0 * 7.7)) * 2654435761) >>> 0;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const out = [];
    const want = rnd() < 0.7 ? 1 + (rnd() < 0.45 ? 1 : 0) : 0;
    for (let n = 0; n < 12 && out.length < want; n++) {
      const x = x0 + w * (0.14 + 0.72 * rnd()), y = y0 + h * (0.14 + 0.72 * rnd());
      if (out.some(q => Math.hypot(q[0] - x, q[1] - y) < 2.6)) continue;
      if (pointInPoly(x, y, p)) out.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10, rnd() < 0.38 ? 1 : 0]);
    }
    if (out.length) it.win = out;
  }

  function hash2(x, y) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function polyArea(p) {
    let a = 0;
    for (let i = 0, n = p.length / 2; i < n; i++) {
      const j = (i + 1) % n;
      a += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1];
    }
    return Math.abs(a) / 2;
  }
  /* Liegt (x, y) in einem Gebaeude? Nutzt den Item-Raster mit den
     vorberechneten Huellkaesten; nur die 3x3-Nachbarzellen werden geprueft. */
  function inBuildingAt(x, y) {
    const cx = Math.floor(x / GC), cy = Math.floor(y / GC);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const list = grid.get((cx + dx) + ',' + (cy + dy));
        if (!list) continue;
        for (const i of list) {
          const it = items[i];
          if (it.k !== 'b' || !it.bb) continue;
          const b = it.bb;
          if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
          if (pointInPoly(x, y, it.p)) return true;
        }
      }
    return false;
  }

  function indexItems() {
    const add = (it) => {
      const i = items.push(it) - 1;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const p = it.p;
      for (let k = 0; k < p.length; k += 2) {
        if (p[k] < x0) x0 = p[k];
        if (p[k] > x1) x1 = p[k];
        if (p[k + 1] < y0) y0 = p[k + 1];
        if (p[k + 1] > y1) y1 = p[k + 1];
      }
      it.bb = [x0, y0, x1, y1];
      for (let cx = Math.floor(x0 / GC); cx <= Math.floor(x1 / GC); cx++)
        for (let cy = Math.floor(y0 / GC); cy <= Math.floor(y1 / GC); cy++) {
          const key = cx + ',' + cy;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(i);
        }
    };
    for (const p of map.layers.green) add({ k: 'g', p });
    for (const p of map.layers.water) add({ k: 'w', p });
    /* Dachfarben: Sandstein, Ziegel, Schiefer und Blech */
    const BROOF = [
      ['#f6d8a8', '#fbe5c0', '#8a6038', '#d9b27f'],
      ['#efc191', '#f7d3ad', '#7c5333', '#cf9a6b'],
      ['#f9e4bc', '#fff0d4', '#8d6a44', '#dcbc8e'],
      ['#e7b58c', '#f2c8a6', '#77502f', '#c79470'],
      ['#f2cba2', '#f9dcbb', '#835b38', '#d4aa80'],
      ['#dfae85', '#ecc39e', '#6f4a2c', '#bf8f6a'],
      ['#d7dde0', '#e8edef', '#6c7880', '#aab4ba'],
      ['#cbd5d9', '#dde6e9', '#64717a', '#a0acb2'],
    ];
    for (const p of map.layers.buildings) {
      let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9, cx = 0, cy = 0;
      const n = p.length / 2;
      for (let k = 0; k < p.length; k += 2) {
        if (p[k] < bx0) bx0 = p[k]; if (p[k] > bx1) bx1 = p[k];
        if (p[k + 1] < by0) by0 = p[k + 1]; if (p[k + 1] > by1) by1 = p[k + 1];
        cx += p[k]; cy += p[k + 1];
      }
      cx /= n; cy /= n;
      const pal = BROOF[Math.floor(hash2(Math.round(cx * 0.7), Math.round(cy * 1.3)) * BROOF.length) % BROOF.length];
      const it = {
        k: 'b', p, col: pal[0], roof: pal[1], edge: pal[2], ridge: pal[3],
        cx, cy, bw: bx1 - bx0, bh: by1 - by0,
        big: Math.max(bx1 - bx0, by1 - by0) >= 6.5 && (bx1 - bx0) * (by1 - by0) >= 80,
        rstyle: Math.floor(hash2(Math.round(cx * 3), Math.round(cy * 5)) * 3),
      };
      addWindows(it);
      add(it);
    }
    for (const r of map.layers.roads) add({ k: 'r', p: r.p, c: r.w, t: r.c });
    for (const p of map.layers.trees) add({ k: 't', p });
  }

  /* --------------------------------------------------- Streckenausstattung */
  function buildWorld() {
    const rng = mulberry32(hashStr(S.lineId));
    const ids = Object.keys(LINES);
    const startS = line.start || 40;

    stops = line.stops.map((st, i) => ({
      s: st.s, canonS: st.s, name: st.name, wait0: 1 + Math.floor(rng() * 5),
      stepFree: rng() < 0.68, plat: 24 + Math.round(rng() * 22),
      skip: false, served: false, missed: false, wait: 0, idx: i,
      event: null, connLine: null, connWait: 0, connAsked: false,
    }));
    for (const st of stops) { st.wait = st.wait0; st.baseWait = st.wait0; }
    stops.forEach((st, i) => {
      st.plan = Math.max(0, (st.s - startS) / 8.2 + i * 14);
      /* Deko am Bahnsteig: Fahrgastaufkommen, Poster, Radbuegel */
      const h2 = mulberry32(hashStr(S.lineId + '|' + st.name + '|' + st.s));
      st.extra = 1 + Math.floor(h2() * 3);
      st.walkSeed = h2() * 6.283;
      st.poster = Math.floor(h2() * 4);
      st.bike = h2() < 0.65;
      st.baseExtra = st.extra;
    });

    /* Echte eingleisige Abschnitte aus den OSM-Gleisen (line.single) */
    for (const [a, b] of (line.single || [])) {
      const s0 = Math.max(80, Math.round(a)), s1 = Math.min(total - 60, Math.round(b));
      if (s1 - s0 < 120) continue;
      narrows.push({ s0, s1, kind: 'single', waited: false, cleared: false, warned: false });
    }
    const inNarrow = (s, pad) => narrows.some(nz => s > nz.s0 - pad && s < nz.s1 + pad);

    /* Zusätzlich eine Baustellen-Engstelle als Zwischenfall */
    let nzS = 1600 + rng() * 900;
    for (let tries = 0; tries < 10 && nzS < total - 700; tries++) {
      const len = 110 + rng() * 70;
      if (inNarrow(nzS, 300) || inNarrow(nzS + len, 300) ||
        stops.some(st => st.s > nzS - 40 && st.s < nzS + len + 40)) {
        nzS += 900 + rng() * 800;
        continue;
      }
      narrows.push({ s0: nzS, s1: nzS + len, kind: 'bau', waited: false, cleared: false, warned: false });
      break;
    }

    let swS = 620 + rng() * 320;
    while (swS < total - 300) {
      if (!stops.some(st => Math.abs(st.s - swS) < 34) && !inNarrow(swS, 50)) {
        const req = rng() < 0.5 ? 'L' : 'R';
        const set = rng() < 0.5 ? 'L' : 'R';
        switches.push({ s: swS, req, set, set0: set, scored: false, penalized: false });
      }
      swS += 880 + rng() * 680;
    }
    if (!switches.length) switches.push({ s: Math.min(900, total * 0.4), req: 'L', set: 'R', set0: 'R', scored: false });

    /* Baustellen: sperren einen Halt, ohne Tempolimit */
    for (let i = 0; i < 2; i++) {
      const cand = stops.filter(st => st.idx > 1 && st.idx < stops.length - 2 &&
        !sites.some(si => Math.abs(si.s0 - st.s) < 300));
      if (!cand.length) break;
      const st = pick(cand, rng());
      st.skip = true;
      st.wait = 0;
      sites.push({ s0: st.s - 60, s1: st.s + 60, skip: st.name });
    }
    for (const st of stops) st.skip0 = st.skip;

    const onCount = Math.max(6, Math.min(18, Math.round(total / 1300)));
    for (let i = 0; i < onCount; i++) {
      const v = VEHICLES[Math.floor(rng() * 4)];
      const lid = pick(ids, rng());
      let os = 120 + rng() * (total - 240);
      for (let k = 0; k < 8 && narrows.some(nz => os > nz.s0 - 60 && os < nz.s1 + 60); k++) {
        os = 120 + rng() * (total - 240);
      }
      oncoming.push({
        s: os, v: 7 + rng() * 3.6,
        color: LINES[lid] ? LINES[lid].color : '#c8c8c8', num: lid,
        len: v.len, sec: v.sec, vmax: 9 + rng() * 2,
      });
    }

    ai = [];
    for (let i = 0; i < 2; i++) {
      const v = VEHICLES[Math.floor(rng() * 4)];
      const lid = pick(ids, rng());
      ai.push({
        s: startS + 230 + i * 420 + rng() * 120, v: 6 + rng() * 3,
        len: v.len, sec: v.sec, vmax: 16 + rng() * 3,
        color: LINES[lid] ? LINES[lid].color : '#cfd8dc', num: lid,
      });
    }

    let incS = 1600 + rng() * 700;
    while (incS < total - 400) {
      const r = rng();
      const kind = r < 0.26 ? 'brake' : r < 0.38 ? 'block' : r < 0.52 ? 'text'
        : r < 0.68 ? 'door' : r < 0.84 ? 'signal' : 'choice';
      incidents.push({ s: incS, kind, done: false });
      incS += 2000 + rng() * 1600;
    }
    if (!incidents.some(i => i.kind === 'choice') && incidents.length) {
      incidents[Math.floor(incidents.length / 2)].kind = 'choice';
    }

    /* Anschlusssicherung: Halte mit Umstieg bekommen gelegentlich einen Anschlussauftrag */
    const tf = stops.filter(st => !st.skip && st.idx > 0 && st.idx < stops.length - 2 &&
      linesAtStop(st.name).some(id => id !== String(S.lineId)));
    for (const st of tf) { st.connLine = null; st.connWait = 0; st.connAsked = false; }
    const crng = mulberry32(hashStr(S.lineId + '|conn'));
    let lastConnS = -1e9, connN = 0;
    for (const st of tf) {
      if (connN >= 3) break;
      if (connN > 0 && st.s - lastConnS < 2200) continue;
      if (connN > 0 && crng() > 0.78) continue;
      const others = linesAtStop(st.name).filter(id => id !== String(S.lineId)).sort((a, b) => +a - +b);
      st.connLine = pick(others, crng());
      st.connWait = 8 + Math.round(crng() * 7);
      connN++;
      lastConnS = st.s;
    }
    if (tf.length && connN === 0) {
      const st = tf[Math.floor(tf.length / 2)];
      const others = linesAtStop(st.name).filter(id => id !== String(S.lineId));
      st.connLine = pick(others, hashStr(st.name) / 4294967296);
      st.connWait = 10;
    }

    applyEvent();
    for (const st of stops) st.wait = st.wait0;
  }

  /* Die Welt wird in kanonischer Hinrichtung gebaut. Für die Rückfahrt
     werden alle streckenbezogenen Daten gespiegelt, damit Halte,
     Baustellen, Anschlüsse, Andrang, Weichen und Zwischenfälle dieselben
     bleiben und nur die Fahrtrichtung wechselt. */
  function mirrorWorld(meta) {
    segs = [];
    buildPath(meta.chain.slice().reverse());
    for (const st of stops) st.s = Math.max(0, Math.min(total, total - st.s));
    stops.sort((a, b) => a.s - b.s);
    sites.forEach(si => {
      const a = total - si.s1, b = total - si.s0;
      si.s0 = Math.max(0, a); si.s1 = Math.min(total, b);
    });
    sites.sort((a, b) => a.s0 - b.s0);
    narrows.forEach(nz => { const a = total - nz.s1, b = total - nz.s0; nz.s0 = a; nz.s1 = b; });
    narrows.sort((a, b) => a.s0 - b.s0);
    switches.forEach(sw => { sw.s = total - sw.s; });
    switches.sort((a, b) => a.s - b.s);
    incidents.forEach(inc => { inc.s = total - inc.s; });
    incidents.sort((a, b) => a.s - b.s);
    oncoming.forEach(o => { o.s = Math.max(120, Math.min(total - 120, total - o.s)); });
    const startS = Math.max(40, Math.min(total - 120, (stops[0] ? stops[0].s : 0) + 40));
    ai.forEach((a, i) => { a.s = Math.min(total - 100, startS + 230 + i * 420); });
    stops.forEach((st, i) => {
      st.idx = i;
      st.plan = Math.max(0, (st.s - startS) / 8.2 + i * 14);
    });
    const { chain: _chain, ...rest } = meta;
    line = {
      ...rest, stops, start: startS,
      single: narrows.filter(nz => nz.kind === 'single').map(nz => [nz.s0, nz.s1]),
    };
    applyEvent(!S.story);
    for (const st of stops) st.wait = st.skip ? 0 : st.wait0;
  }

  function buildTracks() {
    bedSegs = []; railSegs = [];
    const STEP = 5;
    for (const base of [TRACK_OFF, -TRACK_OFF]) {
      let prev = null;
      for (let s = 0; s <= total + STEP; s += STEP) {
        const q = sample(Math.min(total, s));
        const o = base * narrowFactor(s);
        const r = rightOf(q.ang);
        const cur = { s: Math.min(total, s), x: q.x + r[0] * o, y: q.y + r[1] * o, ang: q.ang };
        if (prev) bedSegs.push({ s0: prev.s, s1: cur.s, x0: prev.x, y0: prev.y, x1: cur.x, y1: cur.y });
        prev = cur;
      }
    }
    for (const b of bedSegs) {
      const ang = Math.atan2(b.y1 - b.y0, b.x1 - b.x0);
      const r = rightOf(ang);
      for (const d of [-0.55, 0.55]) {
        railSegs.push({
          s0: b.s0, x0: b.x0 + r[0] * d, y0: b.y0 + r[1] * d,
          x1: b.x1 + r[0] * d, y1: b.y1 + r[1] * d,
        });
      }
    }
  }

  /* Straßenverkehr auf den OSM-Straßen links und rechts der Strecke */
  function roadInfo(p) {
    const pts = [];
    let len = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = p[i], y0 = p[i + 1], x1 = p[i + 2], y1 = p[i + 3];
      const l = Math.hypot(x1 - x0, y1 - y0);
      if (l < 0.5) continue;
      pts.push({ x0, y0, x1, y1, l, s0: len });
      len += l;
    }
    return { pts, len };
  }
  function buildStreetTraffic() {
    streetCars = []; roadPaths = [];
    const isPath = t => t === 'footway' || t === 'path' || t === 'steps' ||
      t === 'bridleway' || t === 'cycleway' || t === 'track';
    for (const it of items) {
      if (it.k !== 'r' || isPath(it.t) || (it.c || 0) < 2.2) continue;
      const info = roadInfo(it.p);
      if (info.len > 26) roadPaths.push({ pts: info.pts, len: info.len, c: it.c || 0, t: it.t || '' });
    }
    /* Strassen, die den Gleisbereich beruehren koennten, werden erst nach
       dem Kreuzungsbau geprueft und notfalls gesperrt (siehe buildCrossings).
       Autos werden erst danach gesetzt (siehe seedStreetCars). */
  }
  function streetPoint(path, d) {
    d = Math.max(0, Math.min(path.len - 0.01, d));
    let lo = 0, hi = path.pts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (path.pts[mid].s0 + path.pts[mid].l < d) lo = mid + 1; else hi = mid;
    }
    const g = path.pts[lo];
    const f = Math.max(0, Math.min(1, (d - g.s0) / g.l));
    return { x: g.x0 + (g.x1 - g.x0) * f, y: g.y0 + (g.y1 - g.y0) * f, ang: Math.atan2(g.y1 - g.y0, g.x1 - g.x0) };
  }
  function spawnStreetCar() {
    if (!roadPaths.length) return;
    let spot = freeRoadSpot(60, 320);
    if (!spot) {
      for (let n = 0; n < 10; n++) {
        const path = roadPaths[Math.floor(Math.random() * roadPaths.length)];
        const d = 6 + Math.random() * Math.max(1, path.len - 12);
        if (!carNear(path, d, 9) && !crossingAt(path, d)) { spot = { path, d }; break; }
      }
    }
    if (!spot) return;
    const path = spot.path;
    const d = spot.d;
    const slow = SET.weather === 'snow' ? 0.72 : SET.weather === 'rain' ? 0.86 : 1;
    const vmax = (4.6 + Math.random() * 4.4) * slow * (SET.night ? 0.9 : 1);
    streetCars.push({
      path, d, dir: Math.random() < 0.5 ? 1 : -1,
      v: vmax * (0.45 + Math.random() * 0.55), vmax,
      len: 3.8 + Math.random() * 2.2, wid: 1.8 + Math.random() * 0.4,
      color: ['#c8453a', '#3f6fb0', '#d8d8d8', '#4a8a4f', '#c9a227', '#7a5b8f'][Math.floor(Math.random() * 6)],
      hitCd: 0, warned: false, evade: 0, blockT: 0, gap: Infinity, lead: null,
    });
  }
  /* Querstraßen: Querverkehr quert nur dort, wo wirklich eine Straße über das Gleis führt */
  /* Naechster Punkt zweier Strecken (Schnitt oder naechste Annaeherung). */
  function segmentApproach(ax, ay, bx, by, cx, cy, dx, dy) {
    const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) > 1e-9) {
      const qx = cx - ax, qy = cy - ay;
      const t = (qx * sy - qy * sx) / den;
      const u = (qx * ry - qy * rx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { d: 0, t, u, hit: true };
    }
    const proj = (px, py, x0, y0, x1, y1) => {
      const vx = x1 - x0, vy = y1 - y0;
      const q = Math.max(0, Math.min(1, ((px - x0) * vx + (py - y0) * vy) / (vx * vx + vy * vy || 1)));
      return { q, d: Math.hypot(x0 + vx * q - px, y0 + vy * q - py) };
    };
    let best = { d: Infinity, t: 0, u: 0 };
    for (const [u, px, py] of [[0, cx, cy], [1, dx, dy]]) {
      const p = proj(px, py, ax, ay, bx, by);
      if (p.d < best.d) best = { d: p.d, t: p.q, u };
    }
    for (const [t, px, py] of [[0, ax, ay], [1, bx, by]]) {
      const p = proj(px, py, cx, cy, dx, dy);
      if (p.d < best.d) best = { d: p.d, t, u: p.q };
    }
    return { ...best, hit: false };
  }
  /* Naechster Gleispunkt zu einem beliebigen Punkt (fuer die Pruefung, ob
     eine Strasse dem Gleis zu nahe kommt). Liefert Versatz und Gleiswinkel. */
  function nearestTrackPoint(x, y, R) {
    let best = null;
    for (const sg of segs) {
      if (x < Math.min(sg.x0, sg.x1) - R || x > Math.max(sg.x0, sg.x1) + R ||
          y < Math.min(sg.y0, sg.y1) - R || y > Math.max(sg.y0, sg.y1) + R) continue;
      const dx = sg.x1 - sg.x0, dy = sg.y1 - sg.y0;
      const t = Math.max(0, Math.min(1, ((x - sg.x0) * dx + (y - sg.y0) * dy) / (dx * dx + dy * dy || 1)));
      const px = sg.x0 + dx * t, py = sg.y0 + dy * t;
      const dist = Math.hypot(x - px, y - py);
      if (dist > R || (best && dist >= best.dist)) continue;
      const off = (x - px) * -Math.sin(sg.ang) + (y - py) * Math.cos(sg.ang);
      best = { dist, off, ang: sg.ang, s: sg.s0 + sg.len * t };
    }
    return best;
  }
  /* Ragt die Karosserie des groessten Autos (6,2 x 2,2 m) in den
     Gleisbereich, wenn es auf Spur dir bei Strassenkoordinate d steht?
     Eine Geometrie fuer Sicherung, Haltelinien und Abstandslogik. */
  function carConflictAt(path, d, dir) {
    const p = streetPoint(path, d);
    const lane = dir * XC.laneOff;
    const x = p.x - Math.sin(p.ang) * lane;
    const y = p.y + Math.cos(p.ang) * lane;
    const R = XC.railHalf + (XC.carMaxLen + XC.carMaxWid) / 2 + 0.2;
    const tp = nearestTrackPoint(x, y, R);
    if (!tp) return false;
    const rel = p.ang - tp.ang;
    const halfLat = (XC.carMaxLen / 2) * Math.abs(Math.sin(rel)) +
                    (XC.carMaxWid / 2) * Math.abs(Math.cos(rel));
    return Math.abs(tp.off) - halfLat < XC.railHalf + 0.05;
  }
  function buildCrossings() {
    crossings = [];
    const MAJOR_ROADS = new Set(['trunk', 'primary', 'secondary', 'tertiary']);
    const cell = 45, g = new Map();
    segs.forEach((sg, i) => {
      const x0 = Math.floor(Math.min(sg.x0, sg.x1) / cell), x1 = Math.floor(Math.max(sg.x0, sg.x1) / cell);
      const y0 = Math.floor(Math.min(sg.y0, sg.y1) / cell), y1 = Math.floor(Math.max(sg.y0, sg.y1) / cell);
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const key = cx + ',' + cy;
        if (!g.has(key)) g.set(key, []);
        g.get(key).push(i);
      }
    });
    /* Streckenweise Naeherung statt 6-m-Abtastung: echte Schnitte und
       Kreuzungen mit einem kleinen OSM-Versatz werden gefunden, reine
       Strassenenden am Gleis aber aussortiert. Auch flache echte Schnitte
       zaehlen, damit keine Strasse ungesichert ueber das Gleis fuehrt.
       Die Zellenabfrage haelt den Aufwand klein. */
    const hits = [], badRoads = new Set();
    for (const path of roadPaths) {
      for (const rp of path.pts) {
        if (rp.l < 3) continue;
        const roadAng = Math.atan2(rp.y1 - rp.y0, rp.x1 - rp.x0);
        const cx0 = Math.floor(Math.min(rp.x0, rp.x1) / cell);
        const cx1 = Math.floor(Math.max(rp.x0, rp.x1) / cell);
        const cy0 = Math.floor(Math.min(rp.y0, rp.y1) / cell);
        const cy1 = Math.floor(Math.max(rp.y0, rp.y1) / cell);
        const seen = new Set();
        for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
          for (const i of g.get(cx + ',' + cy) || []) {
            if (seen.has(i)) continue;
            seen.add(i);
            const sg = segs[i];
            let da = Math.abs(sg.ang - roadAng) % Math.PI;
            if (da > Math.PI / 2) da = Math.PI - da;
            const h = segmentApproach(rp.x0, rp.y0, rp.x1, rp.y1,
              sg.x0, sg.y0, sg.x1, sg.y1);
            if (h.d > 1.5) continue;
            if (da < 0.35 && !h.hit) continue;   /* parallel, keine Kreuzung */
            const hd = rp.s0 + rp.l * h.t;
            if (hd < 4 || hd > path.len - 4) continue;   /* kein Strassenende */
            const hs = sg.s0 + sg.len * h.u;
            if (hs < 60 || hs > total - 60) continue;
            const rel = roadAng - sg.ang;
            const sn = Math.sin(rel), cs = Math.cos(rel);
            /* Extrem flache Treffer liegen laengs im Gleis: solche Strassen
               bekommen keinen Autoverkehr (unten aus roadPaths entfernt). */
            if (Math.abs(sn) < 0.18) { badRoads.add(path); continue; }
            hits.push({
              s: hs, major: (path.c || 0) >= 4.4 || MAJOR_ROADS.has(path.t),
              road: path, dRoad: hd, sn, cs,
            });
          }
        }
      }
    }
    hits.sort((a, b) => a.s - b.s);
    for (const h of hits) {
      if (badRoads.has(h.road)) continue;
      const last = crossings[crossings.length - 1];
      const arm = { road: h.road, dRoad: h.dRoad, sn: h.sn, cs: h.cs };
      if (last && h.s - last.s <= 28) {
        last.major = last.major || h.major;
        last.sMax = Math.max(last.sMax, h.s);
        /* Mehrarmige Kreuzung: alle Strassen gehoeren zur selben Ampel. */
        if (!last.roads.some(a => a.road === h.road)) last.roads.push(arm);
        continue;
      }
      crossings.push({ s: h.s, sMin: h.s, sMax: h.s, major: h.major, road: h.road, dRoad: h.dRoad,
                       roads: [arm] });
    }
    /* Zufahrtgeometrie numerisch entlang der echten Strassenkurve: fuer
       jede Richtung die Stellen, an denen die groesste Autokarosserie in
       den Gleisbereich eintritt und ihn verlaesst. Das erfasst auch Boegen
       und schraege Zufahrten, die eine einzelne Winkelformel verfehlt. */
    for (const c of crossings) {
      for (const arm of c.roads) {
        arm.geo = {};
        const end = arm.road.len;
        for (const dir of [-1, 1]) {
          let lo = Infinity, hi = -Infinity, found = false;
          for (let miss = 0, d = Math.max(0, Math.min(end, arm.dRoad)); ; d = Math.min(end, d + 0.5)) {
            if (carConflictAt(arm.road, d, dir)) { found = true; hi = Math.max(hi, d); lo = Math.min(lo, d); miss = 0; } else miss++;
            if (d >= end || miss >= 4 || d - arm.dRoad > 55) break;
          }
          for (let miss = 0, d = Math.max(0, Math.min(end, arm.dRoad)); ; d = Math.max(0, d - 0.5)) {
            if (carConflictAt(arm.road, d, dir)) { found = true; hi = Math.max(hi, d); lo = Math.min(lo, d); miss = 0; } else miss++;
            if (d <= 0 || miss >= 4 || arm.dRoad - d > 55) break;
          }
          if (found) {
            /* eine halbe Abtaststufe Zugabe, damit die Abtastung der
               Sicherung keine Luecke am Rand der Zufahrt sieht */
            lo = Math.max(0, lo - 0.5); hi = Math.min(end, hi + 0.5);
            const half = Math.max(0.1, (hi - lo) / 2), mid = (hi + lo) / 2;
            arm.geo[dir] = { half, dIn: mid - dir * half, dOut: mid + dir * half };
          }
        }
      }
    }
    /* Sicherheitsnetz: Jede Stelle, an der ein Auto mit Spurversatz und
       Karosserie in den Gleisbereich ragen koennte, muss von der Zufahrt
       einer Kreuzung erfasst sein. Sonst bekommt die Strasse keinen
       Autoverkehr - so faehrt kein Auto ungesichert aufs Gleis. */
    const cov = new Map();
    for (const c of crossings) {
      for (const arm of c.roads) {
        let arr = cov.get(arm.road);
        if (!arr) cov.set(arm.road, arr = []);
        for (const dir of [-1, 1]) arr.push({ dir, e: armEntry(arm, dir, XC.carMaxLen, XC.carMaxWid) });
      }
    }
    for (const path of roadPaths) {
      if (badRoads.has(path)) continue;
      const arms = cov.get(path) || [];
      let bad = false;
      const check = (d) => {
        for (const dir of [-1, 1]) {
          if (!carConflictAt(path, d, dir)) continue;
          let covered = false;
          for (const a of arms) {
            if (a.dir !== dir) continue;
            if (d >= Math.min(a.e.dIn, a.e.dOut) && d <= Math.max(a.e.dIn, a.e.dOut)) { covered = true; break; }
          }
          if (!covered) { bad = true; return; }
        }
      };
      for (let d = 0; !bad; d += 1.5) {
        const dd = Math.min(d, path.len);
        check(dd);
        if (dd >= path.len) break;
      }
      if (bad) badRoads.add(path);
    }
    if (badRoads.size) {
      roadPaths = roadPaths.filter(p => !badRoads.has(p));
      crossings = crossings.filter(c => {
        c.roads = c.roads.filter(a => !badRoads.has(a.road));
        return c.roads.length > 0;
      });
    }
    /* Jede Kreuzung bekommt ihre eigene Steuerung. Alle starten mit
       Bahn-Gruen; Autos fordern ihr Gruen selbst an. */
    crossings.forEach((c) => {
      c.state = 'tram';
      c.t = 0;
      c.carReq = 0;
      c.tramReq = false;
      c.sig = false;
      c.occupied = false;
      let maxHalf = 0;
      for (const arm of c.roads) {
        maxHalf = Math.max(maxHalf, armEntry(arm, 1, 6.2, 2.2).half);
      }
      c.maxHalf = maxHalf;
      c.tClear = XC.clear + Math.sqrt(4 * maxHalf / XC.accelRun) + XC.reserveMargin;
    });
  }

  /* Kreuzungssteuerung: Die Bahn hat Vorrang. Autos bekommen nur Gruen,
     wenn keine Bahn in Reichweite ist; naht der Zug, endet Auto-Gruen sofort.
     Vor der Bahn-Freigabe liegen drei Sekunden Raeumzeit, und niemand bekommt
     Gruen, solange Autos, Bremsunfaehige oder Querverkehr den Gleisbereich
     noch belegen. Autos, die zu spaet zum Bremsen sind, fahren bei Rot durch
     und halten die Bahn so lange auf, bis sie das Gleis verlassen haben. */

  /* Geometrie einer Kreuzungszufahrt. arm.sn/cs sind Sinus/Cosinus des
     Winkels Strasse minus Gleis. dIn ist die Strassenkoordinate, an der die
     Fahrzeugmitte den Gleisbereich beruehrt, dOut, wo sie ihn verlassen hat;
     Spurversatz, Fahrzeuglaenge und Kreuzungswinkel sind enthalten. */
  function armEntry(arm, dir, len, wid) {
    /* Vorberechnete Polylinien-Geometrie (Max-Auto) gilt fuer alle Autos:
       etwas frueher halten ist sicher, und Bogen fehlten in der Formel. */
    const g = arm.geo && arm.geo[dir];
    if (g) return g;
    const sn = arm.sn, cs = arm.cs;
    const sa = Math.max(0.05, Math.abs(sn));
    const shift = -(dir * XC.laneOff) * cs / sn;
    const half = (XC.railHalf + (len / 2) * sa + (wid / 2) * Math.abs(cs)) / sa;
    return { half, dIn: arm.dRoad + shift - dir * half, dOut: arm.dRoad + shift + dir * half };
  }
  function carArm(car, crossing) {
    return crossing.roads.find(a => a.road === car.path) || null;
  }
  function carGap(car, arm) {
    return (armEntry(arm, car.dir, car.len, car.wid).dIn - car.d) * car.dir;
  }
  function carDemand(c) {
    let n = 0;
    for (const car of streetCars) {
      const arm = carArm(car, c);
      if (!arm) continue;
      const gap = carGap(car, arm);
      if (gap > 0 && gap < XC.carReq) n++;
    }
    return n;
  }
  /* Haltplan bei Rot: 'line' = vor der Haltlinie, 'edge' = notfalls direkt
     vor dem Gleis, 'run' = zu spaet fuer eine Bremsung (durchfahren, zaehlt
     als Raeumfall), 'clear' = schon im Gleisbereich. */
  function carStopPlan(car, arm) {
    const gap = carGap(car, arm);
    if (gap <= 0) return { gap, mode: 'clear' };
    const need = car.v * car.v / (2 * XC.brakeHard) * 1.15 + 0.12;
    if (gap - XC.stopPad >= need) return { gap, mode: 'line', room: gap - XC.stopPad };
    /* Wer (fast) steht, kann immer halten - auch wenn die Haltlinie sehr
       dicht vor der Karosserie liegt. Sonst gaelte ein sicher gestelltes
       Auto als "zu spaet" und faehrt bei Rot wieder los. */
    if (car.v <= 0.6 || gap - 0.3 >= need) return { gap, mode: 'edge' };
    return { gap, mode: 'run' };
  }
  /* Ist hinter dem Gleis genug Platz, ohne den Querverkehr zu blockieren? */
  function carExitClear(car, arm) {
    if (!car.lead) return true;
    const e = armEntry(arm, car.dir, car.len, car.wid);
    const exitC = e.dOut + car.dir * XC.exitPad;
    const behindLead = car.lead.d - car.dir * (car.lead.len / 2 + car.len / 2 + 1.4);
    return (behindLead - exitC) * car.dir >= 0;
  }
  function crossingInTram(c) {
    const nose = S.s, tail = S.s - tlen();
    return nose > c.sMin - 3 && tail < c.sMax + 7;
  }
  function crossingTramH(c) {
    return Math.max(XC.reserveT, c.tClear || XC.reserveT);
  }
  function crossingTramReq(c) {
    /* Ab 3 m vor dem ersten Arm gilt der Zug als im Bereich, davor als
       Anforderung. Die Vorlaufzeit T reicht fuer die Raeumzeit plus das
       langsamste Auto, das nicht mehr bremsen kann; der Zug koennte in der
       Zwischenzeit hoechstens mit seiner Beschleunigung herankommen. */
    const nose = S.s, tail = S.s - tlen();
    if (nose > c.sMin - 3) return tail < c.sMax + 7;
    const dist = (c.sMin - 3) - nose;
    const T = crossingTramH(c);
    const a = veh().accel;
    return dist <= Math.max(0, S.v) * T + 0.5 * a * T * T + XC.reservePad;
  }
  function carGreen(c) { return c.state === 'car'; }
  function crossPhase(c) {
    if (c.state === 'tram') return 'tram';
    if (c.state === 'car') return 'cross';
    return 'clear';
  }
  function tramGreen(c) { return c.state === 'tram'; }
  function crossingOccupied(c) {
    /* Physisch im Gleisbereich: Autos auf dem Gleis, Autos, die bei Rot
       nicht mehr bremsen koennen, und Querverkehr auf dem Gleis. Ein Auto,
       das vor der Haltlinie wartet, zaehlt nicht als Raeumfall. */
    const red = !carGreen(c);
    for (const car of streetCars) {
      if (car.teleport) continue;
      const arm = carArm(car, c);
      if (!arm) continue;
      const gap = carGap(car, arm);
      const half = armEntry(arm, car.dir, car.len, car.wid).half;
      if (gap <= 0 && gap > -2 * half - 0.2) return true;
      if (red && gap > 0 && carStopPlan(car, arm).mode === 'run') return true;
    }
    for (const p of crossers) {
      if (p.cross != null ? p.cross !== c : Math.abs(p.s - c.s) >= 8) continue;
      const hw = p.kind === 'car' ? 2.3 : p.kind === 'bike' ? 0.95 : 0.4;
      if (Math.abs(p.off - tramOff(c.s)) < TRAM_W / 2 + hw + 0.4) return true;
    }
    return false;
  }
  function updateCrossings(dt) {
    for (const c of crossings) {
      c.t += dt;
      const inTram = crossingInTram(c);
      const tramReq = crossingTramReq(c);
      const occupied = crossingOccupied(c);
      c.carReq = carDemand(c);
      c.tramReq = tramReq;
      c.occupied = occupied;
      if (c.state === 'tram') {
        /* Bahn-Gruen bleibt, bis der Zug durch ist. Autos bekommen erst
           Gruen, wenn keine Bahn in Reichweite ist und jemand wartet. */
        if (!tramReq && c.carReq > 0) { c.state = 'tramClear'; c.t = 0; }
      } else if (c.state === 'tramClear') {
        /* Raeumzeit nach der Bahn; naht schon die naechste Bahn, bleibt Rot. */
        if (!occupied) {
          if (tramReq || inTram) { c.state = 'tram'; c.t = 0; }
          else if (c.t >= XC.clear) { c.state = c.carReq > 0 ? 'car' : 'tram'; c.t = 0; }
        }
      } else if (c.state === 'car') {
        /* Sobald die Bahn in Reichweite kommt, endet Auto-Gruen sofort. */
        if (tramReq || inTram) { c.state = 'carClear'; c.t = 0; }
      } else {   /* carClear: Raeumzeit vor der Bahn-Freigabe */
        if (c.t >= XC.clear && !occupied) {
          c.state = (tramReq || inTram) ? 'tram' : c.carReq > 0 ? 'car' : 'tram';
          c.t = 0;
        }
      }
    }
  }

  /* Straßenbahn-Ampeln: an jeder Haltestelle und an den Straßenkreuzungen */
  function buildSignals() {
    signals = [];
    const rng = mulberry32(hashStr(S.lineId + '-ampel'));
    for (const st of stops) {
      signals.push({
        s: Math.min(total - 20, st.s + 26), kind: 'stop', stopS: st.s,
        phase: 0, prio: false, prioT: 0,
      });
    }
    /* Jede grosse Kreuzung bekommt eine eigene Haltlinie 9 m davor, damit der
       Zug vor dem Querverkehr halten kann. Unterdrueckt wird nur eine zweite
       Kreuzungsampel direkt hinter der ersten – eine Haltestellenampel zaehlt
       nicht als Deckung, weil sie nur bei offenen Tueren Halt zeigt. */
    for (const c of crossings) {
      if (!c.major) continue;
      const s = c.s - 9;
      if (s < 60 || s > total - 80) continue;
      if (signals.some(g => g.kind === 'cross' && Math.abs(g.s - s) < 20)) continue;
      signals.push({ s, kind: 'cross', major: true, cross: c, phase: 0, prio: false, prioT: 0 });
      c.sig = true;
    }
    signals.sort((a, b) => a.s - b.s);
  }

  /* Sucht einen Strassenpunkt in einem Abstandsfenster um den Zug. Damit
     tauchen Autos ausserhalb des Bildes auf, statt vor der Kamera zu poppen. */
  function roadSpot(minD, maxD) {
    const me = offsetPoint(S.s, tramOff(S.s));
    const near = crossings.filter(c => Math.abs(c.s - S.s) < 650);
    for (let n = 0; n < 90; n++) {
      let path, d;
      if (near.length && Math.random() < 0.55) {
        /* Zufahrt einer nahen Kreuzung: dort entsteht echter Rueckstau. */
        const cr = near[Math.floor(Math.random() * near.length)];
        const arm = cr.roads[Math.floor(Math.random() * cr.roads.length)];
        path = arm.road;
        d = arm.dRoad + (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 62);
        if (d < 5 || d > path.len - 5) continue;
      } else {
        path = roadPaths[Math.floor(Math.random() * roadPaths.length)];
        if (!path) break;
        d = 6 + Math.random() * Math.max(1, path.len - 12);
      }
      if (crossingAt(path, d)) continue;
      const p = streetPoint(path, d);
      const dist = Math.hypot(p.x - me.x, p.y - me.y);
      if (dist >= minD && dist <= maxD) return { path, d, dist };
    }
    return null;
  }
  function carNear(path, d, pad) {
    for (const c of streetCars) {
      if (c.path !== path) continue;
      if (Math.abs(c.d - d) < pad) return true;
    }
    return false;
  }
  function crossingAt(path, d) {
    for (const cr of crossings) {
      for (const arm of cr.roads) {
        if (arm.road !== path) continue;
        for (const dir of [-1, 1]) {
          const e = armEntry(arm, dir, 6.2, 2.2);
          if (d > Math.min(e.dIn, e.dOut) - 10 && d < Math.max(e.dIn, e.dOut) + 10) return true;
        }
      }
    }
    return false;
  }
  function freeRoadSpot(minD, maxD) {
    for (let n = 0; n < 14; n++) {
      const spot = roadSpot(minD, maxD);
      if (spot && !carNear(spot.path, spot.d, 9)) return spot;
    }
    return null;
  }
  function seedStreetCars() {
    streetCars = [];
    for (let i = 0; i < 24; i++) spawnStreetCar();
  }

  /* Wahrzeichen der aktuellen Linie: Position entlang der Strecke, Abstand
     und Seite kommen aus assets/game/landmarks.json (echte OSM-Lage). */
  function buildLandmarkLine() {
    landmarksNear = [];
    if (!landmarks.length || !segs.length) return;
    for (const lm of landmarks) {
      const v = lm.lines && lm.lines[S.lineId];
      if (!v) continue;
      const range = lm.far ? 470 : 300;
      if (v[1] > range) continue;
      /* In Rückrichtung liegen die Wahrzeichen bei gespiegelter Streckenlage
         auf der anderen Seite. */
      const rev = S.dir < 0;
      landmarksNear.push({ ref: lm, s: rev ? Math.max(0, total - v[0]) : v[0], d: v[1], side: rev ? -v[2] : v[2] });
    }
    landmarksNear.sort((a, b) => a.s - b.s);
  }

  /* Strassenlaternen entlang der Gleise und eine Leuchte je Bahnsteig.
     Sie werden bei Tag als Pfosten gezeichnet und bei Nacht als Licht. */
  function buildAmbient() {
    streetLamps = [];
    const rng = mulberry32(hashStr(S.lineId + '-licht'));
    const seen = new Set();
    const addLamp = (x, y) => {
      const k = Math.round(x / 7) + ',' + Math.round(y / 7);
      if (seen.has(k)) return;
      seen.add(k);
      streetLamps.push({ x, y });
    };
    const skipRoad = /footway|path|steps|bridleway|cycleway|track|service|pedestrian/;
    for (const path of roadPaths) {
      if ((path.c || 0) < 3.0 || path.len < 34 || skipRoad.test(path.t)) continue;
      let d = 12 + rng() * 10;
      let flip = rng() < 0.5 ? 1 : -1;
      while (d < path.len - 8) {
        const pd = d;
        d += 22 + rng() * 14;
        flip = -flip;
        const p = streetPoint(path, pd);
        const near = nearestTrackPoint(p.x, p.y, 46);
        if (!near || near.dist < 8 || near.dist > 42) continue;
        if (crossingAt(path, pd)) continue;
        const r = rightOf(p.ang);
        const off = flip * (path.c / 2 + 1.1);
        addLamp(p.x + r[0] * off, p.y + r[1] * off);
      }
    }
    for (const st of stops) {
      if (st.skip) continue;
      const p = offsetPoint(st.s - 2, TRACK_OFF + 5.9);
      addLamp(p.x, p.y);
    }

    /* ------------- Leben in der Karte: Bäume und parkende Autos */
    greenery = []; parkedCars = [];
    const rr = mulberry32(hashStr(S.lineId + '-gruen'));
    const isPathT = t => t === 'footway' || t === 'path' || t === 'steps' ||
      t === 'bridleway' || t === 'cycleway' || t === 'track';
    const RC = 40, segGrid = new Map();
    for (const it of items) {
      if (it.k !== 'r') continue;
      const ex = (it.c || 1) + 2.0;
      for (let i = 0; i + 3 < it.p.length; i += 2) {
        const x0 = it.p[i], y0 = it.p[i + 1], x1 = it.p[i + 2], y1 = it.p[i + 3];
        const sg = { x0, y0, x1, y1, r: ex };
        const gx0 = Math.floor((Math.min(x0, x1) - ex) / RC), gx1 = Math.floor((Math.max(x0, x1) + ex) / RC);
        const gy0 = Math.floor((Math.min(y0, y1) - ex) / RC), gy1 = Math.floor((Math.max(y0, y1) + ex) / RC);
        for (let cx = gx0; cx <= gx1; cx++)
          for (let cy = gy0; cy <= gy1; cy++) {
            const key = cx + ',' + cy;
            if (!segGrid.has(key)) segGrid.set(key, []);
            segGrid.get(key).push(sg);
          }
      }
    }
    const nearRoad = (x, y, pad) => {
      const list = segGrid.get(Math.floor(x / RC) + ',' + Math.floor(y / RC));
      if (!list) return false;
      for (const sg of list) {
        const dx = sg.x1 - sg.x0, dy = sg.y1 - sg.y0;
        const t = Math.max(0, Math.min(1, ((x - sg.x0) * dx + (y - sg.y0) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(x - (sg.x0 + dx * t), y - (sg.y0 + dy * t)) < sg.r + pad) return true;
      }
      return false;
    };
    const waterBoxes = map.layers.water.map(p => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let k = 0; k < p.length; k += 2) {
        if (p[k] < x0) x0 = p[k]; if (p[k] > x1) x1 = p[k];
        if (p[k + 1] < y0) y0 = p[k + 1]; if (p[k + 1] > y1) y1 = p[k + 1];
      }
      return { p, x0, y0, x1, y1 };
    });
    const inWater = (x, y) => {
      for (const b of waterBoxes) {
        if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && pointInPoly(x, y, b.p)) return true;
      }
      return false;
    };
    const addGreen = (x, y, r, kind) => {
      greenery.push({ x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2,
        r: Math.round(r * 20) / 20, kind, seed: rr() });
    };
    const onPlatformSide = (nt) => {
      if (!nt) return false;
      for (const st of stops) {
        if (st.skip) continue;
        if (nt.s > st.s - st.plat + 4 && nt.s < st.s + 15 && nt.off > 1.4 && nt.off < 10.5) return true;
      }
      return false;
    };

    /* Bäume in Parks, Wäldern und auf Wiesen */
    for (const p of map.layers.green) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let k = 0; k < p.length; k += 2) {
        if (p[k] < x0) x0 = p[k]; if (p[k] > x1) x1 = p[k];
        if (p[k + 1] < y0) y0 = p[k + 1]; if (p[k + 1] > y1) y1 = p[k + 1];
      }
      const area = polyArea(p);
      if (area < 70) continue;
      const want = Math.min(300, Math.max(2, Math.round(area / 75)));
      let made = 0;
      for (let tries = 0; tries < want * 7 && made < want; tries++) {
        const x = x0 + rr() * (x1 - x0), y = y0 + rr() * (y1 - y0);
        const nt = nearestTrackPoint(x, y, 64);
        if (!nt || nt.dist < 7.6 || onPlatformSide(nt) || !pointInPoly(x, y, p) || inBuildingAt(x, y)) continue;
        addGreen(x, y, 1.05 + rr() * 0.85, rr() < 0.35 ? 1 : 0);
        made++;
      }
    }

    /* Straßenbäume und parkende Autos entlang der Straßen */
    const streetSkip = /service|pedestrian|track/;
    for (const path of roadPaths) {
      if (path.len < 30 || path.c < 2.6 || isPathT(path.t)) continue;
      let d = 5 + rr() * 7, side = rr() < 0.5 ? 1 : -1;
      while (d < path.len - 5) {
        const pd = d; d += 11 + rr() * 8;
        if (rr() < 0.28) side = -side;
        const p = streetPoint(path, pd);
        const r = rightOf(p.ang);
        const off = path.c + 2.1 + rr() * 0.6;
        const x = p.x + r[0] * off * side, y = p.y + r[1] * off * side;
        if (inBuildingAt(x, y) || inWater(x, y)) continue;
        const nt = nearestTrackPoint(x, y, 16);
        if (nt && nt.dist < 6.0) continue;
        if (onPlatformSide(nt)) continue;
        if (rr() < 0.84) addGreen(x, y, 1.0 + rr() * 0.65, 0);
      }
      if (path.c >= 3.0 && !streetSkip.test(path.t)) {
        let cd = 8 + rr() * 10, cside = rr() < 0.5 ? 1 : -1;
        while (cd < path.len - 8) {
          const pd = cd; cd += 11 + rr() * 10;
          if (rr() < 0.32) cside = -cside;
          const keep = rr() < 0.62;
          const p = streetPoint(path, pd);
          const r = rightOf(p.ang);
          const off = cside * (path.c - 1.05);
          const x = p.x + r[0] * off, y = p.y + r[1] * off;
          if (!keep || crossingAt(path, pd)) continue;
          const nt = nearestTrackPoint(x, y, 18);
          if (nt && nt.dist < path.c + 3.1) continue;
          if (onPlatformSide(nt)) continue;
          parkedCars.push({
            x, y, ang: p.ang + (cside > 0 ? 0 : Math.PI),
            len: 3.8 + rr() * 0.8, wid: 1.62 + rr() * 0.2,
            col: CAR_COLS[Math.floor(rr() * CAR_COLS.length)],
          });
        }
      }
    }

    /* Fußgänger auf den Gehwegen (nicht auf Gleisen oder Fahrbahnen) */
    ambientWalkers = [];
    const wr = mulberry32(hashStr(S.lineId + '-passanten'));
    const WCOL = ['#37506b', '#6b3750', '#4a5c37', '#5b4a2f', '#7a4b6b', '#3d6a58', '#445b7a'];
    for (const path of roadPaths) {
      if (path.len < 34 || path.c < 2.6 || isPathT(path.t)) continue;
      let wd = 6 + wr() * 9, wside = wr() < 0.5 ? 1 : -1;
      while (wd < path.len - 6) {
        const pd = wd; wd += 13 + wr() * 15;
        if (wr() < 0.3) wside = -wside;
        const keep = wr() < 0.4;
        const p = streetPoint(path, pd);
        const r = rightOf(p.ang);
        const off = path.c + 1.25 + wr() * 0.45;
        const col = WCOL[Math.floor(wr() * WCOL.length)];
        const seed = wr() * 6.283;
        if (!keep || crossingAt(path, pd)) continue;
        const x = p.x + r[0] * off * wside, y = p.y + r[1] * off * wside;
        if (inBuildingAt(x, y) || inWater(x, y)) continue;
        const nt = nearestTrackPoint(x, y, 16);
        if (nt && nt.dist < 4.3) continue;
        if (onPlatformSide(nt)) continue;
        ambientWalkers.push({ path, d: pd, side: wside, off, seed, col, x, y });
      }
    }

    /* Bäume in Höfen, Gärten und an der Strecke */
    for (let s0 = 8; s0 < total; s0 += 6) {
      for (const side of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          if (rr() > 0.3) continue;
          const s = s0 + (rr() - 0.5) * 5;
          const off = side * (10.5 + j * 8.5 + rr() * 4.5);
          const p = offsetPoint(s, off);
          if (inBuildingAt(p.x, p.y) || nearRoad(p.x, p.y, 0.8) || inWater(p.x, p.y)) continue;
          const nt = nearestTrackPoint(p.x, p.y, 12);
          if (!nt || nt.dist < 8.2) continue;
          addGreen(p.x, p.y, 0.8 + rr() * 0.7, j === 0 ? 2 : 0);
        }
      }
    }
  }

  function hideLmk() {
    const el = $('lmk');
    if (el) el.classList.remove('on');
  }
  function resetLandmarks() {
    S.spotted = new Set();
    S.lmQueue = [];
    S.lmCur = null;
    S.lmT = 0; S.lmGap = 0;
    hideLmk();
    for (const lm of landmarksNear) if (lm.s < S.s + 25) S.spotted.add(lm.ref.id);
  }
  function updateLandmarks() {
    for (const lm of landmarksNear) {
      if (lm.s - S.s > 46 || lm.s - S.s <= -25) continue;
      if (S.spotted.has(lm.ref.id)) continue;
      S.spotted.add(lm.ref.id);
      S.lmQueue.push(lm);
    }
  }
  function updateLmkCard(dt) {
    const el = $('lmk');
    if (!el) return;
    /* Karte und Timer stehen still, solange pausiert wird oder ein
       Entscheidungsdialog offen ist. */
    if (S.paused || S.decide) return;
    if (S.lmT > 0) {
      S.lmT -= dt;
      if (S.lmT <= 0) { el.classList.remove('on'); S.lmCur = null; S.lmT = 0; S.lmGap = 1.1; }
      return;
    }
    if (S.lmGap > 0) { S.lmGap -= dt; return; }
    if (!S.lmQueue.length || S.paused || S.finished) return;
    const lm = S.lmQueue.shift();
    S.lmCur = lm;
    S.lmT = 5.6;
    $('lmkName').textContent = lm.ref.name;
    $('lmkSub').textContent = lm.ref.sub || '';
    const dir = lm.side < 0 ? '◀ LINKS' : lm.side > 0 ? 'RECHTS ▶' : 'AUF DER STRECKE';
    const dist = lm.d > 8 ? ' · ca. ' + Math.max(10, Math.round(lm.d / 10) * 10) + ' m' : '';
    $('lmkDir').textContent = dir + dist;
    el.dataset.kind = lm.ref.kind || '';
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }
  /* Prueft, ob der tatsaechlich gezeichnete Autokoerper (mit Spurversatz)
     den Zug beruehrt. Satz trennender Achsen fuer zwei Rechtecke im
     Gleiskoordinatensystem (laengs s, quer off). */
  function carTouchesTram(car, p) {
    const lane = car.dir > 0 ? 1 : -1;
    const cx = p.x - Math.sin(p.ang) * XC.laneOff * lane;
    const cy = p.y + Math.cos(p.ang) * XC.laneOff * lane;
    const tp = trackNearRail(cx, cy, S.s, 125);
    if (!tp) return false;
    const rel = p.ang - tp.ang;
    const ca = Math.cos(rel), sa = Math.sin(rel);
    const ts0 = S.s - tlen() - tp.s - 0.05, ts1 = S.s - tp.s + 0.05;
    const bandO = tramOff(tp.s);
    const to0 = bandO - TRAM_W / 2 - 0.05, to1 = bandO + TRAM_W / 2 + 0.05;
    const acx = (ts0 + ts1) / 2, acy = (to0 + to1) / 2;
    const ahx = (ts1 - ts0) / 2, ahy = (to1 - to0) / 2;
    const axes = [[1, 0], [0, 1], [ca, sa], [-sa, ca]];
    for (const [ax, ay] of axes) {
      const dist = Math.abs(acx * ax + (acy - tp.off) * ay);
      const ea = ahx * Math.abs(ax) + ahy * Math.abs(ay);
      const eb = (car.len / 2) * Math.abs(ca * ax + sa * ay) +
                 (car.wid / 2) * Math.abs(-sa * ax + ca * ay);
      if (dist > ea + eb) return false;
    }
    return true;
  }
  function updateStreetTraffic(dt) {
    if (!roadPaths.length) return;
    const me = offsetPoint(S.s, tramOff(S.s));
    /* Abstand zum Vordermann: Autos fahren in der Kolonne, statt
       durcheinanderzupassen. */
    for (const c of streetCars) { c.gap = Infinity; c.lead = null; }
    for (const c of streetCars) {
      for (const o of streetCars) {
        if (o === c || o.path !== c.path || o.dir !== c.dir) continue;
        const gap = c.dir > 0 ? o.d - c.d : c.d - o.d;
        if (gap > 0 && gap < c.gap) { c.gap = gap; c.lead = o; }
      }
    }
    for (const c of streetCars) {
      if (c.evade > 0) c.evade -= dt;
      let limit = c.vmax;
      let hard = false;        // Notbremsung vor dem Gleis
      let hold = false;        // muss an mindestens einer Kreuzung warten
      let hurry = c.evade > 0; // zuegig raeumen (Klingel, Zug im Weg)
      /* Rote Autolampe, blockierte Ausfahrt oder Klingel: an jeder Kreuzung
         entscheidet die eigene Phase. Autos fahren nur ein, wenn die Ausfahrt
         frei ist, und nie bei Rot in den Gleisbereich. */
      for (const cr of crossings) {
        const arm = carArm(c, cr);
        if (!arm) continue;
        const gap = carGap(c, arm);
        if (gap <= 0) { hurry = true; continue; }   // schon im Gleisbereich: rausfahren
        if (c.evade > 0) continue;                  // Klingel schickt ihn durch
        const green = carGreen(cr);
        if (green && carExitClear(c, arm)) continue;
        const plan = carStopPlan(c, arm);
        if (plan.mode === 'run') {
          if (!green) { hurry = true; continue; }   // Rot, zu spaet: durch und raeumen
          hold = true; limit = 0; hard = true;      // Ausfahrt dicht: nicht einfahren
          continue;
        }
        if (plan.mode === 'line') {
          hold = true;
          limit = Math.min(limit, Math.sqrt(2 * XC.brakeComf * Math.max(0, plan.room)));
        } else if (plan.mode === 'edge') {
          hold = true; limit = 0; hard = true;
        }
      }
      /* Vordermann: gleiche Spur, gleiche Richtung, Sicherheitsabstand. */
      if (c.lead) {
        const free = c.gap - (c.len + c.lead.len) / 2 - 1.2;
        if (free < 2.0 + c.v * 0.55) {
          limit = Math.min(limit, Math.max(0, c.lead.v) * (free < 0.4 ? 0 : 0.85));
        }
        if (c.gap < (c.len + c.lead.len) / 2 + 0.8) limit = 0;
      }
      const want = Math.max(0, Math.min(c.vmax, limit));
      const dv = want - c.v;
      const rate = dv > 0 ? (hurry ? XC.accelRun : XC.accel)
        : (hard ? XC.brakeHard : 4.2);
      c.v += Math.max(-rate * dt, Math.min(rate * dt, dv));
      if (c.v < 0.04) c.v = 0;
      c.braking = dv < -0.15 && c.v > 0.05;
      const prevD = c.d;
      c.d += c.dir * c.v * dt;
      /* Sicherheitsnetz: wer warten muss, rollt nie in den Gleisbereich. */
      if (hold && !(c.evade > 0)) {
        for (const cr of crossings) {
          const arm = carArm(c, cr);
          if (!arm) continue;
          if (carGreen(cr) && carExitClear(c, arm)) continue;
          const e = armEntry(arm, c.dir, c.len, c.wid);
          const before = (e.dIn - prevD) * c.dir;
          const after = (e.dIn - c.d) * c.dir;
          if (before > 0 && after <= 0.05) {
            c.d = e.dIn - c.dir * 0.05;
            c.v = 0; c.braking = false;
            break;
          }
        }
      }
      if (c.d > c.path.len - 0.01 || c.d < 0.01) {
        /* Am Strassenende verschwindet der Wagen und taucht auf einer
           anderen Strasse wieder auf – kein Wenden mitten im Bild. */
        const spot = freeRoadSpot(120, 320);
        if (spot) {
          c.path = spot.path; c.d = spot.d;
          c.dir = Math.random() < 0.5 ? 1 : -1;
          c.v = c.vmax * 0.6; c.warned = false; c.blockT = 0;
        } else {
          c.d = Math.max(0.1, Math.min(c.path.len - 0.1, c.d));
          c.dir *= -1; c.v = 0;
        }
      }
      const p = streetPoint(c.path, c.d);
      const lane = c.dir > 0 ? 1 : -1;
      const lx = p.x - Math.sin(p.ang) * XC.laneOff * lane;
      const ly = p.y + Math.cos(p.ang) * XC.laneOff * lane;
      if (Math.hypot(lx - me.x, ly - me.y) > 380) {
        const spot = freeRoadSpot(150, 340);
        if (spot) { c.path = spot.path; c.d = spot.d; c.dir = Math.random() < 0.5 ? 1 : -1; c.v = c.vmax * 0.7; }
      }
      /* Der Zug ist ein echtes Hindernis: steht ein Auto auf den Gleisen,
         muss der Spieler bremsen. Sonst gibt es einen Zusammenstoß. */
      if (Math.hypot(lx - me.x, ly - me.y) < 85 && carTouchesTram(c, p)) {
        if (!c.warned && S.v > 0.6) {
          c.warned = true;
          showMsg('Auto auf den Gleisen · bremsen oder klingeln!', 'bad');
        }
        /* Steht der Zug vor dem Auto, fährt das Auto nach kurzer Zeit
           selbst weiter – ein Dauerblock ist damit ausgeschlossen. */
        if (S.v <= 0.7) {
          c.blockT = (c.blockT || 0) + dt;
          if (c.blockT > 1.4) { c.evade = 2.6; c.blockT = 0; }
        } else c.blockT = 0;
        if (S.v > 1.2) {
          S.v = 0; S.carHitT = 1.2;
          if (S.story) S.story.hits++;
          S.score -= 80; S.mood = Math.max(0, S.mood - 8);
          toast('Zusammenstoß mit Auto · −80');
          showMsg('Unfall mit Auto · das Auto wird aus dem Gleisbereich geholt.', 'bad');
          /* Das Auto verschwindet sofort aus dem Gleisbereich, damit der
             Zug nicht dauerhaft blockiert wird. */
          const spot = freeRoadSpot(140, 300);
          if (spot) {
            c.path = spot.path; c.d = spot.d;
            c.dir = Math.random() < 0.5 ? 1 : -1;
            c.v = c.vmax; c.warned = false; c.evade = 0; c.blockT = 0;
          } else c.teleport = true;
        }
      } else if (c.warned) { c.warned = false; c.blockT = 0; }
    }
    if (streetCars.some(c => c.teleport)) streetCars = streetCars.filter(c => !c.teleport);
  }

  /* ------------------------------------------------------------- Zeichnen */
  function poly(p, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 0.2; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  function stroke(p, w, col, cap) {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.lineWidth = w;
    ctx.strokeStyle = col;
    ctx.lineCap = cap || 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  function rectAt(x, y, ang, w, h, fill, edge) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = fill;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    if (edge) {
      ctx.lineWidth = 0.45;
      ctx.strokeStyle = edge;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }

  function camCenterS() {
    if (SET.cam === 1) return S.s - 4;
    if (SET.cam === 2) return S.s - tlen() * 0.85;
    if (SET.cam === 3) return S.s - 3.0;
    return S.s - tlen() / 2;
  }
  function zoomFor(fa) {
    if (SET.cam === 3) return fa.h / 14;   /* Vogel: 14 m Bildhöhe, dicht über dem Dach */
    const k = SET.cam === 1 ? 0.55 : SET.cam === 2 ? 1.35 : 1.04;
    return fa.h / (tlen() * k);
  }
  function followCam(dt) {
    const camS = camCenterS();
    const p = offsetPoint(camS, TRACK_OFF * narrowFactor(camS) + S.lat);
    let d = p.ang - S.camAng;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    S.camAng += d * (1 - Math.pow(0.0008, dt));
  }

  function freeArea() {
    const st = $('stage').getBoundingClientRect();
    const bar = $('bar').getBoundingClientRect();
    const hud = $('hud').getBoundingClientRect();
    const k = W / (st.width || W);
    const top = Math.max(0, (bar.bottom - st.top) * k + 2 * K);
    const bot = Math.min(H, (hud.top - st.top) * k - 2 * K);
    return { top, bot, cy: (top + bot) / 2, h: Math.max(34 * K, bot - top) };
  }

  /* Pfützen mit Ringen bei Regen: an den Fahrbahnrändern entlang der Strecke */
  function drawPuddles() {
    if (SET.weather !== 'rain') return;
    const s0 = S.s - 150, s1 = S.s + 150;
    for (let s = Math.floor(s0 / 7) * 7; s < s1; s += 7) {
      const k = Math.floor(s / 7);
      const h = hash2(k, 17);
      const h2 = hash2(k, 31), h3 = hash2(k, 53);
      if (h < 0.34) {
        /* Kleine Spritzer auf dem Boden */
        const ph0 = (S.t * 2.2 + h3 * 5) % 1;
        if (ph0 < 0.3) {
          const sp = offsetPoint(s + h2 * 6, (h2 < 0.5 ? 1 : -1) * (1.2 + h3 * 6.5));
          ctx.fillStyle = 'rgba(225,244,255,' + (0.75 * (1 - ph0 / 0.3)).toFixed(2) + ')';
          ctx.fillRect(sp.x - 0.8, sp.y - 0.12, 1.6, 0.24);
          ctx.fillRect(sp.x - 0.12, sp.y - 0.8, 0.24, 1.6);
        }
        continue;
      }
      const side = h2 < 0.5 ? 1 : -1;
      const p = offsetPoint(s + h2 * 4, side * (TRACK_OFF + 3.6 + h3 * 4.0));
      const len = 2.4 + h3 * 2.6, wid = 1.1 + h * 1.3;
      rectAt(p.x, p.y, p.ang, len, wid, 'rgba(168,210,240,.52)');
      rectAt(p.x, p.y, p.ang, len * 0.62, wid * 0.5, 'rgba(232,247,255,.72)');
      const ph = (S.t * 1.25 + h3 * 3) % 1;
      if (ph < 0.42) {
        const r = 0.35 + ph * 1.5;
        ctx.strokeStyle = 'rgba(232,248,255,' + (0.8 * (1 - ph / 0.42)).toFixed(2) + ')';
        ctx.lineWidth = 0.18;
        ctx.beginPath();
        ctx.arc(p.x + (h2 - 0.5) * len * 0.5, p.y + (h - 0.5) * wid * 0.5, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  /* Wiese mit hellen und dunklen Flecken und kleinen Grasbüscheln */
  function drawGround(x0, y0, x1, y1) {
    const cell = 12;
    for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++) {
      for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy++) {
        const h = hash2(gx, gy);
        if (h < 0.5) {
          ctx.fillStyle = h < 0.25 ? '#9bd567' : '#aae078';
          ctx.fillRect(gx * cell, gy * cell, cell, cell);
        }
        const h2 = hash2(gx * 3 + 11, gy * 5 + 7);
        if (h2 > 0.22) {
          const tx = gx * cell + hash2(gx + 1, gy + 2) * (cell - 4);
          const ty = gy * cell + hash2(gx + 3, gy + 6) * (cell - 4);
          ctx.fillStyle = h2 > 0.66 ? '#86c556' : '#b9ea87';
          ctx.fillRect(tx, ty, 2.2, 0.9);
          ctx.fillRect(tx + 2.4, ty + 0.8, 1.2, 0.9);
          if (h2 > 0.93) {
            ctx.fillStyle = '#ffe9a3';
            ctx.fillRect(tx + 0.5, ty - 1.0, 0.8, 0.8);
            ctx.fillStyle = '#fff6f0';
            ctx.fillRect(tx + 4.0, ty + 0.1, 0.8, 0.8);
          }
        }
      }
    }
  }

  /* Gebäude: Schatten kommt aus drawWorld, hier Dach mit First, Gauben
     oder Innenhof für grössere Häuser. */
  function drawBuilding(it) {
    poly(it.p, it.col, it.edge, 0.8);
    if (SET.weather === 'snow') poly(it.p, 'rgba(240,247,255,.55)', 'rgba(255,255,255,.72)', 0.5);
    if (!it.big) return;
    const p = it.p, cx = it.cx, cy = it.cy;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.closePath();
    ctx.clip();
    const k = 0.7;
    ctx.beginPath();
    ctx.moveTo(cx + (p[0] - cx) * k, cy + (p[1] - cy) * k);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(cx + (p[i] - cx) * k, cy + (p[i + 1] - cy) * k);
    ctx.closePath();
    ctx.fillStyle = it.roof;
    ctx.fill();
    ctx.strokeStyle = it.ridge;
    ctx.lineWidth = 0.45;
    ctx.stroke();
    if (it.rstyle === 0) {
      const horiz = it.bw >= it.bh;
      ctx.beginPath();
      if (horiz) { ctx.moveTo(cx - it.bw * k * 0.5, cy); ctx.lineTo(cx + it.bw * k * 0.5, cy); }
      else { ctx.moveTo(cx, cy - it.bh * k * 0.5); ctx.lineTo(cx, cy + it.bh * k * 0.5); }
      ctx.strokeStyle = it.ridge;
      ctx.lineWidth = 0.55;
      ctx.stroke();
    } else if (it.rstyle === 1) {
      ctx.fillStyle = 'rgba(52,60,64,.34)';
      const w = Math.min(2.4, it.bw * 0.18), h = Math.min(1.4, it.bh * 0.12);
      ctx.fillRect(cx - it.bw * 0.2 - w / 2, cy - it.bh * 0.15 - h / 2, w, h);
      ctx.fillRect(cx + it.bw * 0.2 - w / 2, cy + it.bh * 0.12 - h / 2, w, h);
    } else {
      const rw = Math.min(it.bw, it.bh) * 0.26;
      ctx.fillStyle = it.ridge;
      ctx.fillRect(cx - rw / 2, cy - rw / 2, rw, rw);
      ctx.fillStyle = it.roof;
      ctx.fillRect(cx - rw / 4, cy - rw / 4, rw / 2, rw / 2);
    }
    if (SET.weather === 'snow') {
      ctx.beginPath();
      ctx.moveTo(cx + (p[0] - cx) * k, cy + (p[1] - cy) * k);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(cx + (p[i] - cx) * k, cy + (p[i + 1] - cy) * k);
      ctx.closePath();
      ctx.fillStyle = 'rgba(238,246,255,.6)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTree(x, y, r, kind, seed) {
    const rad = kind === 2 ? r * 0.85 : r;
    ctx.fillStyle = 'rgba(28,52,24,.30)';
    ctx.fillRect(x - rad + 0.45, y - rad + 0.55, rad * 2, rad * 1.9);
    const dark = kind === 1 ? '#1f7a44' : kind === 2 ? '#2a8a3f' : '#247a3a';
    const mid = kind === 1 ? '#2e9a55' : kind === 2 ? '#3fa64c' : '#3a9d49';
    const light = kind === 1 ? '#56bf6b' : kind === 2 ? '#6cc766' : '#67c96a';
    const m = Math.max(0.7, rad * 0.78);
    ctx.fillStyle = dark;
    ctx.fillRect(x - rad, y - m, rad * 2, m * 2);
    ctx.fillRect(x - m, y - rad, m * 2, rad * 2);
    ctx.fillStyle = mid;
    ctx.fillRect(x - m, y - m, m * 2, m * 2);
    ctx.fillStyle = light;
    ctx.fillRect(x - m * 0.6, y - m * 0.64, m * 0.78, m * 0.7);
    if (SET.weather === 'snow') {
      ctx.fillStyle = 'rgba(240,248,255,.82)';
      ctx.fillRect(x - m * 0.86, y - rad + 0.05, m * 1.72, 0.6);
      ctx.fillRect(x - m * 0.62, y - m * 0.98, m * 1.24, 0.5);
      ctx.fillRect(x - m * 0.2, y - rad - 0.2, 0.6, 0.5);
    }
    if (kind === 0 && seed > 0.88) {
      ctx.fillStyle = seed > 0.95 ? '#ffd24a' : '#ffd0e0';
      ctx.fillRect(x + m * 0.15, y - m * 0.1, 0.65, 0.65);
      ctx.fillRect(x - m * 0.35, y + m * 0.35, 0.65, 0.65);
    }
  }

  function drawParkedCars(x0, y0, x1, y1) {
    for (const c of parkedCars) {
      if (c.x < x0 || c.x > x1 || c.y < y0 || c.y > y1) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.ang);
      ctx.fillStyle = 'rgba(30,38,28,.28)';
      ctx.fillRect(-c.len / 2 + 0.25, -c.wid / 2 + 0.35, c.len, c.wid);
      ctx.fillStyle = c.col;
      ctx.fillRect(-c.len / 2, -c.wid / 2, c.len, c.wid);
      ctx.fillStyle = '#27313a';
      ctx.fillRect(-c.len * 0.16, -c.wid * 0.36, c.len * 0.34, c.wid * 0.72);
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.fillRect(-c.len * 0.44, -c.wid * 0.33, c.len * 0.16, c.wid * 0.18);
      if (SET.weather === 'snow') {
        ctx.fillStyle = 'rgba(240,248,255,.68)';
        ctx.fillRect(-c.len * 0.44, -c.wid / 2 + 0.12, c.len * 0.86, c.wid * 0.42);
      }
      ctx.restore();
    }
  }

  /* Fußgänger auf den Gehwegen: laufen auf ihrer Straßenseite hin und her */
  function drawAmbientPeople(cam, rad) {
    for (const w of ambientWalkers) {
      if (Math.abs(w.x - cam.x) > rad || Math.abs(w.y - cam.y) > rad) continue;
      const d2 = Math.max(1, Math.min(w.path.len - 1, w.d + Math.sin(S.t * 0.22 + w.seed) * 3.4));
      const p = streetPoint(w.path, d2);
      const r = rightOf(p.ang);
      drawPersonAt(p.x + r[0] * w.off * w.side, p.y + r[1] * w.off * w.side, S.t * 3.1 + w.seed * 2, w.col, false);
    }
  }

  function drawWorld() {
    const camS = camCenterS();
    const cam = offsetPoint(camS, TRACK_OFF * narrowFactor(camS) + S.lat);
    const Z = S.zoom;
    const fa = freeArea();
    const reach = Math.hypot(W, H) / 2 / Z + 80;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#a2dd6c';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, fa.cy);
    ctx.rotate(-S.camAng - Math.PI / 2);
    ctx.scale(Z, Z);
    ctx.translate(-cam.x, -cam.y);

    const x0 = cam.x - reach, x1 = cam.x + reach, y0 = cam.y - reach, y1 = cam.y + reach;
    const near = [];
    const seenI = new Set();
    for (let cx = Math.floor(x0 / GC); cx <= Math.floor(x1 / GC); cx++)
      for (let cy = Math.floor(y0 / GC); cy <= Math.floor(y1 / GC); cy++) {
        const list = grid.get(cx + ',' + cy);
        if (!list) continue;
        for (const i of list) {
          if (seenI.has(i)) continue;
          seenI.add(i);
          near.push(items[i]);
        }
      }

    drawGround(x0, y0, x1, y1);
    for (const it of near) if (it.k === 'g') poly(it.p, '#5ccf62');
    for (const it of near) if (it.k === 'w') poly(it.p, '#2ec8ff', '#169bd6', 0.5);
    const isPath = t => t === 'footway' || t === 'path' || t === 'steps' ||
      t === 'bridleway' || t === 'cycleway' || t === 'track';
    /* Straßen: dunkle Kante, cremefarbener Bürgersteig, helle Fahrbahn */
    for (const it of near) if (it.k === 'r') stroke(it.p, it.c * 2 + (isPath(it.t) ? 0.9 : 3.0), '#8e8572');
    for (const it of near) if (it.k === 'r' && !isPath(it.t)) stroke(it.p, it.c * 2 + 2.2, '#efe5cb');
    for (const it of near) if (it.k === 'r') {
      stroke(it.p, it.c * 2, isPath(it.t) ? '#f0e6cb' : '#c3ccd9', isPath(it.t) ? 'butt' : 'round');
    }
    /* Gestrichelte Mittellinie auf breiten Straßen */
    ctx.save();
    ctx.strokeStyle = 'rgba(252,250,238,.62)';
    ctx.lineWidth = 0.32;
    ctx.setLineDash([1.7, 2.5]);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    for (const it of near) if (it.k === 'r' && !isPath(it.t) && it.c >= 4.2) {
      ctx.beginPath();
      ctx.moveTo(it.p[0], it.p[1]);
      for (let i = 2; i < it.p.length; i += 2) ctx.lineTo(it.p[i], it.p[i + 1]);
      ctx.stroke();
    }
    ctx.restore();
    drawPuddles();
    /* Gebäude mit Schatten und Dachdetails */
    ctx.fillStyle = 'rgba(34,50,28,.26)';
    for (const it of near) if (it.k === 'b') {
      const p = it.p;
      ctx.beginPath();
      ctx.moveTo(p[0] + 1.3, p[1] + 1.5);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] + 1.3, p[i + 1] + 1.5);
      ctx.closePath();
      ctx.fill();
    }
    for (const it of near) if (it.k === 'b') drawBuilding(it);
    drawParkedCars(x0, y0, x1, y1);
    for (const it of near) if (it.k === 't') {
      drawTree(it.p[0], it.p[1], 1.35, 0, hash2(Math.round(it.p[0] * 3), Math.round(it.p[1] * 3)));
    }
    for (const t of greenery) {
      if (t.x < x0 - 3 || t.x > x1 + 3 || t.y < y0 - 3 || t.y > y1 + 3) continue;
      drawTree(t.x, t.y, t.r, t.kind, t.seed);
    }

    drawLandmarks(x0, y0, x1, y1);
    drawTracks(S.s - 140, S.s + 140);
    drawStops();
    drawAmbientPeople(cam, reach + 4);
    drawWalkers();
    drawSites();
    drawSwitches();
    drawNarrows();
    drawSignals();
    drawCarSignals();
    drawDepot();
    drawStreetFurniture(cam, Z);
    drawLandmarkSigns(x0, y0, x1, y1);

    for (const o of oncoming) {
      if (o.s + o.len < S.s - 200 || o.s > S.s + 200) continue;
      drawTram(o.s, o.len, o.sec, o.color, -1, o.num);
    }
    for (const a of ai) {
      if (a.s < S.s - 200 || a.s - a.len > S.s + 200) continue;
      drawTram(a.s, a.len, a.sec, a.color, 1, a.num);
    }
    if (SET.double) {
      const L = veh().len;
      drawTram(S.s - L - MOD_GAP, L, veh().sec, '#ffd21a', 1, S.lineId, false, playerSkin());
    }
    drawTram(S.s, veh().len, veh().sec, '#ffd21a', 1, S.lineId, true, playerSkin());
    /* Autos und Querverkehr liegen auf derselben Ebene wie die Bahn und
       werden zuletzt gezeichnet, damit sie nicht unter dem Zug verschwinden. */
    drawStreetTraffic();
    drawCrossers();
    ctx.restore();

    drawNightAndWeather(fa);
    if (SET.night) drawNightLights(cam, Z, fa, near, x0, y0, x1, y1);
    updateLandmarkEdge(cam, Z, fa);
    drawMinimap(fa);
  }

  function drawTracks(s0, s1) {
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    for (const [w, col] of [[3.5, '#5b5442'], [2.6, '#8a7c60']]) {
      ctx.beginPath();
      for (const b of bedSegs) {
        if (b.s1 < s0 || b.s0 > s1) continue;
        ctx.moveTo(b.x0, b.y0);
        ctx.lineTo(b.x1, b.y1);
      }
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.stroke();
    }
    ctx.beginPath();
    for (const r of railSegs) {
      if (r.s0 < s0 || r.s0 > s1) continue;
      ctx.moveTo(r.x0, r.y0);
      ctx.lineTo(r.x1, r.y1);
    }
    ctx.lineWidth = 0.46;
    ctx.strokeStyle = '#eaf0f3';
    ctx.stroke();
  }

  function drawStreetTraffic() {
    for (const c of streetCars) {
      const p = streetPoint(c.path, c.d);
      const ang = c.dir > 0 ? p.ang : p.ang + Math.PI;
      /* Rechtsverkehr: Gegenrichtungen fahren auf ihrer eigenen Spur,
         statt sich auf der Mittellinie zu durchdringen. */
      const lane = c.dir > 0 ? 1 : -1;
      const lx = p.x - Math.sin(p.ang) * 1.0 * lane;
      const ly = p.y + Math.cos(p.ang) * 1.0 * lane;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(30,40,25,.3)';
      ctx.fillRect(-c.len / 2 + 0.3, -c.wid / 2 + 0.45, c.len, c.wid);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.len / 2, -c.wid / 2, c.len, c.wid);
      ctx.fillStyle = '#202a33';
      ctx.fillRect(-c.len * 0.1, -c.wid * 0.36, c.len * 0.34, c.wid * 0.72);
      if (c.braking) {
        ctx.fillStyle = '#ff5a3c';
        ctx.fillRect(-c.len / 2 + 0.15, -c.wid / 2 + 0.18, 0.35, 0.5);
        ctx.fillRect(-c.len / 2 + 0.15, c.wid / 2 - 0.68, 0.35, 0.5);
      }
      ctx.restore();
    }
  }

  function drawStops() {
    for (const st of stops) {
      if (st.s < S.s - 150 || st.s > S.s + 150) continue;
      const back = st.s - (st.plat - 12);
      const a = offsetPoint(back, TRACK_OFF + 2.0);
      const b = offsetPoint(back, TRACK_OFF + 6.0);
      const c = offsetPoint(st.s + 12, TRACK_OFF + 6.0);
      const d = offsetPoint(st.s + 12, TRACK_OFF + 2.0);
      poly([a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y], '#e6dfc9', '#7d7563', 0.6);
      const e = offsetPoint(back, TRACK_OFF + 2.5);
      const f = offsetPoint(st.s + 12, TRACK_OFF + 2.5);
      stroke([e.x, e.y, f.x, f.y], 0.6, st.skip ? '#b84a3a' : '#e8c53c');

      const sh = offsetPoint(st.s + 5, TRACK_OFF + 4.3);
      rectAt(sh.x, sh.y, sh.ang, 7.0, 2.6, '#8f9aa2', '#4b545c');
      const sg = offsetPoint(st.s - 10, TRACK_OFF + 2.8);
      rectAt(sg.x, sg.y, sg.ang, 1.6, 2.4, st.skip ? '#8a3a2e' : lineCol, '#14202a');
      if (!st.stepFree) {
        const rp = offsetPoint(st.s - 6, TRACK_OFF + 2.9);
        rectAt(rp.x, rp.y, rp.ang, 1.1, 1.1, '#2f6fb0', '#101418');
      }

      if (!st.skip) {
        /* Werbetafel, Fahrscheinautomat, Bank und Radbuegel */
        const ad = offsetPoint(st.s - 9, TRACK_OFF + 5.3);
        rectAt(ad.x, ad.y, ad.ang, 2.4, 0.75, '#e9eef0', '#39434d');
        const pc = ['#ff5d73', '#3aa0ff', '#ffc247', '#9a7ad6'][(st.poster || 0) & 3];
        ctx.save();
        ctx.translate(ad.x, ad.y); ctx.rotate(ad.ang);
        ctx.fillStyle = pc; ctx.fillRect(-0.95, -0.22, 1.9, 0.44);
        ctx.restore();
        const tm = offsetPoint(st.s + 9.6, TRACK_OFF + 5.4);
        rectAt(tm.x, tm.y, tm.ang, 0.95, 1.15, '#2b5f9e', '#132a45');
        ctx.save();
        ctx.translate(tm.x, tm.y); ctx.rotate(tm.ang);
        ctx.fillStyle = '#cfe6ff'; ctx.fillRect(-0.12, -0.4, 0.24, 0.42);
        ctx.restore();
        const bn = offsetPoint(st.s - 3.2, TRACK_OFF + 5.6);
        rectAt(bn.x, bn.y, bn.ang, 2.1, 0.55, '#8a6538', '#3e2c16');
        if (st.bike) {
          const br = offsetPoint(st.s + 6.8, TRACK_OFF + 5.7);
          ctx.save();
          ctx.translate(br.x, br.y); ctx.rotate(br.ang);
          ctx.strokeStyle = '#2b3239'; ctx.lineWidth = 0.26;
          ctx.beginPath();
          ctx.arc(-0.75, 0, 0.42, 0, Math.PI * 2);
          ctx.moveTo(1.17, 0); ctx.arc(0.75, 0, 0.42, 0, Math.PI * 2);
          ctx.moveTo(-0.75, 0); ctx.lineTo(0, -0.55); ctx.lineTo(0.75, 0);
          ctx.stroke();
          ctx.restore();
        }
        /* Zusaetzliche Wartende und eine Person, die am Bahnsteig auf und ab geht */
        if (st.event === 'markt') {
          for (let i = 0; i < 2; i++) {
            const q = offsetPoint(st.s - 6 + i * 13, TRACK_OFF + 8.4);
            rectAt(q.x, q.y, q.ang, 2.8, 1.8, '#7a4a2a', '#3d2412');
            rectAt(q.x, q.y, q.ang, 3.0, 0.7, i % 2 ? '#f3ead8' : '#c8392f', '#5a2a20');
            ctx.fillStyle = '#ffd24a';
            ctx.fillRect(q.x - 0.3, q.y - 0.3, 0.6, 0.6);
          }
        } else if (st.event === 'stadion') {
          for (let i = 0; i < 2; i++) {
            const q = offsetPoint(st.s - 8 + i * 16, TRACK_OFF + 7.6);
            ctx.save();
            ctx.translate(q.x, q.y); ctx.rotate(q.ang);
            ctx.fillStyle = '#262b31'; ctx.fillRect(-0.12, -1.3, 0.24, 2.6);
            ctx.fillStyle = i % 2 ? '#f2cf1b' : '#17191d'; ctx.fillRect(0.12, -1.3, 1.7, 1.0);
            ctx.fillStyle = i % 2 ? '#17191d' : '#f2cf1b'; ctx.fillRect(0.12, -0.55, 1.7, 0.25);
            ctx.restore();
          }
        }
        for (let i = 0; i < (st.extra || 0); i++) {
          const q = offsetPoint(st.s - 1 + i * 1.7, TRACK_OFF + (i % 2 ? 3.25 : 4.75));
          const ecols = st.event === 'stadion' ? ['#1a1c20', '#f2cf1b', '#2b2f36', '#e8c31e']
            : st.event === 'markt' ? ['#a8383a', '#2f6f5a', '#b07a2c', '#4a5a8a']
            : ['#7a4b6b', '#3d6a58', '#6a5a2d', '#445b7a'];
          drawPersonAt(q.x, q.y, S.t * 1.8 + st.walkSeed + i, ecols[(i + (st.poster || 0)) & 3], false);
        }
        const wv = 0.5 + 0.5 * Math.sin(S.t * 0.42 + st.walkSeed);
        const wl = offsetPoint(st.s - 10 + wv * 20, TRACK_OFF + 3.15);
        drawPersonAt(wl.x, wl.y, S.t * 10 + st.walkSeed, '#d0d7de', false);
      }

      const n = Math.min(st.event ? 10 : 8, st.wait + (S.boardStop === st ? S.board : 0));
      const wcols = st.event === 'stadion' ? ['#17191d', '#f2cf1b', '#24272d', '#e8c31e']
        : st.event === 'markt' ? ['#a8383a', '#2f6f5a', '#b07a2c', '#4a5a8a']
        : ['#37506b', '#6b3750', '#4a5c37', '#5b4a2f'];
      for (let i = 0; i < n; i++) {
        const p = offsetPoint(st.s - 9 + (i % 6) * 2.3, TRACK_OFF + 3.9 + (i % 2) * 0.9);
        drawPersonAt(p.x, p.y, S.t * 2.2 + i * 1.7, wcols[i % 4], false);
      }
    }
  }

  function drawPersonAt(x, y, phase, color, arm) {
    const step = Math.sin(phase) * 0.3;
    ctx.fillStyle = '#20262c';
    ctx.fillRect(x - 0.45 + step, y + 0.55, 0.32, 0.8);
    ctx.fillRect(x + 0.13 - step, y + 0.55, 0.32, 0.8);
    ctx.fillStyle = color;
    ctx.fillRect(x - 0.55, y - 0.55, 1.1, 1.25);
    ctx.fillStyle = '#e3bd93';
    ctx.fillRect(x - 0.4, y - 1.55, 0.8, 0.82);
    ctx.fillStyle = '#2b333b';
    ctx.fillRect(x - 0.42, y - 1.74, 0.84, 0.24);
    if (arm) {
      ctx.fillStyle = color;
      ctx.fillRect(x + 0.55, y - 1.3, 0.3, 1.15);
      ctx.fillStyle = '#e3bd93';
      ctx.fillRect(x + 0.56, y - 1.58, 0.29, 0.3);
    }
    if (SET.weather === 'rain') {
      const uc = ['#d94f4f', '#3f6fb0', '#e0b23a', '#7a5b8f', '#2f8f6a'][Math.abs(Math.round(x * 7 + y * 11)) % 5];
      ctx.fillStyle = '#2b333b';
      ctx.fillRect(x - 0.08, y - 2.45, 0.16, 0.95);
      ctx.fillStyle = uc;
      ctx.fillRect(x - 1.05, y - 2.56, 2.1, 0.42);
      ctx.fillRect(x - 0.72, y - 2.9, 1.44, 0.38);
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.fillRect(x - 0.55, y - 2.86, 0.5, 0.16);
    }
  }

  function drawWalkers() {
    for (const w of S.walkers) {
      if (w.st.s < S.s - 160 || w.st.s > S.s + 160 || w.delay > 0) continue;
      const t = Math.min(1, w.t);
      const e = t * t * (3 - 2 * t);
      const p = offsetPoint(w.s0 + (w.s1 - w.s0) * e, w.off0 + (w.off1 - w.off0) * e);
      drawPersonAt(p.x, p.y, S.t * 10 + w.seed, w.color, false);
    }
  }

  function drawSites() {
    for (const si of sites) {
      if (si.s1 < S.s - 140 || si.s0 > S.s + 200) continue;
      for (let s = si.s0; s < si.s1; s += 10) {
        for (const side of [-1, 1]) {
          const p = offsetPoint(s, side * 3.6);
          rectAt(p.x, p.y, p.ang, 2.4, 0.8, ((s / 10) | 0) % 2 ? '#e8642c' : '#f1e9d8', '#5b3a24');
        }
        if (((s / 10) | 0) % 2 === 0) {
          const bp = offsetPoint(s + 1.5, 3.6);
          drawBeacon(bp.x, bp.y);
        }
      }
    }
  }

  function drawSignals() {
    /* Signale muessen auch bei Standard-Zoom klar lesbar sein: die Leinwand
       rendert intern klein, deshalb Mindestgroesse auf dem Schirm. Die
       Innenkante bleibt 2,55 m neben der Gleismitte, das Gehaeuse waechst
       nach aussen. */
    const k = Math.max(1, Math.min(2.4, 22 * K / (4.6 * S.zoom)));
    for (const g of signals) {
      if (g.s < S.s - 160 || g.s > S.s + 280) continue;
      /* Das Gehaeuse steht quer zum Gleis: der liegende Balken liegt damit
         auch auf dem Schirm quer zur Fahrtrichtung, der senkrechte laengs. */
      const p = offsetPoint(g.s, TRACK_OFF + 2.55 + 2.3 * k);
      const asp = signalAspect(g);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang + Math.PI / 2);
      ctx.scale(k, k);
      /* Mast */
      ctx.fillStyle = '#1a2028';
      ctx.fillRect(-0.16, -1.05, 0.32, 2.1);
      /* Schatten */
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(-2.4, -1.4, 4.8, 2.8);
      /* Gehäuse: heller Rahmen, dunkler Kasten */
      ctx.fillStyle = '#f7f2e2';
      ctx.fillRect(-2.3, -1.25, 4.6, 2.5);
      ctx.fillStyle = '#0c1620';
      ctx.fillRect(-2.1, -1.05, 4.2, 2.1);
      /* Drei Formen statt Farben: liegender Balken = Halt, senkrechter
         Balken = Fahrt, Schraege = Abzweig. Nur die aktive Form leuchtet
         weiss, die anderen bleiben dunkel. */
      const slots = [['halt', -1.25], ['free', 0], ['turn', 1.25]];
      for (const [id, cx] of slots) {
        const on = (id === 'halt' && asp === 'halt') ||
          (id === 'free' && asp === 'free') ||
          (id === 'turn' && (asp === 'left' || asp === 'right'));
        if (on) {
          ctx.fillStyle = 'rgba(247,245,236,0.16)';
          ctx.beginPath();
          ctx.arc(cx, 0, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.save();
        ctx.translate(cx, 0);
        const form = () => {
          ctx.beginPath();
          if (id === 'halt') {
            ctx.rect(-0.62, -0.23, 1.24, 0.46);
          } else if (id === 'free') {
            ctx.rect(-0.23, -0.72, 0.46, 1.44);
          } else {
            ctx.save();
            ctx.rotate(asp === 'right' ? Math.PI / 4 : -Math.PI / 4);
            ctx.rect(-0.59, -0.19, 1.18, 0.38);
            ctx.restore();
          }
        };
        if (on) {
          form();
          ctx.fillStyle = '#f7f5ec';
          ctx.fill();
        } else {
          /* Auch die dunklen Formen bleiben als Umriss erkennbar – sonst
             wirkt das Gehaeuse wie eine leere helle Platte. */
          form();
          ctx.strokeStyle = 'rgba(190,208,218,0.30)';
          ctx.lineWidth = 0.07;
          ctx.stroke();
        }
        ctx.restore();
      }
      if (g.major && g.kind === 'cross') {
        /* Erkenner-Platte "A" – aussen neben dem Gehaeuse, damit sie keine
           der drei Formen ueberdeckt. */
        ctx.fillStyle = '#f7f5ec';
        ctx.fillRect(2.38, -0.22, 0.44, 0.44);
        ctx.fillStyle = '#0c1620';
        ctx.fillRect(2.47, -0.15, 0.07, 0.3);
        ctx.fillRect(2.59, -0.15, 0.07, 0.3);
        ctx.fillRect(2.47, 0.0, 0.19, 0.06);
      }
      ctx.restore();
    }
  }

  /* Rote und gruene Autolampen an jeder Zufahrt. Sie zeigen dieselbe Phase,
     nach der die Autos fahren; die Haltlinie liegt vor dem Gleisbereich. */
  function drawCarSignals() {
    const k = Math.max(1, Math.min(2.2, 18 * K / (4.6 * S.zoom)));
    for (const cr of crossings) {
      if (cr.sMax < S.s - 170 || cr.sMin > S.s + 200) continue;
      const green = carGreen(cr);
      for (const arm of cr.roads) {
        for (const dir of [-1, 1]) {
          const e = armEntry(arm, dir, XC.carMaxLen, XC.carMaxWid);
          /* Haltlinie dort, wo die Front eines Max-Autos mit stopPad Abstand
             steht; bei sehr kurzen Zufahrten am sichtbaren Strassenanfang,
             damit jede Zufahrt ihre Ampel bekommt. */
          const dFront = Math.max(0.8, Math.min(arm.road.len - 0.8, e.dIn + dir * (XC.carMaxLen / 2 - XC.stopPad)));
          const p0 = streetPoint(arm.road, dFront);
          const r = rightOf(p0.ang);
          const laneO = dir * XC.laneOff;
          const sx = p0.x + r[0] * laneO, sy = p0.y + r[1] * laneO;
          /* Haltlinie quer zur Fahrspur */
          stroke([sx - r[0] * 1.15, sy - r[1] * 1.15, sx + r[0] * 1.15, sy + r[1] * 1.15],
            0.32, 'rgba(246,248,242,0.85)', 'butt');
          /* Pfosten mit Rot- und Gruenlampe rechts neben der Spur */
          const dSig = Math.max(0.5, Math.min(arm.road.len - 0.5, dFront - dir * 0.6));
          const ps = streetPoint(arm.road, dSig);
          const lat = dir * (XC.laneOff + 1.8);
          ctx.save();
          ctx.translate(ps.x + r[0] * lat, ps.y + r[1] * lat);
          ctx.rotate(ps.ang);
          ctx.scale(k, k);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(-0.95, -0.55, 1.9, 1.1);
          ctx.fillStyle = '#101820';
          ctx.fillRect(-0.85, -0.45, 1.7, 0.9);
          ctx.fillStyle = '#e8e4d6';
          ctx.fillRect(-0.85, -0.45, 0.18, 0.9);
          for (const [lx, col, on] of [[-0.38, '#ff3b30', !green], [0.38, '#35e06a', green]]) {
            if (on) {
              ctx.fillStyle = col;
              ctx.beginPath(); ctx.arc(lx, 0, 0.26, 0, Math.PI * 2); ctx.fill();
              ctx.globalAlpha = 0.25;
              ctx.beginPath(); ctx.arc(lx, 0, 0.46, 0, Math.PI * 2); ctx.fill();
              ctx.globalAlpha = 1;
            } else {
              ctx.fillStyle = '#33262a';
              ctx.beginPath(); ctx.arc(lx, 0, 0.26, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.restore();
        }
      }
    }
  }

  function drawSwitches() {
    for (const sw of switches) {
      if (sw.s < S.s - 90 || sw.s > S.s + 320) continue;
      const branch = sw.req === 'L' ? 1 : -1;
      let prev = null;
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const p = offsetPoint(sw.s + t * 18, TRACK_OFF + t * 8 * branch);
        if (prev) {
          stroke([prev.x, prev.y, p.x, p.y], 2.2, '#736a58', 'butt');
          stroke([prev.x, prev.y, p.x, p.y], 0.4, '#eaf0f3', 'butt');
        }
        prev = p;
      }
      const lp = offsetPoint(sw.s - 1.5, TRACK_OFF + 2.4);
      rectAt(lp.x, lp.y, lp.ang, 1.6, 2.6, sw.set === sw.req ? '#4ef07a' : '#ff4b3a', '#11161a');
      ctx.save();
      ctx.translate(lp.x, lp.y);
      ctx.rotate(lp.ang);
      ctx.fillStyle = '#101418';
      ctx.beginPath();
      if (sw.req === 'L') {
        ctx.moveTo(-0.75, 0); ctx.lineTo(0.35, -0.75); ctx.lineTo(0.35, 0.75);
      } else {
        ctx.moveTo(0.75, 0); ctx.lineTo(-0.35, -0.75); ctx.lineTo(-0.35, 0.75);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawNarrows() {
    for (const nz of narrows) {
      if (nz.s1 < S.s - 170 || nz.s0 > S.s + 170) continue;
      const free = !narrowBusy(nz);
      if (nz.kind === 'bau') {
        for (let s = nz.s0 + 2; s < nz.s1; s += 9) {
          for (const side of [-1, 1]) {
            const p = offsetPoint(s, side * 3.3);
            rectAt(p.x, p.y, p.ang, 2.6, 0.8, ((s / 9) | 0) % 2 ? '#e8642c' : '#f1e9d8', '#5b3a24');
          }
          if (((s / 9) | 0) % 2 === 0) {
            const bp = offsetPoint(s + 1.2, 3.3);
            drawBeacon(bp.x, bp.y);
          }
        }
      }
      /* Einfahrsignal an beiden Enden des eingleisigen Abschnitts.
         Mindestgroesse auf dem Schirm, damit die Balkenformen bei
         Standard-Zoom klar erkennbar sind; der Mastfuss bleibt am Gleis. */
      const ek = Math.max(1, Math.min(4.4, 16 * K / (0.98 * 2 * S.zoom)));
      const ends = nz.kind === 'single'
        ? [[nz.s0 - 22, 1], [nz.s1 + 22, -1]]
        : [[nz.s0 - 20, 1]];
      for (const [s, side] of ends) {
        const p = offsetPoint(s, side * (3.4 + (ek - 1) * 0.98));
        /* Mast */
        ctx.fillStyle = '#1a2028';
        ctx.fillRect(p.x - 0.18 * ek, p.y - 1.2 * ek, 0.36 * ek, 2.4 * ek);
        /* Schatten */
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(p.x + 0.2 * ek, p.y + 0.24 * ek, 1.05 * ek, 0, Math.PI * 2);
        ctx.fill();
        /* Gehäuse */
        ctx.fillStyle = '#f7f2e2';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 0.98 * ek, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0c1620';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 0.8 * ek, 0, Math.PI * 2);
        ctx.fill();
        /* Form statt Farbe: senkrechter Balken = frei, liegender = Halt. */
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.ang + Math.PI / 2);
        ctx.fillStyle = '#f7f5ec';
        if (free) {
          ctx.fillRect(-0.16 * ek, -0.52 * ek, 0.32 * ek, 1.04 * ek);
        } else {
          ctx.fillRect(-0.52 * ek, -0.16 * ek, 1.04 * ek, 0.32 * ek);
        }
        ctx.restore();
      }
    }
  }

  function drawDepot() {
    if (total - S.s > 120 || S.s > total + 40) return;
    const p = offsetPoint(total - 26, TRACK_OFF + 9);
    rectAt(p.x, p.y, p.ang, 26, 14, '#6f7a83', '#3b464f');
    const q = offsetPoint(total - 6, TRACK_OFF + 3.2);
    rectAt(q.x, q.y, q.ang, 3.2, 1.5, '#e8c53c', '#11161a');
  }

  function drawCrossers() {
    for (const c of crossers) {
      if (Math.abs(c.s - S.s) > 130) continue;
      const p = offsetPoint(c.s, c.off);
      if (c.kind === 'car') {
        const ang = p.ang + Math.PI / 2 * c.dir;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(20,25,30,.25)';
        ctx.fillRect(-2.3 + 0.25, -1.1 + 0.35, 4.6, 2.2);
        ctx.fillStyle = c.color;
        ctx.fillRect(-2.3, -1.1, 4.6, 2.2);
        ctx.fillStyle = '#202a33';
        ctx.fillRect(0.6, -0.75, 1.2, 1.5);
        ctx.restore();
      } else if (c.kind === 'bike') {
        rectAt(p.x, p.y, p.ang + Math.PI / 2, 1.9, 0.5, '#22282e', null);
        drawPersonAt(p.x, p.y - 0.15, S.t * 8 + (c.seed || 0), c.color, false);
      } else {
        drawPersonAt(p.x, p.y, S.t * 9 + (c.seed || 0), c.color, c.yield);
      }
    }
  }

  /* ------------------------------------------------------------- Fahrzeuge */
  const SPR = {};
  function sprite(color, skin) {
    /* Sprite in derselben Pixelauflösung wie die Welt: 2x bzw. 3x der
       alten 34x10-Vorlage, alle Rechtecke bleiben ganze Pixel. */
    const R = K >= 2.5 ? 3 : 2;
    const stCol = skin ? (skin.stripe === 'line' ? lineCol : skin.stripe) : '#f4f7f2';
    const key = (skin ? 'skin:' + skin.id + ':' + stCol : color) + '|' + R;
    if (SPR[key]) return SPR[key];
    const mw = 34, mh = 10;
    const c = document.createElement('canvas');
    c.width = mw * R; c.height = mh * R;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.scale(R, R);
    const body = skin ? skin.body : color;
    const win = skin ? (skin.win || '#1e2b38') : '#1e2b38';
    const trim = skin ? (skin.trim || '#2a3a4a') : '#2a3a4a';
    g.fillStyle = body; g.fillRect(0, 0, mw, mh);
    g.fillStyle = skin ? (skin.roof || body) : 'rgba(255,255,255,.22)';
    g.fillRect(1, 1, mw - 2, 1);
    g.fillStyle = win;
    g.fillRect(2, 2, mw - 4, 2);
    g.fillRect(2, 7, mw - 4, 2);
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let x = 8; x < mw - 5; x += 11) { g.fillRect(x, 2, 1, 2); g.fillRect(x, 7, 1, 2); }
    g.fillStyle = stCol;
    g.fillRect(1, 4, mw - 2, 1);
    if (skin) {
      g.fillStyle = skin.stripe2 || 'rgba(0,0,0,.18)';
      g.fillRect(1, 5, mw - 2, 1);
      /* Türmarken, Pantograf und Dachgeräte */
      g.fillStyle = trim;
      for (const dx of [6, 17, 28]) g.fillRect(dx, 4, 1, 2);
      g.fillRect(15, 5, 4, 1); g.fillRect(16, 3, 2, 1);
      g.fillStyle = skin.roof || body;
      g.fillRect(3, 5, 2, 1); g.fillRect(29, 5, 2, 1);
      if (skin.style === 'dots') {
        g.fillStyle = skin.dot;
        for (const q of [[4, 1], [12, 8], [21, 1], [26, 8], [30, 3], [9, 9]]) g.fillRect(q[0], q[1], 1, 1);
      } else if (skin.style === 'stars') {
        g.fillStyle = skin.dot;
        for (const q of [[4, 1], [11, 9], [22, 1], [8, 8], [29, 9], [12, 1], [25, 8]]) g.fillRect(q[0], q[1], 1, 1);
        g.fillStyle = '#ffd21a'; g.fillRect(19, 9, 1, 1); g.fillRect(2, 8, 1, 1);
      } else if (skin.style === 'snow') {
        g.fillStyle = '#ffffff';
        for (const q of [[4, 1], [11, 9], [20, 1], [27, 9], [7, 8], [15, 9], [24, 8], [30, 8]]) g.fillRect(q[0], q[1], 1, 1);
        for (let x = 4; x < mw - 3; x += 4) g.fillRect(x, 4, 1, 1);
      } else if (skin.style === 'ribs') {
        g.fillStyle = 'rgba(0,0,0,.12)';
        for (let x = 3; x < mw - 2; x += 5) g.fillRect(x, 1, 1, 1);
      }
    }
    g.fillStyle = '#101418';
    g.fillRect(0, 0, mw, 1); g.fillRect(0, mh - 1, mw, 1);
    g.fillRect(0, 0, 1, mh); g.fillRect(mw - 1, 0, 1, mh);
    g.fillStyle = trim;
    g.fillRect(0, 3, 2, 4); g.fillRect(mw - 2, 3, 2, 4);
    SPR[key] = c;
    return c;
  }

  function destLabel() {
    if (S.depotRun) return String(S.lineId) + ' BETRIEBSHOF';
    let name = '';
    if (S.story && S.story.toName) name = S.story.toName;
    else if (stops.length) name = stops[stops.length - 1].name;
    let d = stopBase(name).split(',')[0].split('/')[0].trim();
    d = d.replace(/\bStraße\b/g, 'Str.').replace(/\bPlatz\b/g, 'Pl.').replace(/\bBahnhof\b/g, 'Bhf.');
    if (d.length > 13) {
      const cut = d.slice(0, 13);
      const sp = cut.lastIndexOf(' ');
      d = sp > 3 ? cut.slice(0, sp) : d.slice(0, 12).replace(/[-.\s]+$/, '') + '.';
    }
    return String(S.lineId) + ' ' + d.toUpperCase();
  }
  function drawTram(front, L, sec, color, dir, num, isPlayer, skin) {
    const secLen = (L - MOD_GAP * (sec - 1)) / sec;
    const vw = TRAM_W * 1.02;
    const mods = [];
    for (let i = 0; i < sec; i++) {
      const rd = i * (secLen + MOD_GAP);
      const p1 = sample(front - dir * rd);
      const p2 = sample(front - dir * (rd + secLen));
      const ang = Math.atan2(p1.y - p2.y, p1.x - p2.x);
      const midS = front - dir * (rd + secLen / 2);
      const r = rightOf(ang);
      const o = TRACK_OFF * narrowFactor(midS) + (isPlayer ? S.lat : 0);
      mods.push({ x: (p1.x + p2.x) / 2 + r[0] * o, y: (p1.y + p2.y) / 2 + r[1] * o, ang, len: secLen });
    }
    for (const m of mods) {
      ctx.save();
      ctx.translate(m.x + 0.35, m.y + 0.45);
      ctx.rotate(m.ang);
      ctx.fillStyle = 'rgba(40,50,30,.32)';
      ctx.fillRect(-m.len / 2, -vw / 2, m.len, vw);
      ctx.restore();
    }
    for (const m of mods) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.ang);
      ctx.fillStyle = '#2c2611';
      ctx.fillRect(m.len / 2, -TRAM_W * 0.52, MOD_GAP, TRAM_W * 1.04);
      ctx.drawImage(sprite(color, skin), -m.len / 2, -vw / 2, m.len, vw);
      ctx.restore();
    }
    const f = sample(front);
    const fAng = dir > 0 ? f.ang : f.ang + Math.PI;
    const r = rightOf(fAng);
    const o = TRACK_OFF * narrowFactor(front) + (isPlayer ? S.lat : 0);
    ctx.save();
    ctx.translate(f.x + r[0] * o, f.y + r[1] * o);
    ctx.rotate(fAng);
    ctx.fillStyle = '#1b2836';
    ctx.fillRect(-0.6, -TRAM_W / 2 + 0.22, 0.65, TRAM_W - 0.44);
    ctx.fillStyle = '#ffe9a3';
    ctx.fillRect(0.05, -0.55, 0.5, 0.55);
    ctx.fillRect(0.05, 0.05, 0.5, 0.55);
    ctx.restore();

    if (isPlayer && mods.length) {
      const m = mods[0];
      const sh = 0.95, sw = TRAM_W - 0.25;
      const sx0 = m.len / 2 - 2.85;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.ang);
      ctx.fillStyle = '#0d141b';
      ctx.fillRect(sx0, -sw / 2, sh, sw);
      ctx.strokeStyle = '#3b4853';
      ctx.lineWidth = 0.12;
      ctx.strokeRect(sx0, -sw / 2, sh, sw);
      ctx.translate(sx0 + sh / 2, 0);
      ctx.rotate(Math.PI / 2);
      ctx.font = '800 ' + (sh * 0.72).toFixed(2) + 'px ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd24a';
      ctx.fillText(destLabel(), 0, 0.05, sw - 0.2);
      ctx.restore();
    }

    if (isPlayer) {
      const lp = offsetPoint(front, TRACK_OFF * narrowFactor(front) + S.lat);
      rectAt(lp.x, lp.y, f.ang, 1.2, 0.9, lineCol, '#101418');
    }
  }

  /* --------------------------------------------------- Wetter, Nacht, Karte */
  function drawNightAndWeather(fa) {
    const wx = SET.weather;
    if (wx === 'snow') {
      ctx.fillStyle = 'rgba(238,246,255,.14)';
      ctx.fillRect(0, 0, W, H);
    }
    if (SET.night) {
      ctx.fillStyle = 'rgba(8,14,34,.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, fa.bot, 0, fa.bot - 80 * K);
      g.addColorStop(0, 'rgba(255,236,170,.30)');
      g.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 7 * K, fa.bot);
      ctx.lineTo(W / 2 + 7 * K, fa.bot);
      ctx.lineTo(W / 2 + 36 * K, fa.bot - 84 * K);
      ctx.lineTo(W / 2 - 36 * K, fa.bot - 84 * K);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (wx === 'fog') {
      ctx.fillStyle = 'rgba(214,222,226,.30)';
      ctx.fillRect(0, 0, W, H);
    }
    if (wx === 'rain') {
      ctx.fillStyle = 'rgba(64,86,106,.16)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(198,226,248,.55)';
      const pr = Math.max(1, Math.round(K));
      for (let i = 0; i < 44; i++) {
        const x = Math.round((i * 37 * K + S.t * 90 * K * (i % 3 + 1)) % (W + 10 * K) - 5 * K);
        const y = Math.round((i * 23 * K + S.t * 150 * K * (i % 2 + 1)) % (H + 10 * K) - 5 * K);
        ctx.fillRect(x, y, pr, 4 * pr);
      }
    } else if (wx === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      const pr = Math.max(1, Math.round(K));
      for (let i = 0; i < 40; i++) {
        const x = Math.round((i * 19 * K + S.t * 12 * K * (i % 3 + 1)) % (W + 6 * K) - 3 * K);
        const y = Math.round((i * 13 * K + S.t * 22 * K) % (H + 6 * K) - 3 * K);
        ctx.fillRect(x, y, pr, pr);
      }
    } else if (wx === 'leaf') {
      const pr = Math.max(1, Math.round(K));
      for (let i = 0; i < 16; i++) {
        const x = Math.round((i * 31 * K + S.t * 26 * K * (i % 2 + 1)) % (W + 8 * K) - 4 * K);
        const y = Math.round((i * 17 * K + S.t * 34 * K) % (H + 8 * K) - 4 * K);
        ctx.fillStyle = i % 2 ? '#c98a2e' : '#a85f22';
        ctx.fillRect(x, y, pr + (pr > 1 ? 1 : 1.5), pr);
      }
    }
  }

  /* ------------------------------------------------- Wahrzeichen-Zeichnung */
  function drawLmShape(sh) {
    if (sh.t === 'poly') {
      const p = sh.p;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.closePath();
      if (sh.f && sh.f !== 'rgba(0,0,0,0)') { ctx.fillStyle = sh.f; ctx.fill(); }
      if (sh.s) { ctx.strokeStyle = sh.s; ctx.lineWidth = sh.w || 0.5; ctx.lineJoin = 'round'; ctx.stroke(); }
    } else if (sh.t === 'circ') {
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, sh.r, 0, Math.PI * 2);
      if (sh.f && sh.f !== 'rgba(0,0,0,0)') { ctx.fillStyle = sh.f; ctx.fill(); }
      if (sh.s) { ctx.strokeStyle = sh.s; ctx.lineWidth = sh.w || 0.5; ctx.stroke(); }
    } else if (sh.t === 'line') {
      const p = sh.p;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.strokeStyle = sh.c;
      ctx.lineWidth = sh.w;
      ctx.lineCap = sh.d || 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }
  function drawLandmarks(x0, y0, x1, y1) {
    for (const lm of landmarksNear) {
      const r = lm.ref, b = r.bb;
      if (b && (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1)) continue;
      for (const sh of r.shapes) drawLmShape(sh);
      if (r.anim) for (const a of r.anim) {
        if (a.t !== 'fountain') continue;
        const k = ((S.t + Math.abs(a.x || 0) * 0.01) * 0.5) % 1;
        ctx.lineWidth = 0.34;
        ctx.strokeStyle = 'rgba(228,246,255,' + (0.65 * (1 - k)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r * (0.25 + 0.7 * k), 0, Math.PI * 2); ctx.stroke();
        const k2 = (k + 0.5) % 1;
        ctx.strokeStyle = 'rgba(228,246,255,' + (0.5 * (1 - k2)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r * (0.2 + 0.55 * k2), 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
  }

  /* Weit entfernte Wahrzeichen (Semperoper, Frauenkirche, Grosser Garten ...)
     liegen ausserhalb des Bildes. Ein goldener Zeiger am Bildrand zeigt in
     Blickrichtung darauf, mit Name und Abstand. Als DOM-Element, weil Text
     auf der 192x108-Leinwand nicht lesbar waere. */
  let edgeLast = '';
  function updateLandmarkEdge(cam, Z, fa) {
    const el = $('lmEdge');
    if (!el) return;
    if (!S.started || S.finished || S.paused || !landmarksNear.length) {
      if (edgeLast) { el.classList.remove('on'); edgeLast = ''; }
      return;
    }
    const a = S.camAng + Math.PI / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const cx = W / 2, cy = fa.cy;
    const hw = W / 2 - 6 * K, hh = Math.max(8 * K, fa.h / 2 - 8 * K);
    let best = null;
    for (const lm of landmarksNear) {
      const ds = lm.s - S.s, range = lm.ref.far ? 470 : 320;
      if (ds < -25 || ds > range || S.spotted.has(lm.ref.id)) continue;
      const dx = lm.ref.x - cam.x, dy = lm.ref.y - cam.y;
      const sx = (dx * ca + dy * sa) * Z, sy = (-dx * sa + dy * ca) * Z;
      if (Math.abs(sx) < hw && Math.abs(sy) < hh) continue;
      best = { lm, sx, sy };
      break;
    }
    if (!best) { if (edgeLast) { el.classList.remove('on'); edgeLast = ''; } return; }
    const { lm, sx, sy } = best;
    const t = Math.min(Math.abs(sx) > 0.01 ? hw / Math.abs(sx) : 99,
                       Math.abs(sy) > 0.01 ? hh / Math.abs(sy) : 99);
    const px = Math.max(8 * K, Math.min(W - 8 * K, cx + sx * t));
    const py = Math.max(fa.top + 7 * K, Math.min(fa.bot - 7 * K, cy + sy * t));
    const side = px < cx - hw * 0.45 ? 'l' : px > cx + hw * 0.45 ? 'r' : 'c';
    const label = (lm.ref.short || lm.ref.name) + ' · ' +
      Math.max(10, Math.round(lm.d / 10) * 10) + ' m';
    const key = side + '|' + label;
    if (key !== edgeLast) {
      edgeLast = key;
      el.dataset.side = side;
      $('lmEdgeTxt').textContent = label;
    }
    el.style.left = (px / W * 100).toFixed(2) + '%';
    el.style.top = (py / H * 100).toFixed(2) + '%';
    el.classList.add('on');
  }

  /* Kleine braune Hinweistafeln am Gleis: Pfeil in die Richtung, in der das
     Wahrzeichen liegt, dazu sein Name. */
  function drawLandmarkSigns(x0, y0, x1, y1) {
    for (const lm of landmarksNear) {
      if (lm.ref.bridge || lm.d > 280) continue;
      const ss = lm.s - 17;
      if (ss < S.s - 34 || ss > S.s + 150) continue;
      const side = lm.side < 0 ? -1 : 1;
      const short = lm.ref.short || lm.ref.name;
      ctx.save();
      ctx.font = '700 0.82px ui-monospace, Menlo, Consolas, monospace';
      const full = ctx.measureText(short).width;
      const tw = Math.min(5.4, full);
      const w = tw + 2.5, h = 1.9;
      /* Rechte Kante bleibt ausserhalb des Gleisbetts, damit die Tafel
         nicht ueber die Schienen ragt. */
      const p = offsetPoint(ss, -(TRACK_OFF + 2.4 + w / 2));
      if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) { ctx.restore(); continue; }
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang + Math.PI / 2);
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(-w / 2 + 0.3, -h / 2 + 0.35, w, h);
      ctx.fillStyle = '#5d3c1f';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#f2e7cf';
      ctx.lineWidth = 0.18;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      const ax = side < 0 ? -w / 2 + 1.25 : w / 2 - 1.25;
      ctx.fillStyle = '#ffd24a';
      ctx.beginPath();
      ctx.moveTo(ax + side * 0.72, 0);
      ctx.lineTo(ax - side * 0.26, -0.62);
      ctx.lineTo(ax - side * 0.26, 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff6e2';
      ctx.textAlign = side < 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(short, side < 0 ? -w / 2 + 2.0 : w / 2 - 2.0, 0.08, tw);
      ctx.restore();
    }
  }

  /* Strassenlaternen: bei Tag nur die Pfosten, bei Nacht das Licht. */
  function drawStreetFurniture(cam, Z) {
    const rad = Math.hypot(W, H) / (2 * Z) + 7;
    for (const l of streetLamps) {
      if (Math.abs(l.x - cam.x) > rad || Math.abs(l.y - cam.y) > rad) continue;
      ctx.fillStyle = '#2b3239';
      ctx.fillRect(l.x - 0.2, l.y - 0.2, 0.4, 0.4);
      ctx.fillStyle = '#efe2ad';
      ctx.fillRect(l.x - 0.42, l.y - 0.42, 0.84, 0.84);
    }
  }

  function drawBeacon(x, y) {
    const on = Math.sin(S.t * 5.2) > 0;
    ctx.fillStyle = '#3a2c12';
    ctx.fillRect(x - 0.55, y - 0.55, 1.1, 1.1);
    if (on) {
      ctx.fillStyle = 'rgba(255,196,60,.24)';
      ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd34d';
    } else ctx.fillStyle = '#8a6418';
    ctx.fillRect(x - 0.34, y - 0.34, 0.68, 0.68);
  }

  /* ---------------------------------------------------- Licht bei Nacht */
  const GLOW = {};
  function hexA(hex, a) {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function glowSprite(col) {
    if (GLOW[col]) return GLOW[col];
    const c = document.createElement('canvas');
    c.width = 48; c.height = 48;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, hexA(col, 0.95));
    gr.addColorStop(0.28, hexA(col, 0.42));
    gr.addColorStop(1, hexA(col, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 48, 48);
    GLOW[col] = c;
    return c;
  }
  function glowAt(x, y, r, col, a, sx, sy, rot) {
    const img = glowSprite(col);
    ctx.globalAlpha = a;
    if (sx) {
      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      ctx.drawImage(img, -sx * 0.22, -sy / 2, sx, sy);
      ctx.restore();
    } else ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  /* Additive Lichtschicht nach der Nachtabdunklung: Laternen, Fenster,
     Scheinwerfer, Signale, Weichenlaternen und angestrahlte Wahrzeichen. */
  function drawNightLights(cam, Z, fa, near, x0, y0, x1, y1) {
    ctx.save();
    ctx.translate(W / 2, fa.cy);
    ctx.rotate(-S.camAng - Math.PI / 2);
    ctx.scale(Z, Z);
    ctx.translate(-cam.x, -cam.y);
    ctx.globalCompositeOperation = 'lighter';
    const inView = (x, y, pad) => x > x0 - pad && x < x1 + pad && y > y0 - pad && y < y1 + pad;

    for (const l of streetLamps) {
      if (!inView(l.x, l.y, 9)) continue;
      glowAt(l.x, l.y, 6.2, '#ffd27a', 0.34);
      glowAt(l.x, l.y, 1.2, '#fff2c8', 0.85);
    }
    for (const it of near) if (it.k === 'b' && it.win) {
      for (const w of it.win) {
        if (!inView(w[0], w[1], 4)) continue;
        ctx.fillStyle = w[2] ? '#ffd88a' : '#ffedc2';
        ctx.globalAlpha = 0.85;
        ctx.fillRect(w[0] - 0.45, w[1] - 0.45, 0.9, 0.9);
        ctx.globalAlpha = 1;
        glowAt(w[0], w[1], 2.4, '#ffcf7a', 0.38);
      }
    }
    for (const st of stops) {
      if (st.skip || st.s < S.s - 170 || st.s > S.s + 190) continue;
      const p = offsetPoint(st.s + 5, TRACK_OFF + 4.6);
      if (inView(p.x, p.y, 8)) { glowAt(p.x, p.y, 6.4, '#ffd99a', 0.32); glowAt(p.x, p.y, 1.1, '#fff5d6', 0.9); }
      const a = offsetPoint(st.s - 9, TRACK_OFF + 5.3);
      if (inView(a.x, a.y, 6)) glowAt(a.x, a.y, 3.4, '#cfe6ff', 0.26);
    }
    const kS = Math.max(1, Math.min(2.4, 22 * K / (4.6 * Z)));
    for (const g of signals) {
      if (g.s < S.s - 170 || g.s > S.s + 280) continue;
      const p = offsetPoint(g.s, TRACK_OFF + 2.55 + 2.3 * kS);
      const asp = signalAspect(g);
      if (asp !== 'halt') glowAt(p.x, p.y, 4.4 * kS, '#fff4d0', 0.44);
      else glowAt(p.x, p.y, 3.4 * kS, '#ffe2b0', 0.24);
    }
    for (const cr of crossings) {
      if (cr.sMax < S.s - 170 || cr.sMin > S.s + 200) continue;
      const col = carGreen(cr) ? '#36e06a' : '#ff3b30';
      for (const arm of cr.roads) for (const dir of [-1, 1]) {
        const e = armEntry(arm, dir, XC.carMaxLen, XC.carMaxWid);
        const dFront = Math.max(0.8, Math.min(arm.road.len - 0.8, e.dIn + dir * (XC.carMaxLen / 2 - XC.stopPad)));
        const dSig = Math.max(0.5, Math.min(arm.road.len - 0.5, dFront - dir * 0.6));
        const ps = streetPoint(arm.road, dSig);
        const r = rightOf(ps.ang);
        const lat = dir * (XC.laneOff + 1.8);
        const sx = ps.x + r[0] * lat, sy = ps.y + r[1] * lat;
        if (inView(sx, sy, 5)) glowAt(sx, sy, 3.2, col, 0.5);
      }
    }
    for (const sw of switches) {
      if (sw.s < S.s - 100 || sw.s > S.s + 330) continue;
      const lp = offsetPoint(sw.s - 1.5, TRACK_OFF + 2.4);
      glowAt(lp.x, lp.y, 2.7, sw.set === sw.req ? '#4ef07a' : '#ff4b3a', 0.5);
    }
    const bl = 0.2 + 0.5 * Math.max(0, Math.sin(S.t * 5.2));
    for (const si of sites) if (si.s1 > S.s - 140 && si.s0 < S.s + 200) {
      for (let s = si.s0 + 2; s < si.s1; s += 18) {
        const p = offsetPoint(s, 3.6);
        if (inView(p.x, p.y, 5)) glowAt(p.x, p.y, 2.5, '#ffb233', bl);
      }
    }
    for (const nz of narrows) if (nz.kind === 'bau' && nz.s1 > S.s - 170 && nz.s0 < S.s + 170) {
      for (let s = nz.s0 + 2; s < nz.s1; s += 18) {
        const p = offsetPoint(s, 3.3);
        if (inView(p.x, p.y, 5)) glowAt(p.x, p.y, 2.5, '#ffb233', bl);
      }
    }
    for (const lm of landmarksNear) {
      const r = lm.ref;
      if (!r.lights) continue;
      const b = r.bb;
      if (b && (b[2] < x0 - 14 || b[0] > x1 + 14 || b[3] < y0 - 14 || b[1] > y1 + 14)) continue;
      for (const q of r.lights) glowAt(q[0], q[1], q[2], q[3], q[2] >= 10 ? 0.42 : 0.28);
    }
    const headGlow = (s, dir) => {
      const nf = narrowFactor(s);
      const fp = offsetPoint(s, dir > 0 ? TRACK_OFF * nf : -TRACK_OFF * nf);
      if (!inView(fp.x, fp.y, 30)) return;
      const ang = sample(s).ang + (dir > 0 ? 0 : Math.PI);
      glowAt(fp.x, fp.y, 2.2, '#fff6dc', 0.9);
      glowAt(fp.x, fp.y, 11, '#ffe9b8', 0.22, 18, 10, ang);
    };
    for (const o of oncoming) {
      if (o.s + o.len < S.s - 200 || o.s > S.s + 200) continue;
      headGlow(o.s, -1);
      const rp = offsetPoint(o.s + o.len, -TRACK_OFF * narrowFactor(o.s + o.len));
      if (inView(rp.x, rp.y, 6)) glowAt(rp.x, rp.y, 2.4, '#ff4636', 0.5);
    }
    for (const a of ai) {
      if (a.s < S.s - 200 || a.s - a.len > S.s + 200) continue;
      headGlow(a.s, 1);
      const rp = offsetPoint(a.s - a.len, TRACK_OFF * narrowFactor(a.s - a.len));
      if (inView(rp.x, rp.y, 6)) glowAt(rp.x, rp.y, 2.2, '#ff4636', 0.4);
    }
    headGlow(S.s, 1);
    {
      const rs = S.s - tlen();
      const rp = offsetPoint(rs, TRACK_OFF * narrowFactor(rs));
      if (inView(rp.x, rp.y, 6)) glowAt(rp.x, rp.y, 2.4, '#ff4636', 0.45);
    }
    for (const c of streetCars) {
      const p = streetPoint(c.path, c.d);
      const lane = c.dir > 0 ? 1 : -1;
      const cx = p.x - Math.sin(p.ang) * XC.laneOff * lane;
      const cy = p.y + Math.cos(p.ang) * XC.laneOff * lane;
      if (!inView(cx, cy, 14)) continue;
      const ta = c.dir > 0 ? p.ang : p.ang + Math.PI;
      const fx = Math.cos(p.ang) * c.dir * c.len * 0.42, fy = Math.sin(p.ang) * c.dir * c.len * 0.42;
      glowAt(cx + fx, cy + fy, 3.4, '#fff2cc', 0.26, 9, 4.2, ta);
      glowAt(cx - fx, cy - fy, 1.9, '#ff4030', 0.38);
    }
    for (const c of crossers) {
      if (c.kind !== 'car' || Math.abs(c.s - S.s) > 130) continue;
      const p = offsetPoint(c.s, c.off);
      if (!inView(p.x, p.y, 12)) continue;
      const ang = p.ang + Math.PI / 2 * c.dir;
      glowAt(p.x + Math.cos(ang) * 2.2, p.y + Math.sin(ang) * 2.2, 2.4, '#fff2cc', 0.3, 6, 3.2, ang);
      glowAt(p.x - Math.cos(ang) * 2.2, p.y - Math.sin(ang) * 2.2, 1.6, '#ff4030', 0.36);
    }
    ctx.restore();
  }

  function drawMinimap(fa) {
    if (!bounds || !mapPts.length) return;
    ctx.save();
    const p = K;
    const w = 48 * p, h = 16 * p, x = 4 * p, y = fa.top + 2 * p;
    ctx.fillStyle = 'rgba(8,13,18,.78)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#33414c';
    ctx.lineWidth = 0.5 * p;
    ctx.strokeRect(x, y, w, h);
    /* Dezente Rasterlinien füllen die Karte */
    ctx.strokeStyle = 'rgba(120,160,180,.13)';
    ctx.lineWidth = 0.4 * p;
    ctx.beginPath();
    for (let i = 1; i < 4; i++) { const gx = x + w * i / 4; ctx.moveTo(gx, y + p); ctx.lineTo(gx, y + h - p); }
    for (let i = 1; i < 3; i++) { const gy = y + h * i / 3; ctx.moveTo(x + p, gy); ctx.lineTo(x + w - p, gy); }
    ctx.stroke();
    const bw = Math.max(1, bounds.x1 - bounds.x0), bh = Math.max(1, bounds.y1 - bounds.y0);
    const k = Math.min((w - 5 * p) / bw, (h - 5 * p) / bh);
    const ox = x + 2.5 * p + ((w - 5 * p) - bw * k) / 2, oy = y + 2.5 * p + ((h - 5 * p) - bh * k) / 2;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < mapPts.length; i += 2) {
      const px = ox + (mapPts[i] - bounds.x0) * k;
      const py = oy + (mapPts[i + 1] - bounds.y0) * k;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(4,8,12,.85)';
    ctx.lineWidth = 2.4 * p;
    ctx.stroke();
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1.1 * p;
    ctx.stroke();
    /* Alle Halte als kleine Punkte */
    for (const st of stops) {
      if (st.skip) continue;
      const q = sample(Math.max(0, Math.min(total, st.s)));
      const px = ox + (q.x - bounds.x0) * k, py = oy + (q.y - bounds.y0) * k;
      ctx.fillStyle = st.served ? 'rgba(255,255,255,.92)' : 'rgba(235,245,250,.62)';
      ctx.fillRect(px - 0.7 * p, py - 0.7 * p, 1.4 * p, 1.4 * p);
    }
    for (const lm of landmarksNear) {
      const q = sample(Math.max(0, Math.min(total, lm.s)));
      const px = ox + (q.x - bounds.x0) * k, py = oy + (q.y - bounds.y0) * k;
      const on = S.spotted && S.spotted.has(lm.ref.id);
      ctx.fillStyle = on ? '#ffd24a' : 'rgba(255,210,74,.5)';
      ctx.fillRect(px - 1.0 * p, py - 1.0 * p, 2.0 * p, 2.0 * p);
    }
    /* Start und Ziel */
    const q0 = sample(0), q1 = sample(total);
    ctx.fillStyle = '#eaf2f8';
    ctx.fillRect(ox + (q0.x - bounds.x0) * k - 0.8 * p, oy + (q0.y - bounds.y0) * k - 0.8 * p, 1.6 * p, 1.6 * p);
    ctx.fillStyle = lineCol;
    ctx.fillRect(ox + (q1.x - bounds.x0) * k - 1.1 * p, oy + (q1.y - bounds.y0) * k - 1.1 * p, 2.2 * p, 2.2 * p);
    const pp = sample(S.s);
    const px = ox + (pp.x - bounds.x0) * k, py = oy + (pp.y - bounds.y0) * k;
    ctx.fillStyle = '#0a0f14';
    ctx.fillRect(px - 1.8 * p, py - 1.8 * p, 3.6 * p, 3.6 * p);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - 1.2 * p, py - 1.2 * p, 2.4 * p, 2.4 * p);
    ctx.restore();
  }

  /* ---------------------------------------------------------------- HUD */
  let toastTimer = 0;
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('on');
    toastTimer = 2.6;
  }
  function showMsg(text, cls) {
    const el = $('msg');
    el.textContent = text;
    el.className = 'on ' + (cls || '');
    S.msgT = 4.2;
    const t = $('toast');
    if (t) { t.classList.remove('on'); toastTimer = 0; }
  }
  /* ---------------- Ansagen im Dresdner Stil (Sprachsynthese) --------------
     Die DVB nutzt in ihren Bahnen eine Frauenstimme und seit 2020
     Sprachsynthese. Originalaufnahmen sind nicht frei verfügbar; hier werden
     die echten Ansagetexte ("Nächste Haltestelle: …", Umstiegshinweise)
     über die Systemstimme gesprochen, bevorzugt mit einer Frauenstimme. */
  let voicePick = null, voiceTried = false;
  function pickVoice() {
    if (voiceTried) return voicePick;
    if (!('speechSynthesis' in window)) { voiceTried = true; return null; }
    let vs = [];
    try { vs = speechSynthesis.getVoices() || []; } catch (e) {}
    if (!vs.length) return null;
    voiceTried = true;
    const de = vs.filter(v => /^de([-_]|$)/i.test(v.lang || ''));
    const pool = de.length ? de : vs;
    const pref = /anna|katja|hedda|petra|marlene|vicki|kerstin|ingrid|klara|google deutsch|female|weiblich/i;
    const bad = /markus|stefan|yannick|hans|male|männlich/i;
    voicePick = pool.find(v => pref.test(v.name || '')) || pool.find(v => !bad.test(v.name || '')) || pool[0] || null;
    return voicePick;
  }
  if ('speechSynthesis' in window) {
    try { speechSynthesis.addEventListener('voiceschanged', () => { voiceTried = false; }); } catch (e) {}
  }
  function say(text) {
    if (!SET.voice || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      u.rate = 0.97;
      u.pitch = 1.02;
      const v = pickVoice();
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  function stopSpoken(name) {
    return name
      .replace(/\s*\(([^)]+)\)/g, ', $1')
      .replace(/\s*\/\s*/g, ' ');
  }
  const stopBase = (name) => name.replace(/\s*\([^)]*\)/g, '').replace(/\s*\/.*$/, '').trim();
  let stopLineIdx = null;
  function linesAtStop(name) {
    if (!stopLineIdx) {
      stopLineIdx = new Map();
      for (const id of Object.keys(LINES || {})) {
        for (const st of LINES[id].stops || []) {
          const key = stopBase(st.name);
          if (!stopLineIdx.has(key)) stopLineIdx.set(key, new Set());
          stopLineIdx.get(key).add(String(id));
        }
      }
    }
    return Array.from(stopLineIdx.get(stopBase(name)) || []).sort((a, b) => +a - +b);
  }
  /* Umstiegshinweise wie in der echten Ansage: Linien am Halt, Übergang
     zur S-Bahn und am Hauptbahnhof zum Fern- und Regionalverkehr. */
  function transferText(st) {
    const others = linesAtStop(st.name).filter(id => id !== String(S.lineId));
    const bits = [];
    if (/^Hauptbahnhof(?!\s+Nord)/i.test(st.name)) bits.push('Übergang zum Fern- und Regionalverkehr');
    else if (/^S-Bahnhof/i.test(st.name)) bits.push('Übergang zur S-Bahn');
    if (others.length) {
      const list = others.length === 1 ? others[0]
        : others.slice(0, -1).join(', ') + ' und ' + others[others.length - 1];
      bits.push((others.length === 1 ? 'Umsteigemöglichkeit zur Linie ' : 'Umsteigemöglichkeiten zu den Linien ') + list);
    }
    return bits.length ? ' ' + bits.join('. ') + '.' : '';
  }
  function announceNext(st) {
    if (!st) return;
    const tr = transferText(st);
    const ev = st.event ? (st.event === 'stadion' ? ' Achtung, großer Andrang zum Heimspiel.' : ' Achtung, großer Andrang zum Markt.') : '';
    showMsg('Nächste Haltestelle: ' + st.name + (tr ? ' ·' + tr : '') + (st.event ? ' · Andrang' : ''));
    S.msgT = Math.max(S.msgT, st.event ? 6.5 : 5.5);
    say('Nächste Haltestelle: ' + stopSpoken(st.name) + '.' + tr + ev);
  }
  function nextRealStop() {
    for (const st of stops) {
      if (S.story && st.s > S.story.toS + 2) return null;
      if (st.s > S.s + 4) {
        if (st.skip) continue;
        return st;
      }
    }
    return null;
  }

  /* Klingel wie in Dresden: zwei helle Glockenschläge, "ding-dong" */
  let ac = null, acGain = null;
  function audioCtx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      acGain = ac.createGain();
      acGain.gain.value = 0.2;
      acGain.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  /* Fahrgeräusch: tiefes Brummen, das mit Tempo und Fahrstufe steigt.
     Wird erst mit der ersten Eingabe gestartet (Autoplay-Sperre der Browser). */
  let eng = null;
  function engineNode() {
    if (eng) return eng;
    const c = audioCtx();
    if (!c) return null;
    const o1 = c.createOscillator();
    const o2 = c.createOscillator();
    const filt = c.createBiquadFilter();
    const g = c.createGain();
    o1.type = 'sawtooth';
    o2.type = 'triangle';
    filt.type = 'lowpass';
    filt.frequency.value = 260;
    filt.Q.value = 4;
    g.gain.value = 0;
    o1.connect(filt);
    o2.connect(filt);
    filt.connect(g);
    g.connect(acGain);
    o1.start();
    o2.start();
    eng = { o1, o2, filt, g };
    return eng;
  }
  function updateEngine() {
    if (!SET.sfx || !S.started || S.finished) {
      if (eng && ac) eng.g.gain.setTargetAtTime(0, ac.currentTime, 0.2);
      return;
    }
    const e = engineNode();
    if (!e) return;
    const t = ac.currentTime;
    const kmh = Math.abs(S.v) * 3.6;
    const thr = Math.max(0, Math.min(1, LEV.val));
    const f = 44 + kmh * 2.1 + thr * 22;
    e.o1.frequency.setTargetAtTime(f, t, 0.12);
    e.o2.frequency.setTargetAtTime(f * 2.01, t, 0.12);
    e.filt.frequency.setTargetAtTime(240 + kmh * 14 + thr * 260, t, 0.15);
    e.g.gain.setTargetAtTime(0.010 + Math.min(0.045, kmh / 70 * 0.045) + thr * 0.018, t, 0.18);
  }
  function ringBell(vol = 1) {
    const c = audioCtx();
    if (!c) return;
    const t0 = c.currentTime;
    const hit = (f, t) => {
      [[1, 0.22], [2.01, 0.09], [2.98, 0.045]].forEach(([mul, g]) => {
        const o = c.createOscillator();
        const gn = c.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f * mul, t);
        gn.gain.setValueAtTime(0.0001, t);
        gn.gain.exponentialRampToValueAtTime(g * vol, t + 0.008);
        gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        o.connect(gn);
        gn.connect(acGain);
        o.start(t);
        o.stop(t + 0.65);
      });
    };
    hit(1174.7, t0);        /* ding */
    hit(987.8, t0 + 0.17);  /* dong */
  }
  function bell() {
    if (S.decide) return;
    ringBell(1);
    if (S.tut) S.tut.belled = true;
    if (S.story && S.started) S.story.bells++;
    if (S.started && !S.finished) S.stats.bells++;
    const crossed = clearCrossers();
    const cars = crossed.cars + clearStreetCars();
    const walkers = crossed.walkers;
    if (walkers) S.score += 20 * walkers;
    const parts = [];
    if (walkers) parts.push(walkers === 1 ? 'Fußgänger geht zurück' : walkers + ' weichen zurück');
    if (cars) parts.push(cars === 1 ? 'Auto räumt das Gleis' : cars + ' Autos räumen das Gleis');
    if (parts.length) toast('Klingel · ' + parts.join(' · ') + (walkers ? ' · +' + 20 * walkers : ''));
    const b = $('btnBell');
    if (b) {
      b.classList.add('ring');
      setTimeout(() => b.classList.remove('ring'), 320);
    }
  }

  /* Form statt Farbe: 'halt' = liegender Balken, 'free' = senkrechter Balken,
     'left'/'right' = Schräge zum Abzweig. */
  function signalAspect(g) {
    if (g.kind === 'stop') return S.doors > 0.05 ? 'halt' : 'free';
    if (S.signalFail > 0) return 'free';
    /* Die Vorrangschaltung darf eine Kreuzung nicht freigeben: dort gilt allein
       die Phase, sonst faehrt die Bahn bei Querverkehrs-Gruen. */
    if (g.prio && g.kind !== 'cross') return 'free';
    const blocked = crossers.some(c => !c.cleared && Math.abs(c.s - g.s) < 16 && Math.abs(c.off) < 13);
    if (blocked) return 'halt';
    if (g.kind === 'cross' && g.cross) return tramGreen(g.cross) ? 'free' : 'halt';
    const sw = nextSwitch();
    if (sw && sw.s > g.s && sw.s - g.s < 30) return sw.req === 'L' ? 'left' : 'right';
    const t = (S.t + g.phase) % 32;
    return t < 25 ? 'free' : 'halt';
  }
  function nextSignal() {
    let best = null;
    for (const g of signals) if (g.s > S.s - 3 && (!best || g.s < best.s)) best = g;
    return best;
  }
  function nextSwitch() {
    let best = null;
    for (const sw of switches) if (sw.s > S.s - 2 && (!best || sw.s < best.s)) best = sw;
    return best;
  }
  function narrowBusy(nz) {
    return oncoming.some(o => o.s < nz.s1 + 14 && o.s + o.len > nz.s0 - 26);
  }
  function siteAt(s) {
    return sites.find(si => s >= si.s0 && s <= si.s1) || null;
  }
  function nextSite() {
    let best = null;
    for (const si of sites) if (si.s1 > S.s && (!best || si.s0 < best.s0)) best = si;
    return best;
  }
  function nextStop() {
    for (const st of stops) {
      if (S.story && st.s > S.story.toS + 2) return null;
      if (st.s > S.s + 4) return st;
    }
    return null;
  }
  function stopsAt() {
    return stops.find(st => Math.abs(st.s - S.s) < STOP_WIN) || null;
  }

  /* Haltestelle, deren Bahnsteig der Zug gerade ueberdeckt. */
  function stopAtPlatform() {
    for (const st of stops) {
      if (st.served || st.skip) continue;
      const a = st.s - st.plat + 12;
      if (S.s >= a - 6 && S.s - tlen() <= st.s + 12 + 6) return st;
    }
    return null;
  }
  function planAt(s) {
    let n = 0;
    for (const st of stops) if (st.s < s) n++;
    let x = 0;
    /* Rotphasen an signalisierten Kreuzungen sind im Fahrplan eingeplant */
    for (const c of crossings) if (c.sig && c.s < s) x++;
    return s / 8.2 + n * 14 + x * 8.0;
  }
  function planDelta() {
    /* Bezugspunkt ist der Start der aktuellen Fahrt. Bei einer Geschichte
       beginnt die Schicht mitten auf der Linie, deshalb wird der
       Fahrplan-Nullpunkt beim Start gesetzt. */
    const base = S.planBase != null ? S.planBase : planAt(line.start || 40);
    return S.t - (planAt(S.s) - base);
  }
  function planTxt(d) {
    const v = Math.round(d);
    return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v) + ' s';
  }

  const INC_TEXTS = [
    'Fahrgast ohne gültigen Fahrschein',
    'Durchsage: Bitte beim Einsteigen auf die Stufe achten',
    'Fahrgast mit sperrigem Gepäck blockiert den Gang',
    'Tourist fragt nach dem Weg zum Zwinger',
    'Zeitungsverkäufer steigt zu',
    'Schaffner krank – Fahrgäste kontrollieren sich selbst',
  ];
  const FLAVOR = [
    'Funk: Leitstelle, wir sind planmäßig unterwegs.',
    'Funk: Sperrung am Altmarkt, Umleitung wird geprüft.',
    'Durchsage: Bitte beim Aussteigen auf Radfahrer achten.',
    'Funk: Ein Wagen der Linie 3 meldet Verspätung.',
    'Durchsage: Wegen Bauarbeiten fährt die Linie 9 Umleitung.',
    'Funk: Haltestelle wird barrierefrei ausgebaut.',
    'Durchsage: Fundsache – ein Regenschirm wartet am Fahrerstand.',
  ];

  /* Tagesaufträge: drei kleine Aufgaben je freier Fahrt */
  const TASK_DEFS = [
    { id: 'bell', label: '3× klingeln', kind: 'do', stat: 'bells', goal: 3, reward: 40 },
    { id: 'sand', label: '1× sanden', kind: 'do', stat: 'sand', goal: 1, reward: 30 },
    { id: 'conn', label: 'Anschluss halten', kind: 'do', stat: 'conn', goal: 1, reward: 50, need: () => stops.some(st => st.connLine) },
    { id: 'red', label: 'Kein Rotlicht', kind: 'avoid', stat: 'reds', reward: 60 },
    { id: 'punct', label: 'Alle Halte pünktlich', kind: 'avoid', stat: 'late', reward: 60 },
    { id: 'stops', label: 'Keinen Halt verpassen', kind: 'avoid', stat: 'missed', reward: 50 },
    { id: 'doors', label: 'Türen nur am Bahnsteig', kind: 'avoid', stat: 'badDoors', reward: 40 },
    { id: 'mood', label: 'Stimmung ≥ 75', kind: 'end', stat: 'mood', goal: 75, reward: 50 },
  ];
  function setupTasks() {
    S.tasks = [];
    if (S.story || (S.tut && !S.tut.done) || S.depotRun) return;
    const rng = mulberry32((hashStr(S.lineId + '|tasks') + (CAREER.trips || 0) * 7919) >>> 0);
    const pool = TASK_DEFS.filter(d => !d.need || d.need());
    while (pool.length && S.tasks.length < Math.min(3, pool.length)) {
      const d = pool.splice(Math.floor(rng() * pool.length), 1)[0];
      S.tasks.push({ id: d.id, label: d.label, reward: d.reward, kind: d.kind, stat: d.stat, goal: d.goal || 1, done: false, failed: false, progress: 0 });
    }
  }
  function updateTaskProgress() {
    for (const t of S.tasks) {
      if (t.done || t.failed) continue;
      if (t.kind === 'do') {
        t.progress = Math.min(t.goal, S.stats[t.stat] || 0);
        if (t.progress >= t.goal) {
          t.done = true; S.score += t.reward;
          toast('Auftrag erfüllt: ' + t.label + ' · +' + t.reward);
        }
      } else if (t.kind === 'avoid' && (S.stats[t.stat] || 0) > 0) {
        t.failed = true;
      }
    }
  }
  function finishTasks() {
    for (const t of S.tasks) {
      if (t.done || t.failed) continue;
      if (t.kind === 'avoid') { t.done = true; S.score += t.reward; }
      else if (t.kind === 'end') {
        const ok = t.stat === 'mood' ? S.mood >= t.goal : true;
        if (ok) { t.done = true; S.score += t.reward; } else t.failed = true;
      } else t.failed = true;
    }
  }

  /* Entscheidungen bei Vorfällen: kurze Fragen mit zwei Wegen */
  const CHOICES = [
    { id: 'faint', title: 'Fahrgast ohnmächtig', sub: 'Was tut die Leitstelle?', opts: [
      { label: 'NOTRUF', primary: true, run: () => { S.score += 60; S.mood = Math.min(100, S.mood + 8); S.t += 25; toast('Rettung gerufen · +60'); say('Rettungswagen angefordert.'); } },
      { label: 'WEITERFAHREN', run: () => { S.score -= 40; S.mood = Math.max(0, S.mood - 15); toast('Weitergefahren · −40'); } },
    ] },
    { id: 'wallet', title: 'Fundsache im Wagen', sub: 'Ein Geldbeutel liegt auf dem Sitz. Was tust du?', opts: [
      { label: 'ABGEBEN', primary: true, run: () => { S.score += 50; S.mood = Math.min(100, S.mood + 6); toast('Beim Fundbüro abgegeben · +50'); say('Fundsache gemeldet.'); } },
      { label: 'EINSTECKEN', run: () => { S.score -= 60; S.mood = Math.max(0, S.mood - 12); toast('Geldbeutel eingesteckt · −60'); } },
    ] },
    { id: 'ticket', title: 'Fahrgast ohne Fahrschein', sub: 'Ein Fahrgast hat keinen gültigen Fahrschein.', opts: [
      { label: 'LÖSEN LASSEN', primary: true, run: () => { S.score += 30; S.mood = Math.min(100, S.mood + 5); S.t += 8; toast('Fahrschein gelöst · +30'); } },
      { label: 'RAUSSETZEN', run: () => { S.score -= 30; S.mood = Math.max(0, S.mood - 10); toast('Fahrgast rausgesetzt · −30'); } },
    ] },
    { id: 'child', title: 'Kind allein im Wagen', sub: 'Ein Kind sitzt allein und weiß nicht weiter.', opts: [
      { label: 'LEITSTELLE RUFEN', primary: true, run: () => { S.score += 60; S.mood = Math.min(100, S.mood + 8); S.t += 20; toast('Leitstelle gerufen · +60'); say('Leitstelle informiert. Bitte warten.'); } },
      { label: 'AUSSTEIGEN LASSEN', run: () => { S.score -= 40; S.mood = Math.max(0, S.mood - 12); toast('Allein aussteigen lassen · −40'); } },
    ] },
    { id: 'crowd', title: 'Andrang an der Tür', sub: 'Viele Fahrgäste drängen sich an der Tür. Was tust du?', opts: [
      { label: 'WARTEN', primary: true, run: () => { S.score += 30; S.mood = Math.min(100, S.mood + 6); S.t += 12; toast('Gewartet · +30'); } },
      { label: 'SOFORT SCHLIESSEN', run: () => { S.score -= 30; S.mood = Math.max(0, S.mood - 10); toast('Türen geschlossen · −30'); } },
    ] },
  ];
  let lastChoiceId = null;
  function showChoice(c) {
    S.decide = { t: 0 };
    ctxShow(c.title, c.sub, c.opts.map(o => ({ label: o.label, primary: !!o.primary, fn: o.run })), true);
  }
  function triggerChoice(id) {
    if (id) {
      const c = CHOICES.find(x => x.id === id);
      if (c) { lastChoiceId = c.id; showChoice(c); return; }
    }
    let pool = CHOICES.filter(x => x.id !== lastChoiceId);
    if (!pool.length) pool = CHOICES;
    const c = pool[Math.floor(Math.random() * pool.length)];
    lastChoiceId = c.id;
    showChoice(c);
  }

  /* Anschlusssicherung: an großen Halten kurz auf eine verspätete Linie warten */
  function updateConnection(dt) {
    if ((S.tut && !S.tut.done) || S.depotRun) return;
    if (!S.conn) {
      for (const st of stops) {
        if (st.connAsked || st.skip || st.served || !st.connLine) continue;
        if (S.story && st.s > S.story.toS - 2) continue;
        const gap = st.s - S.s;
        if (gap > 30 && gap < 280) {
          st.connAsked = true;
          S.conn = { st, line: st.connLine, need: st.connWait, left: st.connWait };
          showMsg('Leitstelle: Anschluss zur Linie ' + st.connLine + ' – bitte ' + st.connWait + ' s am Halt warten.', 'story');
          S.msgT = Math.max(S.msgT, 6);
          say('Achtung, Anschluss zur Linie ' + st.connLine + '. Bitte am Halt warten.');
          break;
        }
      }
    }
    const c = S.conn;
    if (!c) return;
    const st = c.st;
    const waiting = st.served && S.v < 0.3 && S.doors > 0.5;
    if (waiting) {
      c.left = Math.max(0, c.left - dt);
      if (c.left <= 0) {
        S.conn = null;
        S.connHeld++;
        S.stats.conn++;
        S.score += 60; S.mood = Math.min(100, S.mood + 5);
        toast('Anschluss gehalten · +60');
        showMsg('Anschluss zur Linie ' + c.line + ' hergestellt. Weiterfahrt.', 'good');
        say('Anschluss hergestellt.');
        return;
      }
    }
    const passed = S.s - tlen() > st.s + 14;
    const leftEarly = st.served && !waiting && S.doors < 0.05 && S.v > 0.8;
    if (passed || leftEarly) {
      S.conn = null;
      S.connMissed++;
      S.score -= 30; S.mood = Math.max(0, S.mood - 5);
      toast('Anschluss verpasst · −30');
      showMsg('Anschluss zur Linie ' + c.line + ' verpasst.', 'bad');
    }
  }

  function updateHud() {
    if (!line) return;
    const nxt = nextStop();
    if (S.depotRun) {
      $('nextStop').textContent = 'Betriebshof';
      $('nextDist').textContent = Math.max(0, Math.round(total - S.s)) + ' m';
    } else {
      $('nextStop').textContent = nxt ? nxt.name : (S.story ? 'Ziel: ' + S.story.toName : 'Betriebshof');
      $('nextDist').textContent = nxt ? Math.max(0, Math.round(nxt.s - S.s)) + ' m'
        : (S.story ? Math.max(0, Math.round(S.story.toS - S.s)) + ' m' : Math.max(0, Math.round(total - S.s)) + ' m');
    }

    $('bar').classList.toggle('story', !!S.story && !S.story.done);
    const storyRow = $('storyRow');
    if (S.story && !S.story.done) {
      const st0 = S.story, ch0 = st0.ch;
      const seg = storySeg(st0);
      const doneN = seg ? seg.served : 0;
      const bellGoal = ch0.goals.find(g => g.key === 'bell');
      storyRow.classList.remove('hidden');
      $('storyTitle').textContent = 'KAP. ' + ch0.no + ' · ' + ch0.title;
      $('storyGoal').textContent = doneN + '/' + (seg ? seg.need : 0) + ' Halte · Ziel ' +
        Math.max(0, Math.round(st0.toS - S.s)) + ' m · ' + planTxt(planDelta()) +
        (bellGoal ? ' · Klingel ' + st0.bells + '/' + (bellGoal.n || 2) : '');
    } else {
      storyRow.classList.add('hidden');
      clearStoryBeat();
    }
    const taskRow = $('taskRow'), taskList = $('taskList');
    const showTasks = !!S.tasks.length && S.started && !S.story && !S.depotRun && !S.finished && !(S.tut && !S.tut.done);
    if (taskRow) {
      taskRow.classList.toggle('hidden', !showTasks);
      if (showTasks) {
        while (taskList.children.length < S.tasks.length) taskList.appendChild(document.createElement('span'));
        while (taskList.children.length > S.tasks.length) taskList.removeChild(taskList.lastChild);
        S.tasks.forEach((t, i) => {
          const el = taskList.children[i];
          const prog = t.kind === 'do' ? ' ' + (t.done ? t.goal : t.progress) + '/' + t.goal : '';
          const txt = (t.done ? '✓ ' : t.failed ? '✕ ' : '○ ') + t.label + prog;
          if (el.textContent !== txt) el.textContent = txt;
          const cls = t.done ? 'done' : t.failed ? 'failed' : '';
          if (el.className !== cls) el.className = cls;
        });
      }
    }
    const kmh = Math.round(S.v * 3.6);
    $('speed').textContent = kmh;
    $('speedBar').style.width = Math.min(100, (S.v / veh().vmax) * 100) + '%';
    $('speedBar').style.background = kmh > Math.round(veh().vmax * 3.6) - 1 ? '#ff8a5c' : '';
    $('vmax').textContent = Math.round(veh().vmax * 3.6) + ' km/h max';
    $('score').textContent = S.score;
    $('pax').textContent = S.pax + ' Fahrgäste';
    $('btnLine').textContent = S.lineId;
    $('btnLine').style.background = lineCol;
    $('btnLine').style.color = '#101010';
    $('btnLine').title = 'Linie ' + S.lineId + ' · ' + (S.dir < 0 ? 'Rückrichtung' : 'Hinrichtung');
    $('btnVeh').textContent = veh().name + (SET.double ? ' ×2' : '');
    $('moodBar').style.width = S.mood + '%';
    $('moodBar').style.background = S.mood > 65 ? '#4ef07a' : S.mood > 35 ? '#ffd21a' : '#ff6a4f';

    const d = planDelta();
    $('planChip').textContent = planTxt(d);
    $('planChip').className = 'chip ' + (Math.abs(d) <= 25 ? 'ok' : Math.abs(d) <= 60 ? 'warn' : 'bad');
    const cc = S.conn, connChip = $('connChip');
    if (connChip) {
      if (cc) {
        connChip.textContent = 'ANSCHLUSS ' + cc.line + ' · ' + Math.ceil(cc.left) + ' s';
        connChip.className = 'chip ' + (cc.left <= 5 ? 'bad' : 'warn');
      } else connChip.className = 'chip warn hidden';
    }

    const st = stopsAt();
    const open = S.doors > 0.5;
    $('doors').classList.toggle('open', open);
    $('btnDoor').classList.toggle('on', S.doorTarget > 0.5);
    if (S.doors > 0.9) {
      $('doorHead').textContent = 'Türen offen';
      $('doorSub').textContent = S.board > 0 || S.alight > 0
        ? 'Fahrgastwechsel · ' + (S.board + S.alight) + ' offen'
        : 'schließen zum Weiterfahren';
    } else if (S.doors > 0.02) {
      $('doorHead').textContent = 'Türen bewegen sich';
      $('doorSub').textContent = '…';
    } else {
      $('doorHead').textContent = 'Türen geschlossen';
      $('doorSub').textContent = st ? (st.skip ? 'Halt entfällt' : 'halt: TÜREN drücken') : 'an der Haltestelle halten';
    }

    const g = nextSignal();
    const sigEl = $('sig');
    if (g && g.s - S.s < 280) {
      const a = signalAspect(g);
      const lbl = a === 'halt' ? 'HALT' : a === 'left' ? 'LINKS' : a === 'right' ? 'RECHTS' : 'FAHRT';
      sigEl.className = 'sig ' + (a === 'halt' ? 'halt' : a === 'left' ? 'left' : a === 'right' ? 'right' : 'free');
      sigEl.textContent = lbl + ' ' + Math.max(0, Math.round(g.s - S.s)) + ' m';
    } else {
      sigEl.className = 'sig off';
      sigEl.textContent = '—';
    }

    const sw = nextSwitch();
    const swNear = sw && sw.s - S.s < 900;
    $('swInfo').textContent = swNear ? Math.round(sw.s - S.s) + ' m · ' + (sw.req === 'L' ? '◀' : '▶') : '—';
    $('weiche').classList.toggle('warn', !!swNear && sw.set !== sw.req && sw.s - S.s < 320);
    $('btnSwL').classList.toggle('on', !!swNear && sw.set === 'L');
    $('btnSwR').classList.toggle('on', !!swNear && sw.set === 'R');

    const bauSite = nextSite();
    if (bauSite && bauSite.s0 - S.s < 260) $('bauChip').classList.remove('hidden');
    else $('bauChip').classList.add('hidden');

    $('wxChip').textContent = WX[SET.weather].label + (SET.night ? ' · NACHT' : '');
    $('prioChip').classList.toggle('hidden', !signals.some(g2 => g2.prio && g2.s > S.s - 10 && g2.s < S.s + 240));

    const chips = $('cars');
    if (chips) {
      for (const b of chips.children) {
        const i = +b.dataset.car;
        if (i >= S.car.length) continue;
        const onCar = S.car[i] > 0.5;
        const atPlat = !st || carOnPlatform(i, st);
        b.className = onCar ? 'on' : atPlat ? '' : 'bad';
      }
    }

    $('btnSifa').textContent = !SET.sifa ? 'SIFA AUS' : S.sifaDead ? 'SIFA !' : 'SIFA ' + Math.ceil(S.sifa);
    $('btnSifa').classList.toggle('alert', SET.sifa && (S.sifaDead || S.sifa < 8));
    $('btnSifa').classList.toggle('off', !SET.sifa);
    $('btnSand').textContent = S.sand > 0 ? 'SAND ✓' : S.sandCd > 0 ? 'SAND ' + Math.ceil(S.sandCd) : 'SAND';
    $('btnSand').classList.toggle('on', S.sand > 0);
    let crossD = Infinity;
    for (const c of crossers) {
      if (c.cleared) continue;
      const gap = c.s - S.s;
      if (gap > 8 && gap < 100 && gap < crossD) crossD = gap;
    }
    $('crossHint').classList.toggle('hidden', crossD === Infinity);
    if (crossD < Infinity) $('crossHint').innerHTML = 'KLINGEL <b>' + Math.round(crossD) + ' m</b>';

    let carD = Infinity;
    const me = offsetPoint(S.s, tramOff(S.s));
    for (const c of streetCars) {
      if (c.hitCd > 0) continue;
      const p = streetPoint(c.path, c.d);
      const lane = c.dir > 0 ? 1 : -1;
      const cx = p.x - Math.sin(p.ang) * XC.laneOff * lane;
      const cy = p.y + Math.cos(p.ang) * XC.laneOff * lane;
      if (Math.hypot(cx - me.x, cy - me.y) > 80) continue;
      const tp = trackNearRail(cx, cy, S.s, 90);
      if (!tp) continue;
      const dAng = p.ang - tp.ang;
      const hw = Math.abs(c.len / 2 * Math.sin(dAng)) + Math.abs(c.wid / 2 * Math.cos(dAng));
      if (Math.abs(tp.off - tramOff(tp.s)) > TRAM_W / 2 + hw) continue;
      const gap = tp.s - S.s;
      if (gap > 2 && gap < 70 && gap < carD) carD = gap;
    }
    $('carHint').classList.toggle('hidden', carD === Infinity);
    if (carD < Infinity) $('carHint').innerHTML = 'AUTO <b>' + Math.round(carD) + ' m</b>';

    $('btnCam').textContent = ['KAM', 'FST', 'MIT', 'VOGEL'][SET.cam];
    $('btnVoice').classList.toggle('on', SET.voice);

    $('motChip').textContent = (S.motCut ? 'MOT ! ' : 'MOT ') + Math.round(S.mot) + '°';
    $('motChip').className = 'chip ' + (S.motCut || S.mot > 100 ? 'bad' : S.mot > 94 ? 'warn' : 'ok');
    $('lever').classList.toggle('hot', S.mot > 94 || S.motCut);

    const nz = narrows.find(n => S.s > n.s0 - 230 && S.s < n.s1 + 40) || null;
    const nzChip = $('singleChip');
    if (nz) {
      const busy = narrowBusy(nz);
      const inside = S.s > nz.s0 - 2 && S.s - tlen() < nz.s1 + 4;
      nzChip.classList.remove('hidden');
      nzChip.textContent = nz.kind === 'bau' ? 'BAU · EINGLEISIG ' + Math.max(0, Math.round(nz.s0 - S.s)) + ' m' :
        busy ? (inside ? 'EINGLEISIG · GEGENBAHN' : 'EINGLEISIG · warten ' + Math.max(0, Math.round(nz.s0 - S.s)) + ' m') : 'EINGLEISIG';
      nzChip.className = 'chip ' + (busy ? 'bad' : 'warn');
    } else nzChip.classList.add('hidden');
  }

  /* ---------------------------------------------------------- Fahrschule */
  const TUT = [
    { t: 'Anfahren', d: 'Hebel links hochziehen oder W/↑ halten, bis der Wagen rollt.', ok: () => S.v > 3 },
    { t: 'Klingel', d: 'Fußgänger queren die Gleise? K oder KLL klingeln – sie treten zurück.', ok: () => S.tut.belled },
    { t: 'Sifa', d: 'Sifa mit F oder SIFA quittieren. Im Startbild ist sie abschaltbar.', ok: () => !SET.sifa || S.tut.sifa },
    { t: 'Zielbremsen', d: 'An der nächsten Haltestelle mit Hebel oder S/↓ anhalten.', ok: () => { const st = stopsAt(); return !!st && S.v < 0.2; } },
    { t: 'Türen & Fahrgäste', d: 'TÜREN öffnet alle Wagen am Bahnsteig, W1–W4 einzeln – kurze Bahnsteige nur vorn.', ok: () => { const T = S.tut; return T.opened && S.doors < 0.05 && S.board === 0 && S.alight === 0; } },
    { t: 'Weiche', d: 'Vor der Weiche die angezeigte Richtung mit ◀ ▶ (Z/X) stellen.', ok: () => S.tut.switched },
  ];
  function showTut() {
    const T = S.tut;
    const box = $('tut');
    if (!box) return;
    if (!T) { box.classList.add('hidden'); return; }
    if (T.done) {
      $('tutStep').textContent = 'FAHRSCHULE · BESTANDEN';
      $('tutText').textContent = 'Alle Übungen geschafft. Jetzt frei fahren – oder neu starten.';
      box.classList.remove('hidden');
      return;
    }
    $('tutStep').textContent = 'FAHRSCHULE · ' + (T.step + 1) + '/' + TUT.length + ' · ' + TUT[T.step].t;
    $('tutText').textContent = TUT[T.step].d;
    box.classList.remove('hidden');
  }
  function updateTut() {
    const T = S.tut;
    if (!T || T.done) return;
    if (S.doors > 0.9) T.opened = true;
    const step = TUT[T.step];
    if (!step || !step.ok()) return;
    T.step++;
    if (T.step >= TUT.length) {
      T.done = true;
      S.score += 200;
      setupTasks();
      applyEvent(true);
      updateHud();
      toast('Fahrschule bestanden · +200');
      showMsg('Fahrschule bestanden! Ab jetzt frei fahren.', 'good');
      say('Fahrschule bestanden. Gute Fahrt.');
      showTut();
      setTimeout(() => { const b = $('tut'); if (b && S.tut && S.tut.done) b.classList.add('hidden'); }, 6000);
    } else {
      toast('Fahrschule · ' + (T.step + 1) + '/' + TUT.length);
      showTut();
    }
  }
  async function startTutorial() {
    await restoreStorySet();
    reset();
    S.tut = { step: 0, belled: false, sifa: false, opened: false, switched: false, done: false };
    S.tasks = []; applyEvent(false);
    for (const st of stops) st.wait = st.skip ? 0 : st.wait0;
    $('start').classList.add('hidden');
    S.started = true; S.prevS = S.s; S.crossT = 30;
    toast('Fahrschule · Anfahren');
    updateHud();
    showTut();
    if (SET.voice) say('Fahrschule. Bitte anfahren.');
  }

  /* ---------------------------------------------------------- Geschichte
     Sechs Schichten erzählen eine kleine Geschichte aus dem Dresdner
     Straßenbahnalltag. Jede Schicht ist eine eigene Fahrt auf einem echten
     Linienabschnitt, mit Briefing, Funksprüchen, Zielen und Auswertung. */
  const STORY = [
    {
      id: 's1', no: 1, title: 'Die erste Schicht', line: '1', from: 0, to: 4,
      weather: 'sun', night: false, double: false, vehicle: 'NGT6DD', pax: 18,
      lead: 'Der erste Tag: vier Halte, eine Leitstelle und jede Menge Autos.',
      goals: [
        { key: 'stops', label: 'Alle Halte bedienen' },
        { key: 'punct', label: 'Pünktlich in Dobritz (±45 s)' },
        { key: 'safe', label: 'Ohne Unfall' },
      ],
      intro: [
        ['Berger', 'Kurs 1, hier Leitstelle. Willkommen im Dienst. Du fährst heute allein – Tino sitzt bis Dobritz neben dir.'],
        ['Tino', 'Keine Sorge. Hebel hoch, Türen auf, freundlich nicken. Den Rest macht Dresden von selbst.'],
        ['Berger', 'Pflicht: alle Halte bedienen und unfallfrei ankommen. Pünktlichkeit und gute Laune geben Bonuspunkte. Und grüß die Leute.'],
      ],
      beats: [
        { f: 0.12, who: 'Berger', text: 'Erster Halt: Georg-Palitzsch-Straße. Türen nicht vergessen, sonst fährt die halbe Schule mit dir weiter.' },
        { f: 0.34, who: 'Tino', text: 'Siehst du die Autos? Die sind echte Verkehrsteilnehmer. Lieber einmal mehr bremsen als einmal zu wenig.' },
        { f: 0.6, who: 'Berger', text: 'Ampel mit liegendem Balken heißt Halt. Das ist kein Vorschlag.' },
        { f: 0.84, who: 'Tino', text: 'Dobritz. Da war ich mal in der Lehre. Nicht schön, aber ehrlich.' },
      ],
      outro: [
        ['Berger', 'Kurs 1, Dobritz bestätigt. Sauber gefahren für den ersten Tag.'],
        ['Tino', 'Willkommen im Team. Nächste Woche wird es nass.'],
        ['Erzähler', 'Du schließt die Türen. Die erste Schicht ist geschafft.'],
      ],
    },
    {
      id: 's2', no: 2, title: 'Regen', line: '1', from: 14, to: 20,
      weather: 'rain', night: false, double: false, vehicle: 'NGT6DD', pax: 24,
      lead: 'Regen, Eingleisig und eine Fahrgastin, die keine Umwege mag.',
      goals: [
        { key: 'stops', label: 'Alle Halte bedienen' },
        { key: 'punct', label: 'Pünktlich am Altmarkt (±45 s)' },
        { key: 'mood', label: 'Stimmung mindestens 65', min: 65 },
        { key: 'safe', label: 'Ohne Unfall' },
      ],
      intro: [
        ['Berger', 'Kurs 1, Wetterlage: Dauerregen, Grip schlecht. Fahrstufe 2 reicht heute.'],
        ['Tino', 'Gleich wird es eingleisig. Gegenbahn kommt – der Wagen hält selbst an. Kein Grund zur Panik.'],
        ['Berger', 'In der Karcherallee steigt eine Stammfahrgastin zu. Frau Nowak, 84. Sie ist schneller als du denkst.'],
      ],
      beats: [
        { f: 0.1, who: 'Nowak', text: 'Junger Mensch, Sie fahren wie mein Enkel Fahrrad – nur mit mehr Blech.' },
        { f: 0.3, who: 'Berger', text: 'Comeniusplatz. Der eingleisige Abschnitt ist bald geschafft – bleib ruhig.' },
        { f: 0.55, who: 'Nowak', text: 'Altmarkt, bitte. Und keine Umleitung. Ich kenne jede Straße seit 1948.' },
        { f: 0.78, who: 'Tino', text: 'Wenn sie schimpft, meint sie es gut. Meistens.' },
      ],
      outro: [
        ['Nowak', 'Geht doch. Nächste Woche fahren Sie mich wieder. Ich habe ein Abo auf Sie.'],
        ['Berger', 'Kurs 1, Altmarkt. Du hast eine Stammfahrgastin. Das ist mehr wert als jeder Punkt.'],
      ],
    },
    {
      id: 's3', no: 3, title: 'Hitzefrei', line: '3', from: 13, to: 18,
      weather: 'sun', night: false, double: false, vehicle: 'NGT DXDD', pax: 32,
      lead: '38 Grad, ein empfindlicher Motor und ein Betriebsleiter inkognito.',
      goals: [
        { key: 'stops', label: 'Alle Halte bedienen' },
        { key: 'punct', label: 'Pünktlich am Albertplatz (±45 s)' },
        { key: 'motor', label: 'Motor bleibt unter 98 °C', limit: 98 },
        { key: 'safe', label: 'Ohne Unfall' },
      ],
      intro: [
        ['Berger', 'Kurs 3 heute, Postplatz bis Albertplatz. Hitzewarnung. Der Motor ist empfindlicher als die Fahrgäste.'],
        ['Tino', 'Nicht dauerhaft Vollgas! Fahrstufe 2 hält ihn bei Laune. Über 100 Grad macht er Feierabend – du auch.'],
        ['Berger', 'Und falls ein Herr Albrecht zusteigt: Er ist Betriebsleiter. Er sagt es nur nicht.'],
      ],
      beats: [
        { f: 0.12, who: 'Albrecht', text: 'Ich fahre nur mit. Interesse halber. Ihre Fahrweise, meine ich.' },
        { f: 0.34, who: 'Tino', text: 'Das ist er. Grauer Mantel, keine Miene. Lächle. Aber nicht zu viel.' },
        { f: 0.58, who: 'Berger', text: 'Der Motor wird warm. 98 Grad sind die Grenze, nicht das Ziel.' },
        { f: 0.8, who: 'Albrecht', text: 'Pünktlich, ruhig, kein Klappern. Das sage ich nicht oft.' },
      ],
      outro: [
        ['Albrecht', 'Sie fahren, als hätten Sie nie etwas anderes getan. Willkommen im Betrieb.'],
        ['Tino', 'Ich sag es doch: Der Mann hat Humor. Fast.'],
        ['Berger', 'Kurs 3, Albertplatz. Schichtende. Und trink was, es ist heiß.'],
      ],
    },
    {
      id: 's4', no: 4, title: 'Die letzte Bahn', line: '8', from: 23, to: 31,
      weather: 'fog', night: true, double: false, vehicle: 'NGT D8DD', pax: 9,
      lead: 'Die letzte Bahn, Nebel über der Stadt und eine schlafende Frau Nowak.',
      goals: [
        { key: 'stops', label: 'Alle Halte bedienen' },
        { key: 'punct', label: 'Pünktlich am Hauptbahnhof (±60 s)', tol: 60 },
        { key: 'red', label: 'Kein Rotlicht überfahren' },
        { key: 'bell', label: 'Mindestens 2× klingeln', n: 2 },
        { key: 'safe', label: 'Ohne Unfall' },
      ],
      intro: [
        ['Berger', 'Letzte Runde, Kurs 8. Nebel, Nacht, wenig Verkehr. Dafür viele müde Leute.'],
        ['Tino', 'Die letzte Bahn ist die ehrlichste. Da fährt keiner zur Arbeit.'],
        ['Berger', 'Frau Nowak ist an Bord und schläft. Weck sie nicht vor dem Hauptbahnhof. Und fahr vorsichtig, es ist glatt.'],
      ],
      beats: [
        { f: 0.18, who: 'Nowak', text: '...nicht über die Prager Straße... da war doch was...' },
        { f: 0.4, who: 'Berger', text: 'An der Prager Straße kreuzen Autos. Klingel hilft – auch nachts.' },
        { f: 0.62, who: 'Tino', text: 'Hörst du das? Das ist die Stadt, wenn sie schläft.' },
        { f: 0.85, who: 'Nowak', text: 'Hauptbahnhof? Schon? Ich hab geträumt, ich wäre zwanzig und hätte keinen Regenschirm.' },
      ],
      outro: [
        ['Nowak', 'Danke, dass Sie mich nicht geweckt haben. Das war der beste Schlaf seit Jahren.'],
        ['Berger', 'Kurs 8, Hauptbahnhof. Schichtende. Stell den Wagen ab, dann bist du frei.'],
      ],
    },
    {
      id: 's5', no: 5, title: 'Eingleisig', line: '7', from: 0, to: 7,
      weather: 'leaf', night: false, double: false, vehicle: 'NGT D12DD', pax: 14,
      lead: 'Weichen von Hand, Gegenbahn im eingleisigen Abschnitt – und Tino im Nacken.',
      goals: [
        { key: 'stops', label: 'Alle Halte bedienen' },
        { key: 'punct', label: 'Pünktlich in Karl-Marx-Straße (±45 s)' },
        { key: 'weiche', label: 'Keine falsche Weiche' },
        { key: 'safe', label: 'Ohne Unfall' },
      ],
      intro: [
        ['Berger', 'Kurs 7, Weixdorf bis Karl-Marx-Straße. Achtung: eingleisige Abschnitte und Weichen von Hand.'],
        ['Tino', 'Ich steh mit meinem Kurs hinter dir. Fahr du vor, ich mach es nach. Diesmal.'],
        ['Berger', 'Weiche falsch gestellt heißt rangieren. Also vorher schauen, nicht danach.'],
      ],
      beats: [
        { f: 0.14, who: 'Tino', text: 'Die Weichen hier sind berüchtigt. Ich hab da mal eine halbe Stunde gestanden.' },
        { f: 0.36, who: 'Berger', text: 'Gegenbahn im eingleisigen Abschnitt. Warte an der Haltlinie, sie kommt gleich durch.' },
        { f: 0.6, who: 'Tino', text: 'Siehst du den roten Hebel? Nein? Ich auch nicht. Ich seh nur Laub.' },
        { f: 0.82, who: 'Berger', text: 'Gleich kommt die nächste Weiche. Du machst das gut.' },
      ],
      outro: [
        ['Tino', 'Sauber. Ich hab diesmal nur einmal rangiert. Du darfst stolz sein.'],
        ['Berger', 'Kurs 7, Karl-Marx-Straße. Der Norden hat dich. Ab jetzt zählt das.'],
      ],
    },
    {
      id: 's6', no: 6, title: 'Heiligabend', line: '1', from: 21, to: 27,
      weather: 'snow', night: true, double: true, vehicle: 'NGT D8DD', pax: 46,
      lead: 'Heiligabend im Schnee: die letzte Fahrt des Jahres gehört Frau Nowak.',
      goals: [
        { key: 'stops', label: 'Alle Halte bedienen' },
        { key: 'punct', label: 'Pünktlich am Koreanischen Platz (±45 s)' },
        { key: 'mood', label: 'Stimmung mindestens 70', min: 70 },
        { key: 'safe', label: 'Ohne Unfall' },
      ],
      intro: [
        ['Berger', 'Kurs 1, Heiligabend. Postplatz bis Koreanischer Platz. Doppeltraktion, der Markt ist voll.'],
        ['Tino', 'Ich fahr hinter dir. Wenn es eng wird, klingel einfach – heute hört keiner zu.'],
        ['Nowak', 'Meine Enkelin wartet. Und ich habe Stollen dabei. Für Sie auch, wenn Sie ankommen.'],
      ],
      beats: [
        { f: 0.12, who: 'Nowak', text: 'Wissen Sie, was das Schönste an der Bahn ist? Sie hält. Jeden Tag. Bei jedem Wetter.' },
        { f: 0.34, who: 'Berger', text: 'Vorsicht, die Kreuzungen sind voll. Schnee, Autos, Glatteis – heute zählt jeder Meter.' },
        { f: 0.56, who: 'Tino', text: 'Am Koreanischen Platz wartet Lena. Sie steht schon seit einer halben Stunde da.' },
        { f: 0.78, who: 'Nowak', text: 'Fast zu Hause. Ich steig allein aus, keine Umstände. Aber danke.' },
      ],
      outro: [
        ['Nowak', 'Frohe Weihnachten, Kurs 1. Und danke, dass Sie mich heimgebracht haben.'],
        ['Lena', 'Sie sind der mit den Geschichten? Oma redet von nichts anderem.'],
        ['Berger', 'Kurs 1, Schichtende. Das war die letzte Bahn in diesem Jahr. Willkommen im Team – endgültig.'],
        ['Erzähler', 'Du schließt die Türen. Über dem Altmarkt fällt Schnee, und irgendwo klingelt eine Straßenbahn. Die Geschichte endet – der Dienst geht weiter.'],
      ],
    },
  ];

  let STORY_SAVE = { done: {}, best: {} };
  try {
    const raw = JSON.parse(localStorage.getItem('tramdd.story') || '{}');
    STORY_SAVE.done = raw.done || {};
    STORY_SAVE.best = raw.best || {};
  } catch (e) {}
  function saveStory() {
    try { localStorage.setItem('tramdd.story', JSON.stringify(STORY_SAVE)); } catch (e) {}
  }

  let introChapterId = null, storyStarting = false, setBackup = null;

  const chapterById = id => STORY.find(c => c.id === id) || null;
  function chapterUnlocked(ch) {
    const i = STORY.indexOf(ch);
    return i <= 0 || !!STORY_SAVE.done[STORY[i - 1].id];
  }
  function chapterStop(ch, idx) {
    const m = LINES && LINES[ch.line];
    return m && m.stops[idx] ? m.stops[idx].name : '?';
  }
  function chapterKm(ch) {
    const m = LINES && LINES[ch.line];
    if (!m || !m.stops[ch.from] || !m.stops[ch.to]) return '';
    return ((m.stops[ch.to].s - m.stops[ch.from].s) / 1000).toFixed(1).replace('.', ',') + ' km';
  }
  function chapterWeather(ch) {
    return WX[ch.weather] ? WX[ch.weather].label + (ch.night ? ' · NACHT' : '') : '';
  }
  function chapterRoute(ch) {
    return 'Linie ' + ch.line + ' · ' + chapterStop(ch, ch.from) + ' → ' + chapterStop(ch, ch.to) +
      ' · ' + chapterKm(ch) + ' · ' + chapterWeather(ch);
  }
  function fmtTime(t) {
    return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  }

  function storyChapterValid(ch) {
    const m = LINES && LINES[ch.line];
    if (!m || !Array.isArray(m.stops)) return false;
    const a = m.stops[ch.from], b = m.stops[ch.to];
    return !!(a && b && ch.from < ch.to && a.s < b.s);
  }

  /* Ein Ort fuer die Abschnittsregeln: dieselbe Halteliste bestimmt HUD,
     Zielpruefung und Auswertung, damit Skip-Halte nirgends auseinanderlaufen. */
  function storySeg(st) {
    const ch = st.ch || st;
    const from = stops[ch.from], to = stops[ch.to];
    if (!from || !to || to.s <= from.s) return null;
    const list = stops.filter(x => x.s > from.s && x.s <= to.s && !x.skip);
    return { toS: to.s, need: list.length, served: list.filter(x => x.served).length };
  }

  function showStoryBeat(who, text) {
    const el = $('storyBeat');
    if (!el) return;
    $('storyWho').textContent = who + ':';
    $('storyText').textContent = text;
    el.title = who + ': ' + text;
    el.classList.remove('hidden');
    $('storyRow').classList.add('hasBeat');
  }
  function clearStoryBeat() {
    const el = $('storyBeat');
    if (el) el.classList.add('hidden');
    if (el) el.title = '';
    if ($('storyRow')) $('storyRow').classList.remove('hasBeat');
    if ($('storyWho')) $('storyWho').textContent = '';
    if ($('storyText')) $('storyText').textContent = '';
  }

  function fillDialog(el, lines) {
    el.innerHTML = '';
    for (const [who, text] of lines) {
      const p = document.createElement('p');
      p.className = 'dl';
      const b = document.createElement('b');
      b.textContent = who;
      p.appendChild(b);
      p.appendChild(document.createTextNode(' ' + text));
      el.appendChild(p);
    }
  }
  function fillGoals(el, goals, results) {
    el.innerHTML = '';
    goals.forEach((g, i) => {
      const li = document.createElement('li');
      const res = results ? results[i] : null;
      li.textContent = g.label + (res ? ' · ' + res.detail : '');
      if (res) li.className = res.ok ? 'ok' : 'bad';
      el.appendChild(li);
    });
  }

  function paintStoryHint() {
    const el = $('storyHint');
    if (!el) return;
    const done = STORY.filter(c => STORY_SAVE.done[c.id]).length;
    const next = STORY.find(c => !STORY_SAVE.done[c.id] && chapterUnlocked(c) && storyChapterValid(c));
    if (!done) el.textContent = 'Geschichte: sechs Schichten – von der ersten Fahrt bis Heiligabend.';
    else if (done >= STORY.length) el.textContent = 'Geschichte abgeschlossen · alle sechs Schichten gefahren';
    else el.textContent = 'Geschichte: ' + done + '/' + STORY.length + ' Schichten · weiter mit „' + (next ? next.title : '') + '“';
  }

  function buildStoryMenu() {
    const list = $('chapterList');
    list.innerHTML = '';
    for (const ch of STORY) {
      const done = !!STORY_SAVE.done[ch.id];
      const valid = storyChapterValid(ch);
      const unlocked = chapterUnlocked(ch);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chap' + (done ? ' done' : '') + (unlocked && valid ? '' : ' locked');
      b.disabled = !unlocked || !valid;
      b.title = !valid ? 'Kapitel nicht verfügbar' : unlocked ? chapterRoute(ch) : 'Erst die vorige Schicht fahren';
      const no = document.createElement('span');
      no.className = 'cno';
      no.textContent = String(ch.no);
      const body = document.createElement('span');
      body.className = 'cbody';
      const t = document.createElement('b');
      t.textContent = ch.title;
      const sub = document.createElement('i');
      sub.textContent = chapterRoute(ch);
      body.appendChild(t);
      body.appendChild(sub);
      const state = document.createElement('span');
      state.className = 'cstate';
      state.textContent = !valid ? 'N/V' : done ? '✓ ' + (STORY_SAVE.best[ch.id] || 0) + ' P.' : unlocked ? '▶' : 'GESPERRT';
      b.appendChild(no);
      b.appendChild(body);
      b.appendChild(state);
      if (unlocked && valid) b.addEventListener('click', () => showStoryIntro(ch.id));
      list.appendChild(b);
    }
    const done = STORY.filter(c => STORY_SAVE.done[c.id]).length;
    $('storyLead').textContent = done >= STORY.length
      ? 'Alle sechs Schichten gefahren. Die Geschichte ist zu Ende – jede Schicht lässt sich wiederholen.'
      : 'Sechs Schichten quer durch Dresden. Jede ist eine eigene Fahrt mit eigenen Vorgaben. ' +
        done + ' von ' + STORY.length + ' geschafft.';
    paintStoryHint();
  }

  function openStoryMenu() {
    buildStoryMenu();
    $('storyMenu').classList.remove('hidden');
    $('storyIntro').classList.add('hidden');
    $('storyEnd').classList.add('hidden');
  }

  function showStoryIntro(id) {
    const ch = chapterById(id);
    if (!ch) return;
    if (!storyChapterValid(ch)) { toast('Kapitel nicht verfügbar'); openStoryMenu(); return; }
    introChapterId = id;
    $('introNo').textContent = 'Schicht ' + ch.no + ' von ' + STORY.length;
    $('introTitle').textContent = ch.title;
    $('introRoute').textContent = chapterRoute(ch);
    $('introLead').textContent = ch.lead;
    fillDialog($('introDialog'), ch.intro);
    fillGoals($('introGoals'), ch.goals, null);
    $('storyMenu').classList.add('hidden');
    $('storyEnd').classList.add('hidden');
    $('storyIntro').classList.remove('hidden');
  }

  async function abortStoryStart(message) {
    S.story = null;
    reset();
    await restoreStorySet();
    openStoryMenu();
    if (message) toast(message);
  }

  function backupStorySet() {
    if (setBackup) return;
    /* Vor dem Linienwechsel sichern: setLine setzt Wagen und Position neu. */
    setBackup = {
      weather: SET.weather, night: SET.night, double: SET.double, veh: S.veh,
      line: S.lineId, dir: S.dir,
    };
  }

  async function startChapter(id) {
    const ch = chapterById(id);
    if (!ch || storyStarting) return;
    if (!chapterUnlocked(ch)) { toast('Erst die vorige Schicht fahren'); return; }
    if (!storyChapterValid(ch)) { toast('Kapitel nicht verfügbar'); return; }
    if (loading) { toast('Strecke lädt noch …'); return; }
    backupStorySet();
    storyStarting = true;
    try {
      $('storyMenu').classList.add('hidden');
      $('storyIntro').classList.add('hidden');
      $('storyEnd').classList.add('hidden');
      $('end').classList.add('hidden');
      await setLine(ch.line, false, 1);
      if (!line || S.lineId !== String(ch.line)) {
        await abortStoryStart('Strecke nicht verfügbar');
        return;
      }
      if (!applyStoryChapter(ch)) await abortStoryStart('Kapitel nicht verfügbar');
    } catch (err) {
      console.error(err);
      await abortStoryStart('Strecke konnte nicht geladen werden');
    } finally {
      storyStarting = false;
    }
  }

  function applyStoryChapter(ch) {
    const m = LINES && LINES[ch.line];
    if (!m || !storyChapterValid(ch) || S.lineId !== String(ch.line)) return false;
    const from = stops[ch.from], to = stops[ch.to];
    if (!from || !to || to.s <= from.s) return false;
    if (m.stops[ch.from].name !== from.name || m.stops[ch.to].name !== to.name) return false;
    /* Eine Baustelle darf die Zielhaltestelle nicht auslassen. */
    to.skip = false;
    const seg = storySeg({ ch });
    if (!seg) return false;

    SET.weather = ch.weather || 'sun';
    SET.night = !!ch.night;
    SET.double = !!ch.double;
    const vn = ch.vehicle || (m && m.vehicle) || 'NGT6DD';
    const vi = VEHICLES.findIndex(v => v.name === vn);
    S.veh = vi >= 0 ? vi : 1;
    syncCars();
    buildCarChips();

    S.s = Math.max(from.s + 20, tlen() + 8);
    S.prevS = S.s; S.v = 0; S.t = 0; S.score = 0; S.pax = Math.max(0, ch.pax || 0);
    S.started = true; S.finished = false; S.paused = false;
    S.mot = ambientTemp(); S.motMax = S.mot; S.motCut = false; S.motWarnT = 0; S.motTrips = 0;
    S.mood = 70; S.sifa = SIFA_MAX; S.sifaDead = false; S.tut = null;
    S.lat = 0; S.shunt = null; S.rampDown = false; S.walkers = [];
    S.board = 0; S.alight = 0; S.boardStop = null;
    S.tasks = []; S.stats = { bells: 0, sand: 0, conn: 0, late: 0, missed: 0, badDoors: 0, reds: 0 };
    S.conn = null; S.connHeld = 0; S.connMissed = 0; S.eventServed = 0;
    S.depotRun = false; S.depotWarnT = 0; S.abgeruestet = false; S.finalIdleT = 0; S.finalHinted = false;
    applyEvent(false);
    crossers = [];
    for (const st of stops) {
      st.connAsked = false;
      st.served = st.s <= from.s + 1;
      st.missed = false;
      st.wait = st.skip ? 0 : st.wait0;
    }
    /* Zwischenfaelle vor dem Einstieg gehoeren nicht mehr zu dieser Schicht. */
    for (const inc of incidents) inc.done = inc.s < S.s + 10;
    S.inc = null;
    S.decide = null;
    resetLandmarks();
    S.camAng = sample(Math.max(0, S.s - tlen() / 2)).ang;
    S.planBase = planAt(S.s);
    S.story = {
      ch, toS: seg.toS, toName: to.name,
      beats: ch.beats.map(b => ({ who: b.who, text: b.text, at: S.s + b.f * (seg.toS - S.s) })),
      beatIdx: 0, hits: 0, reds: 0, shunts: 0, bells: 0,
      arrive: null, hintT: 0, done: false, arrived: false,
    };
    $('start').classList.add('hidden');
    $('storyIntro').classList.add('hidden');
    $('storyEnd').classList.add('hidden');
    $('storyRow').classList.remove('hidden');
    clearStoryBeat();
    $('msg').className = '';
    toast('Schicht ' + ch.no + ' · ' + ch.title);
    showMsg('Berger: „Kurs ' + ch.line + ', gute Fahrt.“', 'story');
    updateHud();
    resize();
    return true;
  }

  async function restoreStorySet() {
    const b = setBackup;
    if (!b) return;
    setBackup = null;
    /* Auch die vor der Schicht gewaehlte Linie zurueckholen; setLine setzt
       dabei Wagen und Position neu, darum die Einstellungen danach setzen. */
    const wantDir = b.dir === -1 ? -1 : 1;
    if (b.line != null && (String(b.line) !== String(S.lineId) || S.dir !== wantDir)) {
      try {
        await setLine(String(b.line), false, wantDir);
        if (String(S.lineId) !== String(b.line)) toast('Vorherige Linie konnte nicht geladen werden');
      } catch (e) { console.error(e); }
    }
    SET.weather = b.weather;
    SET.night = b.night;
    SET.double = b.double;
    if (typeof b.veh === 'number') S.veh = b.veh;
    /* reset() lief noch mit dem Kapitelwetter; Motortemperatur an das
       wiederhergestellte Wetter anpassen. */
    const mt = ambientTemp();
    S.mot = mt; S.motMax = mt; S.motCut = false; S.motWarnT = 0; S.motTrips = 0;
    syncCars();
    buildCarChips();
    saveSet();
    buildSettings();
    updateHud();
  }

  async function leaveStory() {
    ctxHide();
    S.story = null;
    reset();
    await restoreStorySet();
    toast('Geschichte verlassen · freie Fahrt');
  }

  async function exitStoryRun() {
    S.story = null;
    reset();
    await restoreStorySet();
    openStoryMenu();
  }

  function restartShift() {
    if (S.story) { startChapter(S.story.ch.id); return; }
    reset();
  }

  function storyGoal(g, r) {
    const out = (ok, detail) => ({ key: g.key, label: g.label, ok: !!ok, detail });
    switch (g.key) {
      case 'stops': return out(r.served >= r.need, r.served + '/' + r.need + ' Halte');
      case 'punct': { const tol = g.tol || 45; return out(Math.abs(r.punct) <= tol, planTxt(r.punct)); }
      case 'safe': return out(r.hits === 0, r.hits ? r.hits + (r.hits === 1 ? ' Unfall' : ' Unfälle') : 'unfallfrei');
      case 'motor': { const lim = g.limit || 98; return out(r.motor < lim, 'max. ' + r.motor + ' °C'); }
      case 'mood': { const min = g.min || 65; return out(r.mood >= min, r.mood + ' Stimmung'); }
      case 'red': return out(r.reds === 0, r.reds ? r.reds + '× Rotlicht' : 'kein Rotlicht');
      case 'bell': { const n = g.n || 2; return out(r.bells >= n, r.bells + '/' + n + '× geklingelt'); }
      case 'weiche': return out(r.shunts === 0, r.shunts ? r.shunts + '× rangiert' : 'alle Weichen richtig');
      default: return out(true, '');
    }
  }

  function storyResult() {
    const st = S.story;
    if (!st) return null;
    const ch = st.ch;
    const seg = storySeg(st);
    const served = seg ? seg.served : 0;
    const snap = st.arrive;
    const r = {
      served, need: seg ? seg.need : 0,
      punct: snap ? snap.punct : planDelta(),
      mood: snap ? snap.mood : Math.round(S.mood),
      hits: snap ? snap.hits : st.hits,
      reds: snap ? snap.reds : st.reds,
      shunts: snap ? snap.shunts : st.shunts,
      bells: snap ? snap.bells : st.bells,
      motor: snap ? snap.motor : Math.round(S.motMax),
      time: snap ? snap.t : S.t,
    };
    return { r, results: ch.goals.map(g => storyGoal(g, r)) };
  }

  function endChapter(arrived) {
    const st = S.story;
    if (!st || st.done) return;
    st.done = true;
    S.finished = true;
    S.v = 0;
    clearStoryBeat();
    const res = storyResult();
    const missing = Math.max(0, res.r.need - res.r.served);
    /* Gewertet wird nur: Ziel bedient, alle vorgesehenen Halte bedient, kein
       Unfall. Die uebrigen Vorgaben (Punkt, Motor, Stimmung, ...) sind Bonus.
       Der Unfall-Check haengt nicht an der Praesentation der Ziele. */
    const completed = !!arrived && missing === 0 && res.r.hits === 0;
    st.arrived = completed;
    const met = res.results.filter(x => x.ok).length;
    const bonus = completed ? 100 + met * 60 : 0;
    if (completed) {
      S.score += bonus;
      CAREER.points += Math.max(0, S.score);
      CAREER.trips++;
      CAREER.best[st.ch.line] = Math.max(CAREER.best[st.ch.line] || 0, S.score);
      saveCareer();
      STORY_SAVE.done[st.ch.id] = true;
      STORY_SAVE.best[st.ch.id] = Math.max(STORY_SAVE.best[st.ch.id] || 0, S.score);
      saveStory();
      paintStoryHint();
    }
    const i = STORY.indexOf(st.ch);
    const nxt = completed ? STORY[i + 1] : null;
    const status = completed ? 'geschafft' : arrived ? (missing ? 'unvollständig' : 'Unfall') : 'abgebrochen';
    $('endNo').textContent = 'Schicht ' + st.ch.no + ' · ' + status;
    $('endTitle').textContent = st.ch.title;
    $('endStats').textContent = completed
      ? 'Linie ' + st.ch.line + ' · ' + fmtTime(res.r.time) + ' · ' + S.score + ' Punkte · ' +
        met + '/' + res.results.length + ' Ziele · Schichtbonus +' + bonus
      : arrived
        ? missing
          ? 'Das Ziel ist erreicht, aber ' + missing + (missing === 1 ? ' Halt fehlt' : ' Halte fehlen') +
            '. Die Schicht zählt nicht – versuch es noch einmal.'
          : 'Das Ziel ist erreicht, aber mit ' + (res.r.hits || 1) +
            (res.r.hits === 1 ? ' Unfall' : ' Unfällen') +
            '. Die Schicht zählt nicht – versuch es noch einmal.'
        : 'Das Ziel wurde nicht erreicht. Die Schicht zählt nicht – versuch es noch einmal.';
    fillGoals($('endGoals'), st.ch.goals, res.results);
    fillDialog($('endDialog'), completed ? st.ch.outro
      : arrived
        ? missing
          ? [['Berger', 'Kurs ' + st.ch.line + ', das Ziel ist da, aber ' + missing +
              (missing === 1 ? ' Halt fehlt' : ' Halte fehlen') + '. So zählt die Schicht nicht. Nochmal, von vorn.']]
          : [['Berger', 'Kurs ' + st.ch.line + ', das Ziel ist da, aber du hattest einen Unfall. So zählt die Schicht nicht. Nochmal, von vorn.']]
        : [['Berger', 'Kurs ' + st.ch.line + ', du hast das Ziel verpasst. Die Schicht zählt nicht. Nochmal, von vorn.']]);
    $('btnNextChapter').textContent = !completed ? 'NOCHMAL' : nxt ? 'WEITER · KAP. ' + nxt.no : 'ZUR GESCHICHTE';
    $('btnToStory').textContent = 'KAPITEL';
    $('btnDepot').classList.toggle('hidden', !(completed && !nxt));
    $('storyEnd').classList.remove('hidden');
    $('storyRow').classList.add('hidden');
    updateHud();
    if (completed) toast('Schicht geschafft · +' + bonus); else toast('Schicht nicht gewertet');
  }

  /* Abschluss der Geschichte: nach der letzten Schicht den Wagen einrücken */
  function startStoryDepot() {
    const st = S.story;
    if (!st || !st.arrived) return;
    ctxHide();
    $('storyEnd').classList.add('hidden');
    $('end').classList.add('hidden');
    $('storyRow').classList.add('hidden');
    clearStoryBeat();
    S.depotRun = true;
    st.done = true;
    S.finished = false; S.started = true; S.paused = false;
    S.v = 0; S.score = 0; S.t = 0; S.pax = Math.max(12, S.pax); S.mood = 70;
    S.s = Math.max(40, total - 175); S.prevS = S.s;
    for (const stp of stops) { stp.served = true; stp.skip = true; stp.wait = 0; stp.missed = false; stp.connAsked = true; }
    S.conn = null; S.connHeld = 0; S.connMissed = 0; S.eventServed = 0;
    S.tasks = []; S.stats = { bells: 0, sand: 0, conn: 0, late: 0, missed: 0, badDoors: 0, reds: 0 };
    S.inc = null; S.shunt = null; S.lat = 0; S.rampDown = false; S.tut = null;
    S.finalIdleT = 0; S.finalHinted = false; S.missT = 0; S.contactCd = 0;
    for (const nz of narrows) { nz.waited = false; nz.cleared = false; nz.warned = false; }
    for (const sw of switches) { sw.set = sw.set0; sw.scored = false; sw.penalized = false; }
    S.doors = 0; S.doorTarget = 0; S.carPen.fill(false);
    S.car.fill(0); S.carT.fill(0); S.board = 0; S.alight = 0; S.boardStop = null; S.walkers = [];
    S.abgeruestet = false; S.depotWarnT = 0; S.sand = 0; S.sandCd = 0; S.sifa = SIFA_MAX; S.sifaDead = false;
    S.mot = ambientTemp(); S.motMax = S.mot; S.motCut = false; S.motWarnT = 0;
    LEV.val = LEV.thr = LEV.brk = 0; paintLever();
    for (const inc of incidents) inc.done = true;
    applyEvent(false);
    lineEvent = null;
    resetLandmarks();
    S.planBase = planAt(S.s); S.ann = null;
    S.camAng = sample(Math.max(0, S.s - tlen() / 2)).ang;
    applyZoom();
    toast('Einrückfahrt · Wagen in den Betriebshof bringen');
    showMsg('Letzte Fahrt: Kurs ' + S.lineId + ' einrücken und im Betriebshof abrüsten.', 'story');
    updateHud();
    resize();
  }
  async function again() {
    if (S.depotRun) {
      S.depotRun = false; S.story = null;
      reset();
      await restoreStorySet();
      return;
    }
    reset();
  }

  function ctxShow(title, sub, buttons, modal) {
    S.ctx = { title, sub, buttons, modal: !!modal };
    $('ctxTitle').textContent = title;
    $('ctxSub').textContent = sub || '';
    const box = $('ctxBtns');
    box.innerHTML = '';
    buttons.forEach((b, i) => {
      const el = document.createElement('button');
      el.textContent = b.label;
      if (b.primary) el.className = 'primary';
      el.addEventListener('click', () => {
        if (!b.keep) ctxHide();
        b.fn();
      });
      box.appendChild(el);
    });
    $('ctx').classList.remove('hidden');
    $('ctx').classList.toggle('modal', !!modal);
  }
  function ctxHide() {
    S.ctx = null;
    S.decide = null;
    $('ctx').classList.add('hidden');
    $('ctx').classList.remove('modal');
  }

  /* ------------------------------------------------------------- Logik */
  function reset() {
    S.s = line.start || 40; S.v = 0; S.doors = 0; S.doorTarget = 0;
    syncCars(); S.walkers = []; S.tut = null;
    S.served = new Set(); S.score = 0; S.t = 0; S.finished = false; S.paused = false;
    S.pax = 0; S.fines = 0; S.prevS = S.s; S.inc = null; S.doorFault = 0; S.signalFail = 0;
    S.alight = 0; S.board = 0; S.boardStop = null; S.msgT = 0; S.flavorT = 30;
    S.mood = 70; S.sifa = SIFA_MAX; S.sifaDead = false; S.sand = 0; S.sandCd = 0;
    S.lat = 0; S.shunt = null; S.rampDown = false; S.crossT = 8; S.contactCd = 0;
    const mt0 = ambientTemp();
    S.mot = mt0; S.motMax = mt0; S.motCut = false; S.motWarnT = 0; S.motTrips = 0; S.carHitT = 0;
    S.story = null; S.planBase = planAt(S.s); S.ann = null;
    S.depotRun = false; S.depotWarnT = 0; S.abgeruestet = false; S.finalIdleT = 0; S.finalHinted = false;
    S.conn = null; S.connHeld = 0; S.connMissed = 0; S.eventServed = 0;
    S.stats = { bells: 0, sand: 0, conn: 0, late: 0, missed: 0, badDoors: 0, reds: 0 };
    for (const st of stops) if (st.skip0 != null) st.skip = st.skip0;
    applyEvent(true);
    crossers = [];
    LEV.val = LEV.thr = LEV.brk = 0; paintLever();
    S.camAng = sample(S.s - tlen() / 2).ang;
    for (const st of stops) {
      st.connAsked = false;
      st.wait = st.wait0; st.served = false; st.missed = false; st.wait = st.skip ? 0 : st.wait;
      if (st.s < S.s - 1) st.served = true;
    }
    for (const nz of narrows) { nz.waited = false; nz.cleared = false; nz.warned = false; }
    for (const sw of switches) {
      sw.set = sw.set0; sw.scored = false; sw.penalized = false;
    }
    for (const inc of incidents) inc.done = false;
    for (const g of signals) { g.prio = false; g.prioT = 0; }
    resetLandmarks();
    setupTasks();
    ctxHide();
    $('end').classList.add('hidden');
    $('tut').classList.add('hidden');
    $('storyRow').classList.add('hidden');
    clearStoryBeat();
    $('storyEnd').classList.add('hidden');
    $('storyIntro').classList.add('hidden');
    $('storyMenu').classList.add('hidden');
    $('start').classList.remove('hidden');
    $('msg').className = '';
    $('btnPause').textContent = 'Pause';
    S.started = false;
    applyZoom();
    buildSettings();
    buildCarChips();
    updateHud();
  }

  function applyZoom() {
    const fa = freeArea();
    S.zoom = zoomFor(fa);
  }

  function serveStop(st) {
    st.served = true;
    S.served.add(st.name);
    S.boardStop = st;
    S.alight = Math.min(S.pax, 1 + Math.floor(Math.random() * Math.min(6, S.pax)));
    S.board = st.wait; st.wait = 0;
    S.alightT = 0.25;
    S.boardT = 0.5 * (SET.double ? 1.4 : 1);
    S.carPen.fill(false);
    spawnWalkers(st);
    S.score += 100;
    S.mood = Math.min(100, S.mood + 2);
    const d = planDelta();
    const onTime = Math.abs(d) <= 25;
    if (onTime) S.score += 30;
    else if (S.started) S.stats.late++;
    let tt = 'Halt ' + st.name + ' · +100' + (onTime ? ' · pünktlich +30' : '');
    if (st.event && !S.story) {
      S.score += 60; S.mood = Math.min(100, S.mood + 3);
      S.eventServed = (S.eventServed || 0) + 1;
      tt += ' · Andrang +60';
    }
    toast(tt);
    /* Die Ansage kommt beim Anfahren (siehe update), am Endhalt sofort. */
    const rawNext = nextStop();
    if (rawNext && rawNext.skip) showMsg('Nächster Halt entfällt: ' + rawNext.name);
    const nxt = nextRealStop();
    if (nxt) S.ann = { st: nxt, done: false };
    else {
      S.ann = null;
      /* In der Geschichte ist der Einstieg in ein Kapitel kein Linien-Endhalt. */
      if (!S.story) {
        showMsg('Endhaltestelle. Türen schließen, dann Wagen im Betriebshof abrüsten.', 'story');
        if (SET.voice) say('Endhaltestelle. Bitte alle aussteigen.');
      }
    }
  }

  /* Fahrgäste laufen sichtbar zur Tür und wieder zurück */
  function spawnWalkers(st) {
    const cars = [];
    for (let i = 0; i < S.car.length; i++) if (S.car[i] > 0.9 && carOnPlatform(i, st)) cars.push(i);
    if (!cars.length) cars.push(0);
    const COL = ['#37506b', '#6b3750', '#4a5c37', '#5b4a2f'];
    for (let i = 0; i < S.alight; i++) {
      const car = cars[i % cars.length];
      S.walkers.push({
        st, kind: 'out', t: 0, dur: 2.2 + Math.random() * 1.2, delay: i * 0.18,
        s0: carCenterS(car), off0: TRACK_OFF + 2.6,
        s1: st.s - 6 - (i % 4) * 2.2, off1: TRACK_OFF + 5.2,
        color: COL[i % COL.length], seed: Math.random() * 6.28,
      });
    }
    for (let i = 0; i < S.board; i++) {
      const car = cars[i % cars.length];
      S.walkers.push({
        st, kind: 'in', t: 0, dur: 2.4 + Math.random() * 1.4, delay: i * 0.2,
        s0: st.s - 4 - (i % 5) * 2.0, off0: TRACK_OFF + 5.4,
        s1: carCenterS(car), off1: TRACK_OFF + 2.6,
        color: COL[(i + 1) % COL.length], seed: Math.random() * 6.28,
      });
    }
  }
  function updateWalkers(dt) {
    for (const w of S.walkers) {
      if (w.delay > 0) { w.delay -= dt; continue; }
      w.t += dt / w.dur;
      if (w.t >= 1) {
        w.done = true;
        if (w.kind === 'in') {
          S.board = Math.max(0, S.board - 1);
          S.pax = Math.min(120, S.pax + 1); S.score += 8;
        } else {
          S.alight = Math.max(0, S.alight - 1);
          S.pax = Math.max(0, S.pax - 1);
        }
      }
    }
    S.walkers = S.walkers.filter(w => !w.done);
  }

  function resolveIncident(delta, text, cls) {
    if (delta) S.score += delta;
    if (text) {
      toast(text + (delta > 0 ? ' · +' + delta : delta < 0 ? ' · ' + delta : ''));
      showMsg(text, cls || (delta < 0 ? 'bad' : 'good'));
    }
    S.inc = null;
  }

  function triggerIncident(inc) {
    inc.done = true;
    if (inc.kind === 'door') {
      S.doorFault = 13;
      toast('Türstörung · Türen schließen langsam');
      showMsg('Zwischenfall: Türstörung – Türen reagieren träge', 'bad');
    } else if (inc.kind === 'signal') {
      S.signalFail = 18;
      toast('Ampelstörung · nächstes Signal frei');
      showMsg('Zwischenfall: Ampelstörung auf dem Abschnitt', 'bad');
    } else if (inc.kind === 'brake') {
      S.inc = { kind: 'brake', t: 0 };
      toast('Kind auf dem Gleis!');
      showMsg('ZWISCHENFALL: Kind auf dem Gleis – sofort bremsen!', 'bad');
      say('Achtung, Kind auf dem Gleis!');
    } else if (inc.kind === 'block') {
      S.inc = { kind: 'block', t: 0, hold: 0, ok: false };
      toast('Falschparker auf dem Gleis');
      showMsg('ZWISCHENFALL: Falschparker – anhalten und warten', 'bad');
    } else if (inc.kind === 'choice') {
      triggerChoice();
    } else {
      S.inc = { kind: 'text', t: 0 };
      showMsg('ZWISCHENFALL: ' + pick(INC_TEXTS, Math.random()), 'bad');
    }
  }

  function updateIncident(dt) {
    if (!S.inc) return;
    S.inc.t += dt;
    const k = S.inc.kind;
    if (k === 'brake') {
      if (S.v < 0.6) resolveIncident(70, 'Rechtzeitig gebremst', 'good');
      else if (S.inc.t > 6) resolveIncident(-110, 'Zu spät gebremst', 'bad');
    } else if (k === 'block') {
      if (!S.inc.ok) {
        if (S.v < 0.5 && S.inc.t > 0.5) { S.inc.ok = true; S.inc.hold = 3; }
        else if (S.inc.t > 8) resolveIncident(-100, 'Falschparker gerammt', 'bad');
      } else {
        S.v = Math.max(0, S.v - 3.2 * dt);
        S.inc.hold -= dt;
        if (S.inc.hold <= 0) resolveIncident(50, 'Falschparker beseitigt', 'good');
      }
    } else if (k === 'text') {
      if (S.inc.t > 3.5) resolveIncident(20, '');
    }
  }

  function updateAi(dt) {
    for (const a of ai) {
      a.v += Math.max(-2.4 * dt, Math.min(1.5 * dt, a.vmax - a.v));
      a.v = Math.max(0, a.v);
      a.s += a.v * dt;
      if (a.s > total - 45 || a.s < S.s - 320) {
        const cand = S.s + 360 + Math.random() * 240;
        a.s = cand < total - 80 ? cand : Math.min(total - 80, S.s + 60);
        a.v = 5;
      }
    }
  }

  function updateOncoming(dt) {
    for (const o of oncoming) {
      o.s -= o.v * dt;
      if (o.s < S.s - 420) {
        o.s = S.s + 480 + Math.random() * 380;
        if (o.s > total + 40) o.s = total + 20 + Math.random() * 80;
        o.v = 7 + Math.random() * 3.4;
      }
      if (o.s < -40) o.s = total + 20 + Math.random() * 80;
      for (const nz of narrows) {
        const inSection = S.s > nz.s0 && S.s - tlen() < nz.s1 + 4;
        /* Nur unmittelbar vor der Einfahrt reservieren, damit das rote
           Einfahrsignal auf der Anfahrt sichtbar bleibt. */
        const approach = !inSection && S.s > nz.s0 - 18;
        if (inSection && o.s > nz.s0 - 10 && o.s < nz.s1 + 18) {
          o.s = nz.s1 + 18;
        } else if (approach && o.s > nz.s0 + 45 && o.s < nz.s1 + 18) {
          /* Weit drin stehende Gegenbahn wartet draußen; nahe Bahnen
             fahren sichtbar aus, das Signal bleibt solange rot. */
          o.s = nz.s1 + 18;
        }
      }
    }
  }

  function updateShunt(dt) {
    const sh = S.shunt, sw = sh.sw;
    const t = Math.max(0, Math.min(1, (S.s - sw.s) / 18));
    S.lat = sh.sign * t * 8;
    if (sh.phase === 'in') {
      S.v = 3;
      S.s = Math.min(S.s + 3 * dt, sw.s + 19.5);
      if (S.s >= sw.s + 19.4) {
        sh.phase = 'wait'; S.v = 0;
        ctxShow('Falsch abgebogen', 'Die Weiche stand falsch. Rangieren und zurücksetzen.', [
          { label: 'RANGIEREN', primary: true, fn: () => { sh.phase = 'out'; toast('Rückwärts rangieren'); } },
        ]);
      }
    } else if (sh.phase === 'out') {
      S.s = Math.max(sw.s - 4, S.s - 2.4 * dt);
      S.v = 0;
      if (S.s <= sw.s - 3.9) {
        S.lat = 0; S.shunt = null; S.v = 0; S.prevS = S.s;
        sw.set = sw.req; sw.penalized = false;
        toast('Rangiert · Weiche gestellt');
        showMsg('Zurück auf dem Fahrgleis. Weiterfahrt möglich.', 'good');
        ctxHide();
      }
    }
  }

  function ambientTemp() {
    return SET.weather === 'snow' ? 20 : SET.weather === 'rain' ? 28 :
      SET.weather === 'fog' ? 26 : SET.weather === 'leaf' ? 24 : 34;
  }

  function updateCrossers(dt) {
    S.crossT -= dt;
    if (S.crossT <= 0 && S.started && !S.finished) {
      S.crossT = 7 + Math.random() * 7;
      {
        /* Fussgaenger und Autos queren nur an grossen Kreuzungen (c.sig)
           in ihrer eigenen Gruenphase, wenn keine Bahn in Reichweite ist.
           Naht die Bahn, verlaengert sich die Raeumzeit, bis alle durch sind. */
        const cand = crossings.filter(c => c.sig &&
          c.s > S.s + Math.max(8, S.v * 4) && c.s < S.s + 140 &&
          crossPhase(c) === 'cross' && !c.tramReq).sort((a, b) => a.s - b.s);
        if (cand.length) {
          const cs = cand[0].s;
          const dir = Math.random() < 0.5 ? -1 : 1;
          const kind = Math.random() < 0.55 ? 'car' : Math.random() < 0.55 ? 'bike' : 'person';
          crossers.push({
            s: cs, cross: cand[0], off: -13 * dir, dir,
            sp: kind === 'car' ? 4.5 + Math.random() * 3 : 1.7 + Math.random() * 1.4,
            kind, color: ['#c8453a', '#3f6fb0', '#d8d8d8', '#4a8a4f'][Math.floor(Math.random() * 4)],
            warned: false, cleared: false, yield: false, seed: Math.random() * 6.28,
          });
        }
      }
    }
    for (const c of crossers) {
      if (c.yield) c.off += Math.sign(c.off || 1) * 2.8 * dt;
      else c.off += c.dir * c.sp * dt;
      if (!c.warned && Math.abs(c.s - S.s) < 65) {
        c.warned = true;
        if (c.kind === 'person') showMsg('Fußgänger quert die Gleise – Klingel (K)!', 'bad');
        else if (c.kind === 'bike') showMsg('Radfahrer kreuzt die Gleise – Klingel (K)!', 'bad');
        else showMsg('Auto kreuzt die Gleise!', 'bad');
      }
      const hw = c.kind === 'car' ? 2.3 : c.kind === 'bike' ? 0.95 : 0.4;
      const body = c.s > S.s - tlen() - 1 && c.s < S.s + 1;
      if (!c.yield && body && Math.abs(c.off - tramOff(c.s)) < TRAM_W / 2 + hw && S.v > 1.5) {
        if (S.story) S.story.hits++;
        S.score -= 120;
        S.mood = Math.max(0, S.mood - 18);
        S.v = 0;
        c.off = 20;
        toast('Unfall mit Querverkehr · −120');
        showMsg('Zusammenstoß mit Querverkehr. Sofort gebremst.', 'bad');
      }
    }
    crossers = crossers.filter(c => Math.abs(c.off) < 14);
  }
  /* Klingel: Fussgaenger und Radfahrer treten zurueck, Autos fahren zuegig
     ueber die Kreuzung. Liefert die Zahl der Reagierenden fuer die Meldung. */
  function clearCrossers() {
    if (!S.started) return { walkers: 0, cars: 0 };
    let walkers = 0, cars = 0;
    for (const c of crossers) {
      if (c.cleared) continue;
      if (Math.abs(c.s - S.s) > 135 || Math.abs(c.off) > 13) continue;
      c.cleared = true;
      if (c.kind === 'car') { c.sp *= 1.8; c.warned = false; cars++; continue; }
      c.yield = true;
      walkers++;
    }
    return { walkers, cars };
  }
  /* Klingel schickt auch den fliessenden Strassenverkehr vom Gleis: Autos im
     Gleisbereich beschleunigen ueber die Kreuzung, statt vor der Haltlinie zu
     stehen und den Zug einzusperren. */
  /* Koerper des Autos gegen beide Gleise pruefen: Ecken, Kantenmitten und
     Mitte. So zaehlt auch eine schraege Front, nicht nur der Schwerpunkt. */
  function carOnRails(car) {
    const p = streetPoint(car.path, car.d);
    const lane = car.dir > 0 ? 1 : -1;
    const ox = p.x - Math.sin(p.ang) * XC.laneOff * lane;
    const oy = p.y + Math.cos(p.ang) * XC.laneOff * lane;
    const ca = Math.cos(p.ang), sa = Math.sin(p.ang);
    const ax = ca * car.len / 2, ay = sa * car.len / 2;
    const bx = -sa * car.wid / 2, by = ca * car.wid / 2;
    const probes = [{ x: ox, y: oy }];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      probes.push({ x: ox + ax * sx + bx * sy, y: oy + ay * sx + by * sy });
    }
    for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      probes.push({ x: ox + ax * sx + bx * sy, y: oy + ay * sx + by * sy });
    }
    for (const q of probes) {
      const tp = trackNearRail(q.x, q.y, S.s, 140);
      if (!tp) continue;
      if (tp.s < S.s - tlen() - 12 || tp.s > S.s + 90) continue;
      if (Math.abs(tp.off - tramOff(tp.s)) < TRAM_W / 2 + 0.25) return true;
    }
    return false;
  }
  function clearStreetCars() {
    if (!S.started) return 0;
    const me = offsetPoint(S.s, tramOff(S.s));
    let n = 0;
    for (const c of streetCars) {
      const p = streetPoint(c.path, c.d);
      if (Math.hypot(p.x - me.x, p.y - me.y) > 140) continue;
      if (!carOnRails(c)) continue;
      c.evade = 3.2;
      c.warned = false;
      c.blockT = 0;
      n++;
    }
    return n;
  }

  function update(dt) {
    if (!line || !S.started || S.paused || S.finished) return;
    if (S.decide) return;
    if (S.ctx && !S.ctx.modal && S.v > 0.6) ctxHide();
    S.t += dt;
    if (S.tut) updateTut();
    S.contactCd -= dt;
    if (S.doorFault > 0) S.doorFault -= dt;
    if (S.signalFail > 0) S.signalFail -= dt;
    if (S.sand > 0) S.sand -= dt;
    if (S.sandCd > 0) S.sandCd -= dt;
    if (S.motWarnT > 0) S.motWarnT -= dt;
    if (S.carHitT > 0) S.carHitT -= dt;
    if (S.depotWarnT > 0) S.depotWarnT -= dt;

    updateCrossers(dt);
    updateLandmarks();

    if (S.shunt) {
      updateShunt(dt);
      return;
    }

    /* Sifa (im Startbild abschaltbar) */
    if (SET.sifa && (S.v > 0.3 || LEV.thr > 0)) {
      S.sifa -= dt;
      if (S.sifa <= 0) {
        if (!S.sifaDead) { S.sifaDead = true; S.mood = Math.max(0, S.mood - 6); toast('Sifa! Wachsamkeitstaste drücken'); showMsg('Sifa ausgelöst – Zwangsbremsung bis zur Quittung', 'bad'); }
      }
    }

    const p = veh();
    const grip = Math.min(1.1, WX[SET.weather].grip + (S.sand > 0 ? 0.2 : 0));
    const mass = (1 + Math.min(0.22, S.pax * 0.0035)) * (SET.double ? 1.9 : 1);
    let thr = S.doors < 0.02 ? Math.max(keys.has('gas') ? 1 : 0, LEV.thr) : 0;
    const brk = Math.max(keys.has('brk') ? 1 : 0, LEV.brk);
    if (S.inc && S.inc.kind === 'block' && S.inc.ok) thr = 0;
    if (S.sifaDead) { thr = 0; }
    if (S.carHitT > 0) thr = 0;
    if (S.rampDown) thr = Math.min(thr, 0.25);

    /* Fahrmotoren: Dauerstrom heizt, kurze Fahrstufe 4 kühlt beim Rollen wieder ab */
    S.motMax = Math.max(S.motMax, S.mot);
    if (S.motCut) {
      thr = 0;
      S.mot -= dt * 2.8;
      if (S.mot <= 84) {
        S.motCut = false;
        toast('Motor abgekühlt · Leistung frei');
        showMsg('Fahrmotor wieder kühl. Mit Fahrstufe 2 oder 3 weiterfahren.', 'good');
      }
    } else {
      /* Erst ab 65 % Leistung heizt der Motor, Vollgas mit rund 1,2 °C/s.
         Bei 50 % und im Rollen kühlt er mit 0,7 °C/s – Vollgas ist damit
         eine Frage von Minuten, nicht von Sekunden. */
      const heat = thr > 0.65 ? Math.pow((thr - 0.65) / 0.35, 1.5) * 1.2 : -0.7;
      S.mot += heat * dt * (SET.double ? 1.15 : 1);
      if (S.mot >= 102) {
        S.motCut = true; S.motTrips++;
        S.score -= 60; S.mood = Math.max(0, S.mood - 8);
        LEV.val = LEV.thr = 0; paintLever();
        toast('Thermoschutz · Motor abgeschaltet −60');
        showMsg('Fahrmotor überhitzt! Zwangsbremsung – abkühlen lassen.', 'bad');
        say('Motor überhitzt. Thermoschutz hat abgeschaltet.');
      } else if (S.mot > 94 && S.motWarnT <= 0) {
        S.motWarnT = 9;
        toast('Motor heiß · Leistung gedrosselt');
      }
    }
    S.mot = Math.min(112, Math.max(ambientTemp(), S.mot));
    const derate = S.mot > 100 ? 0.45 : S.mot > 94 ? 0.7 : 1;

    let a = 0;
    if (thr > 0) {
      let power = p.accel * thr / mass * derate;
      power *= 1 - (1 - grip) * 0.3;
      if (SET.double) power *= 0.62;
      if (grip < 0.8 && !(S.sand > 0) && thr > 0.75 && S.v < 4) {
        power *= 0.55;
        if (Math.random() < dt * 0.8) toast('Räder schleudern · SANDEN');
      }
      a += power;
    }
    if (brk > 0) a -= p.brake * brk * grip / mass;
    if (thr === 0 && brk === 0) a -= p.coast / mass;
    if (S.sifaDead) a -= 3.2;
    if (S.motCut) a -= 2.2;
    S.v = Math.max(0, Math.min(p.vmax, S.v + a * dt));
    S.prevS = S.s;
    S.s = Math.min(total, S.s + S.v * dt);

    const rate = DOOR_RATE * (S.doorFault > 0 ? 0.45 : 1);
    for (let i = 0; i < S.carT.length; i++) {
      const dd = S.carT[i] - S.car[i];
      if (Math.abs(dd) > 1e-4) S.car[i] += Math.sign(dd) * Math.min(Math.abs(dd), dt * rate);
    }
    S.doors = S.car.length ? Math.max(...S.car) : 0;
    S.doorTarget = S.carT.length ? Math.max(...S.carT) : 0;
    if (S.doors < 0.02 && S.rampDown && S.board === 0 && S.alight === 0) S.rampDown = false;

    const st = stopAtPlatform();
    if (st && S.v < 0.25 && anyOpenCarOnPlatform(st)) serveStop(st);
    updateConnection(dt);
    updateTaskProgress();
    /* Ansage beim Anfahren: „Nächste Haltestelle …“ */
    if (S.v > 0.6 && S.s > S.prevS) {
      if (!S.ann) {
        const ns = nextRealStop();
        if (ns) S.ann = { st: ns, done: false, after: S.tut && S.tut.step === 0 ? 3.0 : 0 };
      }
      /* Die Fahrschul-Begrüßung bekommt drei Sekunden Vorsprung. */
      if (S.ann && !S.ann.done && S.t >= (S.ann.after || 0)) {
        S.ann.done = true;
        announceNext(S.ann.st);
      }
    }
    updateWalkers(dt);

    /* Geschichte: Funksprueche und Ziel der Schicht */
    if (S.story && !S.story.done) {
      const sr = S.story;
      while (sr.beatIdx < sr.beats.length && S.s >= sr.beats[sr.beatIdx].at) {
        const b = sr.beats[sr.beatIdx++];
        showMsg(b.who + ': „' + b.text + '“', 'story');
        showStoryBeat(b.who, b.text);
        if (SET.voice) say(b.text);
      }
      const dest = stops[sr.ch.to];
      if (dest && dest.served) {
        /* Mit dem Bedienen der Zielhaltestelle endet die Schicht sofort.
           Ankunftswerte werden vorher eingefroren, damit nichts nach dem
           Ziel noch Punkte, Klingelzaehler oder Unfaelle veraendert. */
        if (!sr.arrive) {
          sr.arrive = {
            t: S.t, punct: planDelta(), mood: Math.round(S.mood),
            motor: Math.round(S.motMax), hits: sr.hits, reds: sr.reds,
            shunts: sr.shunts, bells: sr.bells,
          };
        }
        endChapter(true);
        return;
      } else {
        if (dest && Math.abs(S.s - dest.s) <= STOP_WIN && S.v < 0.25 &&
            (!sr.hintT || S.t - sr.hintT > 8)) {
          sr.hintT = S.t;
          toast('Zielhaltestelle: Türen öffnen');
        }
        if (S.s > sr.toS + 45) { endChapter(false); return; }
      }
    }

    /* Vorrangschaltung */
    for (const g of signals) {
      /* An Kreuzungen entscheidet die Ampelphase; die "A"-Platte ist eine
         Anforderung, kein Freifahrtschein. */
      if (g.kind === 'cross') continue;
      if (!g.prio && g.s > S.s && g.s - S.s < 150 && S.v > 6) {
        g.prioT += dt;
        if (g.prioT > 1.2) g.prio = true;
      }
    }

    for (const g of signals) {
      if (S.prevS < g.s && S.s >= g.s) {
        const asp = signalAspect(g);
        if (asp === 'halt' && S.signalFail <= 0) {
          if (S.story) S.story.reds++;
          S.stats.reds++;
          S.score -= 50; S.fines++;
          S.mood = Math.max(0, S.mood - 4);
          toast('Rotlicht überfahren · −50');
          showMsg('Ampel Halt überfahren. Bitte künftig halten.', 'bad');
        } else if (asp !== 'halt') S.score += 5;
      }
    }

    /* Weichen */
    for (const sw of switches) {
      if (sw.s < S.s - 30 || sw.s > S.s + 40) continue;
      if (sw.set !== sw.req && S.s > sw.s - 1.5) {
        if (!sw.penalized) {
          sw.penalized = true; S.score -= 80;
          if (S.story) S.story.shunts++;
          S.shunt = { sw, sign: sw.req === 'L' ? 1 : -1, phase: 'in' };
          S.v = Math.min(S.v, 3);
          toast('Weiche falsch · in die Abstellung');
          showMsg('Falsche Weiche: abgebogen. Rangieren und zurücksetzen.', 'bad');
          say('Falsche Weiche. Rangieren.');
        }
      } else if (sw.set === sw.req && !sw.scored) {
        sw.scored = true; S.score += 30; toast('Weiche richtig · +30');
        if (S.tut) S.tut.switched = true;
      }
    }

    for (const nz of narrows) {
      if (nz.cleared) continue;
      const busy = narrowBusy(nz);
      const stopAt = nz.s0 - 17;
      if (busy && S.s > stopAt - 120 && S.s < stopAt + 1) {
        if (!nz.warned) {
          nz.warned = true; nz.waited = true;
          showMsg(nz.kind === 'single' ? 'Eingleisig: Gegenbahn abwarten' : 'Engstelle: Gegenbahn abwarten', 'bad');
          toast(nz.kind === 'single' ? 'Eingleisig · Gegenbahn kommt' : 'Gegenverkehr · bremsen');
        }
        const room = Math.max(1, stopAt - S.s);
        S.v = Math.min(S.v, Math.sqrt(2 * 2.4 * room));
        if (S.s > stopAt) { S.s = stopAt; S.v = 0; }
      }
      if (S.s > nz.s1) {
        nz.cleared = true;
        if (nz.waited) { S.score += 40; toast((nz.kind === 'single' ? 'Eingleisig frei' : 'Engstelle frei') + ' · +40'); }
      }
    }

    /* Baustellen: Halt entfällt, kein Tempolimit */
    const si = siteAt(S.s);
    if (si && !si.shown) {
      si.shown = true;
      showMsg('Baustelle: Halt ' + si.skip + ' entfällt', 'bad');
    }

    for (const inc of incidents) if (!inc.done && S.s >= inc.s) triggerIncident(inc);
    updateIncident(dt);

    for (const a2 of ai) {
      const rear = a2.s - a2.len;
      if (S.s > rear - 1.2 && S.s < a2.s + 1) {
        S.s = Math.max(rear - 1.2, S.s - 0.4);
        S.v = Math.min(S.v, Math.max(0, a2.v - 1));
        if (S.contactCd <= 0) {
          S.contactCd = 6;
          if (S.story) S.story.hits++;
          S.score -= 60;
          S.mood = Math.max(0, S.mood - 6);
          toast('Zu dicht aufgefahren · −60');
          showMsg('Auffahrgefahr! Abstand zur Kolonne halten.', 'bad');
        }
      }
    }

    S.flavorT -= dt;
    if (S.flavorT <= 0) {
      S.flavorT = 38 + Math.random() * 24;
      showMsg(pick(FLAVOR, Math.random()));
    }

    S.missT -= dt;
    if (S.missT <= 0) {
      S.missT = 1;
      for (const stop of stops) {
        if (stop.served || stop.skip || stop.missed) continue;
        if (S.story && stop.s > S.story.toS + 2) continue;
        /* Erst wenn der ganze Zug am Bahnsteig vorbei ist. */
        if (S.s - tlen() > stop.s + 12) {
          stop.missed = true;
          if (S.started) S.stats.missed++;
          toast('Halt verpasst: ' + stop.name + (stop.event && !S.story ? ' · Andrang verpasst' : ''));
          S.mood = Math.max(0, S.mood - (stop.event && !S.story ? 9 : 3));
        }
      }
    }

    if (S.pax > 0 && Math.random() < dt * 0.05) S.mood = Math.min(100, S.mood + 0.4);
    S.mood = Math.max(0, Math.min(100, S.mood));

    if (S.depotRun) {
      if (S.s >= total - 4 && S.v < 0.1) tryDepot();
    } else if (!S.story && S.s >= total - 4 && S.v < 0.1) {
      const fin = finalStopOf();
      const cleared = !fin || fin.served || S.s > fin.s + 14;
      if (cleared) { S.finalIdleT = 0; tryDepot(); }
      else if (S.doors < 0.02 && S.board === 0 && S.alight === 0 && !S.rampDown) {
        S.finalIdleT += dt;
        if (S.finalIdleT >= 1.2 && !S.finalHinted) {
          S.finalHinted = true;
          toast('Letzter Halt – Türen öffnen, danach abrüsten');
        }
        if (S.finalIdleT >= 4) { S.finalIdleT = 0; tryDepot(); }
      } else S.finalIdleT = 0;
    } else S.finalIdleT = 0;
  }

  function finalStopOf() {
    for (let i = stops.length - 1; i >= 0; i--) if (!stops[i].skip) return stops[i];
    return null;
  }
  function tryDepot() {
    if (S.finished || S.decide || (S.ctx && S.ctx.modal)) return;
    const closed = S.doors < 0.02 && S.board === 0 && S.alight === 0 && !S.rampDown;
    if (!closed) {
      const fin = S.depotRun ? null : finalStopOf();
      const inFin = !!fin && S.s >= fin.s - 4 && S.s <= fin.s + 14;
      if (inFin || S.board > 0 || S.alight > 0) return;
      if (S.depotWarnT <= 0) { S.depotWarnT = 2.5; toast('Türen schließen zum Abrüsten'); }
      return;
    }
    depotStep(1);
  }
  function depotStep(n) {
    S.decide = { t: 0 };
    if (n === 1) {
      ctxShow('Betriebshof · Abrüsten 1/3', 'Fahrschalter auf 0 stellen.', [
        { label: 'FAHRSCHALTER 0', primary: true, fn: () => { LEV.val = LEV.thr = LEV.brk = 0; paintLever(); toast('Fahrschalter auf 0'); depotStep(2); } },
      ], true);
    } else if (n === 2) {
      ctxShow('Betriebshof · Abrüsten 2/3', 'Türen verriegeln und Rampe prüfen.', [
        { label: 'TÜREN VERRIEGELN', primary: true, fn: () => { toast('Türen verriegelt'); depotStep(3); } },
      ], true);
    } else {
      ctxShow('Betriebshof · Abrüsten 3/3', 'Strom abschalten und Wagen abstellen.', [
        { label: 'STROM AUS', primary: true, fn: () => { S.abgeruestet = true; S.score += 20; toast('Abgerüstet · +20'); finish(); } },
      ], true);
    }
  }

  function finish() {
    S.finished = true;
    if (S.depotRun) {
      $('endText').textContent = 'Einrückfahrt abgeschlossen · Wagen im Betriebshof abgerüstet und abgestellt' +
        (S.score ? ' · +' + S.score + ' Punkte' : '') + '.';
      $('end').classList.remove('hidden');
      return;
    }
    finishTasks();
    const served = stops.filter(st => st.served || st.skip).length;
    const d = planDelta();
    const punct = Math.max(0, 240 - Math.abs(d));
    const moodBonus = Math.round(S.mood * 2);
    S.score += punct + moodBonus;
    CAREER.points += Math.max(0, S.score);
    CAREER.trips++;
    CAREER.best[S.lineId] = Math.max(CAREER.best[S.lineId] || 0, S.score);
    saveCareer();
    const lvl = level();
    const lmFound = landmarksNear.filter(x => S.spotted && S.spotted.has(x.ref.id)).length;
    const lmTxt = landmarksNear.length ? ` · Wahrzeichen ${lmFound}/${landmarksNear.length}` : '';
    const tdone = S.tasks.filter(t => t.done).length;
    const tbonus = S.tasks.filter(t => t.done).reduce((n, t) => n + t.reward, 0);
    const taskTxt = S.tasks.length ? ` · Aufträge ${tdone}/${S.tasks.length}` + (tbonus ? ` (+${tbonus})` : '') : '';
    const evTxt = lineEvent && !S.story && S.eventServed ? ` · Andrang ${S.eventServed}/${lineEvent.count}` : '';
    $('endText').textContent =
      `${served} von ${stops.length} Halten · ${S.pax} Fahrgäste · ` +
      `${fmtTime(S.t)} · ` +
      `${planTxt(d)} · Motor max ${Math.round(S.motMax)}° · Stimmung ${Math.round(S.mood)} · ${S.score} Punkte ` +
      `(Pünktlichkeit +${punct}, Stimmung +${moodBonus})${lmTxt}${evTxt}${taskTxt}` +
      `${S.abgeruestet ? ' · eingerückt & abgerüstet' : ''} · Karriere: ${lvl}`;
    $('end').classList.remove('hidden');
  }

  /* ------------------------------------------------------------ Eingabe */
  function openDoorsHere() {
    const st = stopsAt();
    let n = 0;
    for (let i = 0; i < S.carT.length; i++) {
      if (!st || carOnPlatform(i, st)) { S.carT[i] = 1; n++; }
    }
    if (st && n < S.carT.length) toast('Kurzer Bahnsteig · nur ' + n + ' Wagen am Bahnsteig');
  }
  function toggleDoors() {
    if (!S.started || S.paused || S.decide) return;
    if (S.doors < 0.5) {
      if (S.v > 0.3) { toast('Erst halten'); return; }
      const st = stopsAt();
      if (st && st.skip) { toast('Halt entfällt (Baustelle)'); return; }
      if (st && !st.stepFree && !S.rampDown) {
        ctxShow('Rampe nötig', 'Dieser Bahnsteig ist nicht barrierefrei.', [
          { label: 'RAMPE', primary: true, fn: () => { S.rampDown = true; openDoorsHere(); S.score += 10; S.mood = Math.min(100, S.mood + 3); toast('Rampe ausgefahren'); } },
          { label: 'ABBRECHEN', fn: () => {} },
        ]);
        return;
      }
      openDoorsHere();
    } else {
      if (S.board > 0 || S.alight > 0) {
        if (S.doorChime <= 0) { S.doorChime = 4; toast('Tür blockiert · Fahrgast steigt noch ein'); }
        return;
      }
      for (let i = 0; i < S.carT.length; i++) S.carT[i] = 0;
      if (S.rampDown) S.rampDown = false;
    }
    updateHud();
  }
  /* Türen je Wagen – W1 … W4 */
  function toggleCar(i) {
    if (!S.started || S.paused || S.decide || i >= S.carT.length) return;
    if (S.carT[i] > 0.5) { S.carT[i] = 0; updateHud(); return; }
    if (S.v > 0.3) { toast('Erst halten'); return; }
    const st = stopsAt();
    if (st && st.skip) { toast('Halt entfällt · Türen bleiben zu'); return; }
    if (st && !carOnPlatform(i, st) && !S.carPen[i]) {
      S.carPen[i] = true;
      S.stats.badDoors++;
      S.score -= 25;
      toast('Wagen ' + (i + 1) + ' neben dem Bahnsteig · −25');
    }
    S.carT[i] = 1;
    updateHud();
  }

  function togglePause() {
    S.paused = !S.paused;
    $('btnPause').textContent = S.paused ? 'Weiter' : 'Pause';
  }

  function setVehicle(i) {
    if (S.story) { toast('Fahrzeug ist für diese Schicht vorgegeben'); return; }
    let n = 0;
    do {
      S.veh = (i + VEHICLES.length) % VEHICLES.length;
      i = S.veh + 1;
      if (S.veh === VEHICLES.length - 1 && CAREER.points < VEHICLES[S.veh].unlock) {
        toast('Tatra ab ' + VEHICLES[S.veh].unlock + ' Karrierepunkten');
      }
      n++;
    } while (VEHICLES[S.veh].unlock && CAREER.points < VEHICLES[S.veh].unlock && n < VEHICLES.length);
    applyZoom();
    syncCars();
    buildCarChips();
    updateHud();
  }

  function setSwitch(dir) {
    if (!S.started || S.paused || S.decide || S.shunt) return;
    const sw = nextSwitch();
    if (!sw || sw.s - S.s > 520) { toast('Keine Weiche in Reichweite'); return; }
    sw.set = dir;
    if (sw.set === sw.req) {
      sw.penalized = false;
      if (S.tut) S.tut.switched = true;
      toast('Weiche ' + (dir === 'L' ? 'links' : 'rechts') + ' gestellt');
    } else {
      toast('Weiche ' + (dir === 'L' ? 'links' : 'rechts') + ' · falsch');
    }
    updateHud();
  }

  function pressSifa() {
    if (!SET.sifa) { toast('Sifa ist aus · im Startbild einschalten'); return; }
    if (!S.started) return;
    if (S.tut) S.tut.sifa = true;
    S.sifa = SIFA_MAX;
    if (S.sifaDead) { S.sifaDead = false; toast('Sifa quittiert'); }
  }
  function sand() {
    if (S.decide || S.sandCd > 0) return;
    S.sand = 4; S.sandCd = 12;
    if (S.started && !S.finished) S.stats.sand++;
    toast('Sanden · mehr Grip');
    updateHud();
  }
  function cycleCam() {
    SET.cam = (SET.cam + 1) % 4;
    saveSet();
    applyZoom();
    updateHud();
  }
  function toggleVoice() {
    SET.voice = !SET.voice;
    saveSet();
    updateHud();
    if (SET.voice) say('Ansagen eingeschaltet');
  }
  function takePhoto() {
    const c = document.createElement('canvas');
    c.width = W * 4; c.height = H * 4;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(cv, 0, 0, c.width, c.height);
    c.toBlob(b => {
      try {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = 'strassenbahn-' + S.lineId + '-' + Date.now() + '.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        toast('Foto gespeichert');
      } catch (e) { toast('Foto nicht möglich'); }
    });
  }

  function paintLever() {
    const knob = $('knob');
    const track = $('leverTrack');
    const f = 1 - (LEV.val + 1) / 2;
    const h = track.clientHeight || 158;
    const kh = knob.offsetHeight || 24;
    knob.style.top = (kh / 2 + f * (h - kh)) + 'px';
    knob.style.marginTop = (-kh / 2) + 'px';
    knob.textContent = String(Math.round(Math.abs(LEV.val) * 100));
    knob.classList.toggle('brk', LEV.val < 0);
  }
  function leverFromEvent(e) {
    const tr = $('leverTrack').getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (e.clientY - tr.top) / tr.height));
    let val = 1 - 2 * f;
    if (Math.abs(val) < 0.14) val = 0;
    /* Fahrstufen: 0, 25, 50, 75, 100 % */
    val = Math.round(val * 4) / 4;
    LEV.val = val;
    LEV.thr = Math.max(0, val);
    LEV.brk = Math.max(0, -val);
    paintLever();
  }

  addEventListener('keydown', (e) => {
    const k = e.key;
    if (!$('garage').classList.contains('hidden')) {
      if (k === 'Escape' || k === 'h' || k === 'H') closeGarage();
      return;
    }
    if (S.decide) { if (k === 'Escape' || k === ' ') e.preventDefault(); return; }
    if (['ArrowUp', 'ArrowDown', ' ', 'w', 's', 'd', 'z', 'x', 'f', 'g', 'k'].includes(k)) e.preventDefault();
    if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.add('gas');
    else if (k === 'ArrowDown' || k === 's' || k === 'S') keys.add('brk');
    else if (k === 'd' || k === 'D' || k === ' ') toggleDoors();
    else if (k === 'z' || k === 'Z' || k === 'q' || k === 'Q') setSwitch('L');
    else if (k === 'x' || k === 'X' || k === 'e' || k === 'E') setSwitch('R');
    else if (k === 'f' || k === 'F') pressSifa();
    else if (k === 'k' || k === 'K') bell();
    else if (k === 'g' || k === 'G') sand();
    else if (k === 'b' || k === 'B') {
      if (S.shunt && S.shunt.phase === 'wait') { S.shunt.phase = 'out'; ctxHide(); toast('Rückwärts rangieren'); }
    }
    else if (k === 'c' || k === 'C') cycleCam();
    else if (k === 'v' || k === 'V') takePhoto();
    else if (k === 'm' || k === 'M') toggleVoice();
    else if (k === 'p' || k === 'P') togglePause();
    else if (k === 'h' || k === 'H') openGarage();
    else if (k >= '7' && k <= '9') toggleCar(+k - 7);
    else if (k === '0') toggleCar(3);
    else if (k >= '1' && k <= '5') setVehicle(+k - 1);
    else if (k === 'r' || k === 'R') restartShift();
    else if (k === '+' || k === '=') S.zoom = Math.min(9 * K, S.zoom * 1.12);
    else if (k === '-' || k === '_') S.zoom = Math.max(1.2 * K, S.zoom / 1.12);
    else if (k === 'Escape') {
      if (!$('storyIntro').classList.contains('hidden')) $('btnIntroBack').click();
      else if (!$('storyMenu').classList.contains('hidden')) $('storyMenu').classList.add('hidden');
      else if (!$('stats').classList.contains('hidden')) $('stats').classList.add('hidden');
      else if (!$('ctx').classList.contains('hidden')) ctxHide();
    }
  });
  addEventListener('keyup', (e) => {
    const k = e.key;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.delete('gas');
    if (k === 'ArrowDown' || k === 's' || k === 'S') keys.delete('brk');
  });

  /* ------------------------------------------------------- Linien / Laden */
  const mapCache = new Map();

  async function fetchJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + ' ' + r.status);
    return r.json();
  }

  async function setLine(id, keepStart, dir) {
    if (loading || !LINES) return;
    const meta = LINES[id];
    if (!meta) return;
    const prevDir = S.dir;
    loading = true;
    try {
      if (!mapCache.has(id)) {
        if ($('start').classList.contains('hidden')) toast('Linie ' + id + ' lädt …');
        mapCache.set(id, await fetchJSON('assets/game/map_' + id + '.json'));
      }
      map = mapCache.get(id);
      if (dir === 1 || dir === -1) S.dir = dir;
      const rev = S.dir < 0;
      lineCol = meta.color;
      S.lineId = String(id);
      clearWorld();
      /* Erst die kanonische Hinrichtung bauen, für die Rückfahrt dann
         dieselbe Welt spiegeln (Halte, Eingleis, Wahrzeichen, Ereignisse). */
      line = meta;
      buildPath(meta.chain);
      buildWorld();
      if (rev) mirrorWorld(meta);
      buildLandmarkLine();
      buildTracks();
      indexItems();
      buildStreetTraffic();
      buildCrossings();
      buildSignals();
      seedStreetCars();
      buildAmbient();
      const vi = VEHICLES.findIndex(v => v.name === meta.vehicle);
      S.veh = vi >= 0 ? vi : 1;
      reset();
      if (keepStart) { $('start').classList.add('hidden'); S.started = true; }
      paintLineButtons();
      resize();
      updateHud();
      const ls = line.stops;
      $('lineInfo').textContent =
        `Linie ${id} · ${(total / 1000).toFixed(1).replace('.', ',')} km · ${ls.length} Halte · ${veh().name} · ` +
        `${Math.round(veh().vmax * 3.6)} km/h`;
      $('lineInfo').title = ls[0].name + ' → ' + ls[ls.length - 1].name;
    } catch (err) {
      S.dir = prevDir;
      toast('Linie ' + id + ' konnte nicht geladen werden');
      console.error(err);
    } finally {
      loading = false;
    }
  }

  function paintLineButtons() {
    for (const b of $('linePick').children) b.classList.toggle('on', b.dataset.line === S.lineId);
    const badge = $('titleBadge');
    if (badge) {
      badge.textContent = S.lineId;
      const hex = String(lineCol || '#f6c40a').replace('#', '');
      const rr = parseInt(hex.slice(0, 2), 16) || 0, gg = parseInt(hex.slice(2, 4), 16) || 0, bb = parseInt(hex.slice(4, 6), 16) || 0;
      const lum = 0.299 * rr + 0.587 * gg + 0.114 * bb;
      badge.style.background = lineCol || '#f6c40a';
      badge.style.color = lum < 135 ? '#fff' : '#1a1405';
      badge.style.textShadow = lum < 135 ? '1px 1px 0 rgba(0,0,0,.55)' : 'none';
    }
    paintDirPick();
  }

  /* Richtungswahl im Startbild: Hin- und Rückrichtung mit Endstellen. */
  function paintDirPick() {
    const box = $('dirPick');
    if (!box) return;
    const meta = LINES && LINES[S.lineId];
    if (!meta || !meta.stops || !meta.stops.length) return;
    const a = meta.stops[0].name, b = meta.stops[meta.stops.length - 1].name;
    const opts = [
      { dir: 1, label: 'HINFAHRT', route: a + ' → ' + b },
      { dir: -1, label: 'RÜCKFAHRT', route: b + ' → ' + a },
    ];
    box.innerHTML = '';
    for (const o of opts) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dirbtn' + (S.dir === o.dir ? ' on' : '');
      btn.dataset.dir = String(o.dir);
      btn.setAttribute('aria-pressed', S.dir === o.dir ? 'true' : 'false');
      const ic = document.createElement('i'); ic.textContent = S.dir === o.dir ? '▶' : '›';
      const lab = document.createElement('b'); lab.textContent = o.label;
      const rt = document.createElement('span'); rt.textContent = o.route;
      btn.append(ic, lab, rt);
      btn.addEventListener('click', async () => {
        if (loading || S.story || S.dir === o.dir) return;
        S.dir = o.dir;
        SET.dir = o.dir;
        saveSet();
        keys.clear();
        await setLine(S.lineId);
      });
      box.appendChild(btn);
    }
  }

  function buildLineButtons() {
    const ids = Object.keys(LINES);
    const target = $('linePick');
    target.innerHTML = '';
    for (const id of ids) {
      const b = document.createElement('button');
      b.dataset.line = String(id);
      b.textContent = id;
      b.style.background = LINES[id].color;
      b.addEventListener('click', () => setLine(String(id)));
      target.appendChild(b);
    }
    paintLineButtons();
  }

  /* ---------------------------------------------------- Einstellungen */
  const SET_DEFS = [
    { key: 'sifa', label: 'Sifa', opts: [[true, 'AN'], [false, 'AUS']] },
    { key: 'weather', label: 'Wetter', opts: [['sun', 'SONNE'], ['rain', 'REGEN'], ['snow', 'SCHNEE'], ['leaf', 'LAUB'], ['fog', 'NEBEL']] },
    { key: 'night', label: 'Zeit', opts: [[false, 'TAG'], [true, 'NACHT']] },
    { key: 'double', label: 'Zug', opts: [[false, 'SOLO'], [true, 'DOPPEL']] },
    { key: 'cam', label: 'Kamera', opts: [[0, 'VERFOLG'], [1, 'FÜHRERSTAND'], [2, 'MITFAHRER'], [3, 'VOGEL']] },
    { key: 'voice', label: 'Ansagen', opts: [[false, 'AUS'], [true, 'AN']] },
    { key: 'sfx', label: 'Geräusch', opts: [[true, 'AN'], [false, 'AUS']] },
    { key: 'event', label: 'Andrang', opts: [['auto', 'AUTO'], ['off', 'AUS'], ['stadion', 'STADION'], ['markt', 'MARKT']] },
  ];

  function buildSettings() {
    const box = $('setRows');
    box.innerHTML = '';
    for (const def of SET_DEFS) {
      const row = document.createElement('div');
      row.className = 'setrow';
      const lab = document.createElement('span');
      lab.textContent = def.label;
      row.appendChild(lab);
      const wrap = document.createElement('div');
      wrap.className = 'setopts';
      for (const [val, txt] of def.opts) {
        const b = document.createElement('button');
        b.textContent = txt;
        b.dataset.k = def.key;
        b.dataset.v = String(val);
        b.addEventListener('click', () => {
          SET[def.key] = typeof val === 'boolean' ? val : def.key === 'cam' ? +val : String(val);
          if (def.key === 'sifa' && !SET.sifa) { S.sifaDead = false; S.sifa = SIFA_MAX; }
          if (def.key === 'event') {
            applyEvent(!S.story);
            for (const st of stops) st.wait = st.skip ? 0 : st.wait0;
          }
          saveSet();
          buildSettings();
          applyZoom();
          updateHud();
        });
        wrap.appendChild(b);
      }
      row.appendChild(wrap);
      box.appendChild(row);
    }
    paintSettings();
    $('career').textContent =
      `Karriere: Level ${level()} · ${CAREER.points} Punkte · ${CAREER.trips} ${CAREER.trips === 1 ? 'Fahrt' : 'Fahrten'}` +
      (CAREER.best[S.lineId] ? ` · Bestwert Linie ${S.lineId}: ${CAREER.best[S.lineId]}` : '') +
      (CAREER.points >= 3000 ? ' · Tatra freigeschaltet' : ` · Tatra ab 3000 Punkten`);
    paintStoryHint();
    const evEl = $('eventInfo');
    if (evEl) {
      if (SET.event === 'off') evEl.textContent = 'Andrang: aus.';
      else if (lineEvent) evEl.textContent = 'Andrang: ' + lineEvent.title + ' – mehr Fahrgäste an ' + lineEvent.count + (lineEvent.count === 1 ? ' Halt.' : ' Halten.');
      else if (SET.event === 'stadion') evEl.textContent = 'Andrang: Diese Linie hält nicht am Stadion.';
      else if (SET.event === 'markt') evEl.textContent = 'Andrang: Diese Linie hält nicht am Markt.';
      else evEl.textContent = 'Andrang: keiner auf dieser Linie.';
    }
  }
  /* ------------------------------------------- Statistik und Fortschritt */
  function paintVer() {
    const el = $('ver');
    if (el) {
      el.textContent = 'Version ' + BUILD + ' · Gleisdaten © OpenStreetMap-Mitwirkende (ODbL)';
    }
  }

  function openStats() {
    const lv = level();
    $('statsTop').textContent =
      `Level ${lv} · ${CAREER.points} Punkte · ${CAREER.trips} ${CAREER.trips === 1 ? 'Fahrt' : 'Fahrten'}` +
      (CAREER.points >= 3000 ? ' · Tatra freigeschaltet' : ' · Tatra ab 3000 Punkten');
    const grid = $('statsLines');
    grid.innerHTML = '';
    const ids = Object.keys(LINES || {}).sort((a, b) => +a - +b);
    for (const id of ids) {
      const row = document.createElement('div');
      const best = CAREER.best[id];
      if (!best) row.className = 'none';
      const name = document.createElement('span');
      name.textContent = 'Linie ' + id;
      const val = document.createElement('b');
      val.textContent = best ? String(best) : '—';
      row.appendChild(name);
      row.appendChild(val);
      grid.appendChild(row);
    }
    const done = STORY.filter(c => STORY_SAVE.done[c.id]);
    const next = STORY.find(c => !STORY_SAVE.done[c.id]);
    const pts = done.reduce((n, c) => n + (STORY_SAVE.best[c.id] || 0), 0);
    $('statsStory').textContent = 'Geschichte: ' + done.length + '/' + STORY.length + ' Schichten' +
      (pts ? ' · ' + pts + ' Punkte' : '') +
      (next ? ' · nächste: Schicht ' + (STORY.indexOf(next) + 1) : ' · alle geschafft');
    $('stats').classList.remove('hidden');
  }

  /* Zwei Klicks, damit niemand Karriere und Geschichte versehentlich verliert. */
  let wipeArmed = 0;
  function wipeProgress() {
    const b = $('btnWipe');
    if (!b) return;
    if (!wipeArmed) {
      b.classList.add('armed');
      b.textContent = 'WIRKLICH LÖSCHEN? KLICK NOCHMAL';
      wipeArmed = setTimeout(() => {
        wipeArmed = 0;
        b.classList.remove('armed');
        b.textContent = 'FORTSCHRITT LÖSCHEN';
      }, 5000);
      return;
    }
    clearTimeout(wipeArmed);
    wipeArmed = 0;
    CAREER = { points: 0, trips: 0, best: {} };
    STORY_SAVE = { done: {}, best: {} };
    try {
      localStorage.removeItem('tramdd.career');
      localStorage.removeItem('tramdd.story');
    } catch (e) {}
    S.veh = 0;
    $('btnVeh').textContent = VEHICLES[S.veh].name;
    b.classList.remove('armed');
    b.textContent = 'FORTSCHRITT GELÖSCHT';
    setTimeout(() => { b.textContent = 'FORTSCHRITT LÖSCHEN'; }, 2400);
    buildSettings();
    updateHud();
  }

  function paintSettings() {
    for (const b of $('setRows').querySelectorAll('button')) {
      const k = b.dataset.k;
      const v = b.dataset.v;
      const cur = SET[k];
      const on = typeof cur === 'boolean' ? String(cur) === v : String(cur) === v;
      b.classList.toggle('on', on);
    }
  }

  function buildCarChips() {
    const box = $('cars');
    if (!box) return;
    box.innerHTML = '';
    for (let i = 0; i < veh().sec; i++) {
      const b = document.createElement('button');
      b.dataset.car = String(i);
      b.textContent = 'W' + (i + 1);
      b.title = 'Türen Wagen ' + (i + 1);
      b.addEventListener('click', (e) => { e.preventDefault(); toggleCar(i); });
      box.appendChild(b);
    }
  }

  /* -------------------------------------------------------------- Garage */
  function paintSkinPreview(cnv, sk) {
    const g = cnv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#0e1720'; g.fillRect(0, 0, cnv.width, cnv.height);
    g.fillStyle = '#162630'; g.fillRect(0, 0, cnv.width, 12);
    g.fillStyle = '#1b2c33'; g.fillRect(0, 19, cnv.width, 11);
    g.fillStyle = '#263e39'; g.fillRect(0, 21, cnv.width, 9);
    g.fillStyle = '#8b9aa0'; g.fillRect(2, 25, cnv.width - 4, 1); g.fillRect(2, 28, cnv.width - 4, 1);
    g.fillStyle = '#2b4148'; g.fillRect(0, 18, cnv.width, 1);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(5, 20, 102, 2);
    const spr = sprite('#ffd21a', sk);
    for (let i = 0; i < 3; i++) {
      const x = 4 + i * 35;
      g.drawImage(spr, x, 9, 34, 10);
      if (i < 2) { g.fillStyle = '#1a2229'; g.fillRect(x + 34, 11, 1, 6); }
    }
    g.fillStyle = '#ffe9a3';
    g.fillRect(106, 11, 1, 1); g.fillRect(106, 16, 1, 1);
    g.fillStyle = lineCol; g.fillRect(0, 23, 3, 5);
  }
  function paintGarage() {
    const grid = $('skinGrid');
    if (!grid) return;
    const cur = playerSkin();
    grid.innerHTML = '';
    for (const sk of SKINS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'skin' + (sk.id === cur.id ? ' on' : '');
      b.dataset.skin = sk.id;
      const c = document.createElement('canvas');
      c.width = 112; c.height = 30;
      paintSkinPreview(c, sk);
      const nm = document.createElement('b'); nm.textContent = sk.name;
      const sb = document.createElement('span'); sb.textContent = sk.sub;
      b.appendChild(c); b.appendChild(nm); b.appendChild(sb);
      b.addEventListener('click', () => {
        SET.skin = sk.id;
        saveSet();
        updateHud();
        for (const el of grid.children) el.classList.toggle('on', el.dataset.skin === sk.id);
        const sub2 = $('garageSub');
        if (sub2) sub2.textContent = 'Wähle ein Design für deine Bahn · aktuell: ' + sk.name + '.';
        toast('Design: ' + sk.name);
      });
      grid.appendChild(b);
    }
    const sub = $('garageSub');
    if (sub) sub.textContent = 'Wähle ein Design für deine Bahn · aktuell: ' + cur.name + '.';
  }
  let garagePaused = null;
  function openGarage() {
    const box = $('garage');
    if (!box || !box.classList.contains('hidden')) return;
    garagePaused = (S.started && !S.finished) ? S.paused : null;
    if (garagePaused !== null) { S.paused = true; $('btnPause').textContent = 'Weiter'; }
    keys.clear();
    paintGarage();
    box.classList.remove('hidden');
  }
  function closeGarage() {
    const box = $('garage');
    if (!box || box.classList.contains('hidden')) return;
    box.classList.add('hidden');
    if (garagePaused !== null) {
      S.paused = !!garagePaused;
      $('btnPause').textContent = S.paused ? 'Weiter' : 'Pause';
      garagePaused = null;
    }
    keys.clear();
  }

  function bind() {
    $('btnTut').addEventListener('click', startTutorial);
    $('btnStory').addEventListener('click', openStoryMenu);
    $('btnStoryBack').addEventListener('click', () => $('storyMenu').classList.add('hidden'));
    $('btnIntroGo').addEventListener('click', () => { if (introChapterId) startChapter(introChapterId); });
    $('btnIntroBack').addEventListener('click', () => {
      if (S.story) exitStoryRun();
      else { $('storyIntro').classList.add('hidden'); openStoryMenu(); }
    });
    $('btnNextChapter').addEventListener('click', () => {
      const st = S.story;
      if (!st) { openStoryMenu(); return; }
      if (!st.arrived) { startChapter(st.ch.id); return; }
      const i = STORY.indexOf(st.ch);
      if (STORY[i + 1]) showStoryIntro(STORY[i + 1].id);
      else exitStoryRun();
    });
    $('btnToStory').addEventListener('click', exitStoryRun);
    $('btnGo').addEventListener('click', async () => {
      if (S.story) { S.story = null; await restoreStorySet(); }
      $('storyRow').classList.add('hidden');
      clearStoryBeat();
      $('start').classList.add('hidden');
      S.started = true;
      S.prevS = S.s;
      toast('Los – Hebel hoch gibt Strom');
      if (lineEvent && !S.story) {
        showMsg('Andrang: ' + lineEvent.title + ' – mehr Fahrgäste an ' + lineEvent.count + (lineEvent.count === 1 ? ' Halt.' : ' Halten.'), 'story');
      }
      if (SET.voice) say('Abfahrt.');
    });
    $('btnPause').addEventListener('click', togglePause);
    $('btnStats').addEventListener('click', openStats);
    $('btnStatsBack').addEventListener('click', () => $('stats').classList.add('hidden'));
    $('btnWipe').addEventListener('click', wipeProgress);
    $('btnVeh').addEventListener('click', () => setVehicle(S.veh + 1));
    $('btnDoor').addEventListener('click', (e) => { e.preventDefault(); toggleDoors(); });
    $('btnAgain').addEventListener('click', again);
    $('btnDepot').addEventListener('click', startStoryDepot);
    $('btnLine').addEventListener('click', () => {
      if (S.story) {
        S.decide = { t: 0 };
        ctxShow('Schicht beenden?', 'Der Fortschritt dieser Schicht geht verloren.', [
          { label: 'WEITERFAHREN', fn: () => {} },
          { label: 'BEENDEN', primary: true, fn: leaveStory },
        ], true);
        return;
      }
      if (S.tut) { reset(); return; }
      S.started = false;
      buildSettings();
      $('start').classList.remove('hidden');
    });
    $('btnSwL').addEventListener('click', (e) => { e.preventDefault(); setSwitch('L'); });
    $('btnSwR').addEventListener('click', (e) => { e.preventDefault(); setSwitch('R'); });
    $('btnSifa').addEventListener('click', (e) => { e.preventDefault(); pressSifa(); });
    $('btnBell').addEventListener('click', (e) => { e.preventDefault(); bell(); });
    $('btnSand').addEventListener('click', (e) => { e.preventDefault(); sand(); });
    $('btnGarageStart').addEventListener('click', openGarage);
    $('btnGarage').addEventListener('click', openGarage);
    $('btnGarageBack').addEventListener('click', closeGarage);
    $('btnGarageX').addEventListener('click', closeGarage);
    $('garage').addEventListener('click', (e) => { if (e.target === $('garage')) closeGarage(); });
    $('btnCam').addEventListener('click', cycleCam);
    $('btnVoice').addEventListener('click', toggleVoice);
    $('btnShot').addEventListener('click', takePhoto);

    const lever = $('lever');
    let drag = false;
    lever.addEventListener('pointerdown', (e) => {
      if (S.decide) { e.preventDefault(); return; }
      drag = true;
      try { lever.setPointerCapture(e.pointerId); } catch (_) {}
      leverFromEvent(e);
      e.preventDefault();
    });
    lever.addEventListener('pointermove', (e) => { if (drag && !S.decide) leverFromEvent(e); });
    lever.addEventListener('pointerup', (e) => { drag = false; try { lever.releasePointerCapture(e.pointerId); } catch (_) {} });
    lever.addEventListener('pointercancel', () => { drag = false; });

    /* Der AudioContext darf nur aus einer echten Eingabe heraus starten,
       sonst bleibt das Fahrgeräusch stumm (Autoplay-Sperre). */
    const unlockAudio = () => { if (SET.sfx || SET.voice) audioCtx(); };
    addEventListener('pointerdown', unlockAudio, { once: true });
    addEventListener('keydown', unlockAudio, { once: true });

    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      S.zoom = Math.max(1.2 * K, Math.min(9 * K, S.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
    }, { passive: false });
  }

  /* ------------------------------------------------------------- Start */
  function resize() {
    const st = $('stage').getBoundingClientRect();
    /* Ein Pixel soll etwa 4 CSS-Pixel groß sein: 2x bis 3x der alten
       192x108-Leinwand, damit die Pixel sichtbar bleiben. In Viertel-
       schritten, weil 192 und 108 durch 4 teilbar sind. */
    const want = (st.height || 540) / 108 / 4;
    K = Math.max(2, Math.min(3, Math.round(want * 4) / 4));
    W = Math.round(192 * K); H = Math.round(108 * K);
    cv.width = W; cv.height = H;
    applyZoom();
    $('stage').classList.toggle('short', st.height < 430);
  }

  let last = 0, hudTick = 6;
  function loop(ts) {
    const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0);
    last = ts;
    updateOncoming(dt);
    updateAi(dt);
    updateCrossings(dt);
    updateStreetTraffic(dt);
    update(dt);
    updateEngine();
    updateLmkCard(dt);
    if (line) { followCam(dt); drawWorld(); }
    if (--hudTick <= 0) { updateHud(); hudTick = 6; }
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) $('toast').classList.remove('on');
    }
    if (S.msgT > 0) {
      S.msgT -= dt;
      if (S.msgT <= 0) $('msg').className = '';
    }
    if (S.doorChime > 0) S.doorChime -= dt;
    requestAnimationFrame(loop);
  }

  (async () => {
    try {
      const boot = await Promise.all([
        fetchJSON('assets/world/lines.json'),
        fetchJSON('assets/game/landmarks.json').catch(() => ({ landmarks: [] })),
      ]);
      LINES = boot[0].lines;
      landmarks = (boot[1] && boot[1].landmarks) || [];
      S.dir = SET.dir === -1 ? -1 : 1;
      buildLineButtons();
      buildSettings();
      paintVer();
      await setLine('1');
      bind();
      paintLever();
      requestAnimationFrame(loop);
    } catch (e) {
      document.body.innerHTML = '<p style="padding:20px;color:#f88">Strecken konnten nicht geladen werden: ' + e + '</p>';
    }
  })();

  addEventListener('resize', () => { if (line) resize(); });

  /* Debug-Haken für Tests */
  const toastLog = [];
  const _toast0 = toast;
  toast = (t) => { toastLog.push(t); _toast0(t); };
  window.__tram = {
    S, SET, CAREER, audioState: () => (ac ? ac.state : 'none'),
    skins: SKINS, get skin() { return playerSkin(); },
    transferFor: (name) => transferText({ name }),
    sayText: (st) => 'Nächste Haltestelle: ' + stopSpoken(st.name) + '.' + transferText(st),
    openGarage, closeGarage, paintGarage,
    get line() { return line; }, get stops() { return stops; },
    get switches() { return switches; }, get signals() { return signals; },
    get narrows() { return narrows; }, get sites() { return sites; }, get crossings() { return crossings; },
    get oncoming() { return oncoming; }, get ai() { return ai; },
    get incidents() { return incidents; }, get crossers() { return crossers; },
    get lineEvent() { return lineEvent; }, get tasks() { return S.tasks; }, get conn() { return S.conn; },
    get stats() { return S.stats; }, get depotRun() { return S.depotRun; },
    choices: CHOICES, triggerChoice, triggerIncident,
    get streetCars() { return streetCars; }, get roadPaths() { return roadPaths; },
    get landmarks() { return landmarks; }, get landmarksNear() { return landmarksNear; },
    get streetLamps() { return streetLamps; }, getSpotted: () => Array.from(S.spotted),
    get greenery() { return greenery; }, get parkedCars() { return parkedCars; },
    get ambient() { return ambientWalkers.length; },
    crossPhase, tramGreen, carGreen, crossingOccupied, setLine,
    armEntry, carGap, carStopPlan, carExitClear, carTouchesTram, carOnRails,
    clearStreetCars, trackNear,
    stepTraffic: (dt) => updateStreetTraffic(dt),
    stepCrossings: (dt) => updateCrossings(dt),
    render: (dt) => { if (line) { followCam(dt == null ? 0.5 : dt); drawWorld(); } },
    get lineStops() { return stops; },
    crossInfo: () => crossings.map((c, i) => ({
      i, s: +c.s.toFixed(1), sMin: +c.sMin.toFixed(1), sMax: +c.sMax.toFixed(1),
      major: !!c.major, sig: !!c.sig, arms: c.roads.length,
      state: c.state, t: +c.t.toFixed(1), phase: crossPhase(c),
      green: tramGreen(c), occupied: crossingOccupied(c),
      carReq: c.carReq || 0, tramReq: !!c.tramReq, tClear: +(c.tClear || 0).toFixed(2),
      carsWaiting: streetCars.filter(sc => c.roads.some(arm =>
        arm.road === sc.path && Math.abs(sc.d - arm.dRoad) < 40)).length,
    })),
    get walkers() { return S.walkers; }, get tut() { return S.tut; },
    story: {
      list: STORY, save: STORY_SAVE, start: startChapter, open: openStoryMenu,
      unlocked: chapterUnlocked, end: endChapter, leave: leaveStory,
      get active() { return S.story; }, result: () => storyResult(),
    },
    get total() { return total; },
    get bedSegs() { return bedSegs; },
    get toasts() { return toastLog; },
    nf: (s) => narrowFactor(s),
    tlen: () => tlen(),
    stopAtPlatform, narrowBusy, signalAspect,
    setS: (s) => { S.s = s; S.prevS = s; S.v = 0; },
    doors: (v) => { for (let i = 0; i < S.carT.length; i++) S.carT[i] = v; },
    bell, startTutorial, toggleCar, toggleDoors, openDoorsHere,
    carInfo: () => S.car.map((v, i) => ({
      car: i + 1, center: +carCenterS(i).toFixed(1),
      plat: (stopsAt() || {}).plat, ok: carOnPlatform(i, stopsAt()),
    })),
    streetInfo: () => {
      const me = offsetPoint(S.s, tramOff(S.s));
      return streetCars.map(c => { const p = streetPoint(c.path, c.d); return Math.round(Math.hypot(p.x - me.x, p.y - me.y)); });
    },
  };
})();
