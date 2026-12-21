/* نتائجي — كشوف درجات التلاميذ. تعمل بلا حساب وبلا خادم: البيانات على هاتف المعلم، والتفعيل برمز موقَّع. */
(() => {
'use strict';
const C = window.CONFIG;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2800); };
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const r2 = x => Math.round(x * 100) / 100;
const num = x => String(r2(x));
const go = h => { if (location.hash === h) route(); else location.hash = h; };

/* ---------- التخزين ---------- */
const KEY = 'nataiji_v1', DEVKEY = 'nataiji_dev', OWNERKEY = 'nataiji_owner';
const AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function genDevice() { const b = crypto.getRandomValues(new Uint8Array(8)); const s = [...b].map(x => AL[x & 31]).join(''); return s.slice(0, 4) + '-' + s.slice(4); }
function deviceId() { try { let d = localStorage.getItem(DEVKEY); if (!d) { d = genDevice(); localStorage.setItem(DEVKEY, d); } return d; } catch (e) { return 'XXXX-XXXX'; } }
const ABS = 'غ'; /* قيمة «غائب» في النقاط */
const fresh = () => ({ v: 1, teacher: '', school: '', wilaya: '', insp: '', showPct: false, showRemark: false, showMedals: true, showNns: true, topN: 3, tour: false, license: null, lastBackup: 0, classes: [] });
let DB = (() => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) return d; } catch (e) {} return fresh(); })();
function save() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { toast('تعذّر الحفظ: ذاكرة الهاتف ممتلئة'); } }
try { navigator.storage?.persist?.(); } catch (e) {}

/* ---------- الترخيص (توقيع ECDSA — يتحقق منه التطبيق بالمفتاح العام) ---------- */
const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const normDev = d => String(d || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})$/, '$1-$2');
let PRO = false, EXP = '', FREE = false;
async function verifyToken(tok) {
  try {
    const [p, s] = String(tok || '').trim().split('.'); if (!p || !s) return null;
    const payload = dec.decode(unb64u(p)), [d, e] = payload.split('|');
    const key = await crypto.subtle.importKey('jwk', C.PUBLIC_KEY, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, unb64u(s), enc.encode(payload));
    return ok ? { device: d, exp: e } : null;
  } catch (e) { return null; }
}
async function signToken(device, exp, jwk) {
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const payload = normDev(device) + '|' + exp;
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(payload));
  return b64u(enc.encode(payload)) + '.' + b64u(sig);
}
async function refreshLicense() {
  PRO = false; EXP = ''; FREE = false;
  const v = DB.license ? await verifyToken(DB.license) : null;
  if (v && normDev(v.device) === deviceId() && new Date(v.exp + 'T23:59:59') >= new Date()) { PRO = true; EXP = v.exp; }
  if (!PRO && C.FREE_UNTIL && new Date().toISOString().slice(0, 10) <= C.FREE_UNTIL) { PRO = true; FREE = true; EXP = C.FREE_UNTIL; }
  $('#hl').innerHTML = FREE ? '<span class="badge g">🎁 مجاني</span>' : PRO ? '<span class="badge g">✔ مفعّل</span>' : '<a href="#/buy"><span class="badge a">نسخة تجريبية</span></a>';
}
const daysLeft = () => Math.ceil((new Date(EXP + 'T23:59:59') - Date.now()) / 864e5);

/* ---------- المواد (من كشوف الدرجات الرسمية 1AF–5AF) ---------- */
const L = (...a) => a.map(([n, max]) => ({ n, max }));
const PRESETS = {
  '1AF': ['السنة الأولى', L(['التربية الإسلامية', 40], ['القراءة', 30], ['الأناشيد والمحفوظات', 10], ['التعبير', 20], ['الكتابة', 20], ['التربية المدنية', 15], ['الرياضيات', 40], ['التربية الفنية', 15], ['الرياضة', 10])],
  '2AF': ['السنة الثانية', L(['التربية الإسلامية', 30], ['اللغة العربية', 50], ['الحساب', 40], ['التربية المدنية', 15], ['التربية الفنية', 15], ['Langage', 20], ['Lecture', 10], ['Ecriture', 10], ['الرياضة', 10])],
  '3AF': ['السنة الثالثة', L(['التربية الإسلامية', 30], ['اللغة العربية', 50], ['الرياضيات', 40], ['التربية المدنية', 10], ['التربية الفنية', 10], ['التاريخ والجغرافيا', 10], ['Français', 30], ['العلوم', 10], ['الرياضة', 10])],
  '4AF': ['السنة الرابعة', L(['التربية الإسلامية', 30], ['اللغة العربية', 50], ['الرياضيات', 40], ['التربية المدنية', 10], ['التربية الفنية', 10], ['التاريخ والجغرافيا', 10], ['Français', 30], ['العلوم', 10], ['الرياضة', 10])],
  '5AF': ['السنة الخامسة', L(['التربية الإسلامية', 30], ['اللغة العربية', 50], ['الرياضيات', 40], ['التربية الفنية', 10], ['التربية المدنية', 10], ['التاريخ والجغرافيا', 10], ['Français', 30], ['الرياضة', 10], ['العلوم الطبيعية', 10])],
  '6AF': ['السنة السادسة', L(['التربية الإسلامية', 30], ['اللغة العربية', 50], ['الرياضيات', 40], ['التربية الفنية', 10], ['التربية المدنية', 10], ['التاريخ والجغرافيا', 10], ['Français', 30], ['الرياضة', 10], ['العلوم الطبيعية', 10])],
  'X': ['قسم آخر (مواد مخصصة)', L(['المادة 1', 20], ['المادة 2', 20])]
};
const mkSubjects = lv => (PRESETS[lv] || PRESETS.X)[1].map(s => ({ id: uid(), n: s.n, max: s.max }));
const remark = a => a >= 16 ? 'ممتاز' : a >= 14 ? 'جيد جداً' : a >= 12 ? 'جيد' : a >= 10 ? 'مقبول' : 'يحتاج إلى مجهود أكبر';
const remCls = a => a >= 14 ? 'g' : a >= 10 ? 'a' : 'r';

/* ---------- الحساب والترتيب ---------- */
function calc(cls, ex) {
  const sm = ex.subjects.reduce((a, s) => a + s.max, 0);
  const rows = cls.students.map(st => {
    const g = ex.grades[st.id] || {}; let tot = 0, n = 0;
    ex.subjects.forEach(s => { if (g[s.id] !== undefined && g[s.id] !== null) { tot += g[s.id] === ABS ? 0 : g[s.id]; n++; } });
    const complete = n === ex.subjects.length && n > 0;
    return { st, g, tot: r2(tot), n, complete, avg: complete && sm ? r2(tot / sm * 20) : null, rank: null };
  });
  const done = rows.filter(r => r.complete);
  done.forEach(r => { r.rank = 1 + done.filter(o => o.tot > r.tot).length; });
  const ranked = done.slice().sort((a, b) => a.rank - b.rank || a.st.name.localeCompare(b.st.name, 'ar'));
  const avgs = done.map(r => r.avg);
  return { sm, rows, ranked, done: done.length, incomplete: rows.filter(r => !r.complete),
    classAvg: avgs.length ? r2(avgs.reduce((a, b) => a + b, 0) / avgs.length) : 0,
    max: avgs.length ? Math.max(...avgs) : 0, min: avgs.length ? Math.min(...avgs) : 0,
    pass: avgs.filter(a => a >= 10).length };
}
const getC = id => DB.classes.find(c => c.id === id);
const getE = (c, id) => c && c.exams.find(e => e.id === id);
const lvName = c => (PRESETS[c.level] ? PRESETS[c.level][0] : '') + (c.level !== 'X' ? ' (' + c.level + ')' : '');
const parseNum = v => { v = String(v).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[،,٫]/g, '.'); if (v === '') return null; if (!/^\d+(\.\d+)?$/.test(v)) return NaN; return +v; };
const medalCls = r => r === 1 ? 'm1' : r === 2 ? 'm2' : r === 3 ? 'm3' : 'mn';
const medalHtml = r => `<span class="medal ${medalCls(r)}">${r}</span>`;
function copyText(t) { return navigator.clipboard.writeText(t).then(() => toast('تم النسخ ✔'), () => toast('اضغط مطولاً على النص لنسخه')); }
function limitCheck(kind, cls) {
  if (PRO) return true;
  const T = C.TRIAL;
  if (kind === 'class' && DB.classes.length >= T.classes) { toast(`النسخة التجريبية: ${T.classes} فصل فقط`); go('#/buy'); return false; }
  if (kind === 'student' && cls.students.length >= T.students) { toast(`النسخة التجريبية: ${T.students} تلاميذ فقط. فعّل التطبيق للمزيد`); go('#/buy'); return false; }
  return true;
}

/* ---------- الرسم: كشف التلميذ ولوحة الشرف ---------- */
const FONT = "'Tajawal','Noto Naskh Arabic','Segoe UI',Tahoma,sans-serif";
function mkCanvas(w, h) { const S = 2, c = document.createElement('canvas'); c.width = w * S; c.height = h * S; const x = c.getContext('2d'); x.scale(S, S); x.direction = 'rtl'; x.textBaseline = 'middle'; return [c, x]; }
function txt(x, s, px, py, o = {}) { x.font = `${o.w || 500} ${o.s || 20}px ${FONT}`; x.fillStyle = o.c || '#1d2340'; x.textAlign = o.a || 'right'; x.fillText(String(s), px, py, o.m); }
function rr(x, px, py, w, h, r, fill, stroke) { x.beginPath(); x.roundRect ? x.roundRect(px, py, w, h, r) : x.rect(px, py, w, h); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1.5; x.stroke(); } }
function medalDraw(x, cx, cy, r, rank) {
  const pal = { 1: ['#fbe08a', '#d49a12', '#9a6b00'], 2: ['#f1f3f5', '#aab2bb', '#6d7680'], 3: ['#f0bf93', '#c98550', '#7d4a22'] }[rank] || ['#e8ebfb', '#aeb6e8', '#2d3a8c'];
  if (rank <= 3) { x.fillStyle = rank === 1 ? '#c0392b' : rank === 2 ? '#2d6fb0' : '#2a8a5b'; x.beginPath(); x.moveTo(cx - r * .7, cy + r * .4); x.lineTo(cx - r * .2, cy + r * 1.7); x.lineTo(cx - r * .05, cy + r * 1.3); x.lineTo(cx + r * .3, cy + r * 1.7); x.lineTo(cx + r * .7, cy + r * .4); x.closePath(); x.fill(); }
  const g = x.createRadialGradient(cx - r * .3, cy - r * .3, r * .1, cx, cy, r); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
  x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = g; x.fill(); x.lineWidth = 3; x.strokeStyle = pal[2]; x.stroke();
  x.beginPath(); x.arc(cx, cy, r * .78, 0, 7); x.lineWidth = 1.5; x.stroke();
  txt(x, rank, cx, cy + 1, { s: r * 1.05, w: 800, c: rank <= 3 ? '#4a3200' : '#2d3a8c', a: 'center' });
}
const medalsOn = () => C.MEDALS === 'on' ? true : C.MEDALS === 'off' ? false : DB.showMedals !== false;
function watermark() {}
const IMG = {};
function loadAssets() { return Promise.all(Object.entries(window.ASSETS || {}).map(([k, src]) => new Promise(res => { const i = new Image(); i.onload = () => { IMG[k] = i; res(); }; i.onerror = res; i.src = src; }))); }
function drawCard(cls, ex, row, total) {
  if (DB.cardStyle === 'bi') return drawCardBi(cls, ex, row, total);
  /* طبق الأصل من «كشف الدرجات» الرسمي: المقاسات منقولة من النموذج (البطاقة 400×678 مكبّرة 1.6) */
  const K = 1.6, X = v => (v - 38) * K, Y = v => (v - 38) * K;
  const n = ex.subjects.length, rows = n + 1, rh = 226.2 / 10 * K;
  const W = 400 * K, tTop = Y(291.9), hdrB = Y(315), bodyTop = hdrB, totTop = bodyTop + rows * rh;
  const t1 = 28.7 * K, t2 = 27.6 * K, t3 = 23.1 * K, footTop = totTop + t1 + t2 + t3, footH = 92.8 * K, H = footTop + footH + 3.5 * K * 2;
  const xR = X(433.8), xS = X(278.4), xV = X(210.5), xN = X(154.1), xL = X(38.5);
  const [c, x] = mkCanvas(W, H), INK = '#000';
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  const ln = (x1, y1, x2, y2, w = 1.2) => { x.strokeStyle = INK; x.lineWidth = w; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
  const box = (x1, y1, w, h, lw = 1.2, fill) => { if (fill) { x.fillStyle = fill; x.fillRect(x1, y1, w, h); } x.strokeStyle = INK; x.lineWidth = lw; x.strokeRect(x1, y1, w, h); };
  // الإطار المزدوج
  box(1.5, 1.5, W - 3, H - 3, 3.2); box(4.5 * K, 4.5 * K, W - 9 * K, H - 9 * K, 1.2);
  // الترويسة
  const hd = [['الجمهورية الاسلامية الموريتانية', 400, 68], ['وزارة التربية وإصلاح النظام التعليمي', 431, 105], ['الإدارة الجهوية بولاية ' + (DB.wilaya || ''), 431, 128], ['مفتشية مقاطعة ' + (DB.insp || '') + ' للتربية', 431, 151], ['مدرسة : ' + (DB.school || ''), 431, 169]];
  hd.forEach(([t, xr, yy], i) => txt(x, t, X(xr), Y(yy), { s: 15.5, w: 700, c: INK, m: 250 }));
  if (IMG.emblem) x.drawImage(IMG.emblem, X(152), Y(58), 58 * K, 51 * K);
  if (IMG.scroll) x.drawImage(IMG.scroll, X(52), Y(52), 96 * K, 132 * K);
  txt(x, 'القسم ' + (cls.section || ''), X(103.5), Y(84), { s: 17, w: 400, a: 'center', c: INK, m: 100 });
  txt(x, cls.level !== 'X' ? cls.level : '', X(103.5), Y(124), { s: 26, w: 400, a: 'center', c: INK });
  // الرقم المدرسي
  if (DB.showNns !== false) {
    box(xS, Y(182.1), xR - xS, Y(241.1) - Y(182.1), 2.6);
    txt(x, 'الرقم المدرسي NNS', xR - 6, Y(193), { s: 13.5, w: 700, c: INK });
    txt(x, row.st.nns || '', (xS + xR) / 2, Y(218), { s: 24, w: 700, a: 'center', c: INK, m: xR - xS - 14 });
  }
  if (IMG.title) x.drawImage(IMG.title, X(140), Y(196), 137 * K, 40 * K); else txt(x, 'كشف الدرجات', X(208), Y(216), { s: 38, w: 800, a: 'center', c: INK });
  // الامتحان والعام والاسم
  txt(x, 'امتحان : ' + ex.name, X(431), Y(257), { s: 23, w: 800, c: INK, m: 300 });
  txt(x, 'العام الدراسي : ' + (cls.year || ''), X(196), Y(258), { s: 15, w: 700, c: INK, m: 200 });
  txt(x, 'الاسم : ' + row.st.name, X(431), Y(279), { s: 21, w: 800, c: INK, m: 360 });
  ln(X(142), Y(285.7), xR, Y(285.7), 1.2);
  if (medalsOn() && row.rank && row.rank <= 3) medalDraw(x, X(75), Y(270), 15, row.rank);
  // رأس الجدول
  ln(xL, tTop, xR, tTop, 3.4); ln(xL, hdrB, xR, hdrB, 1.2);
  ln(xN, tTop, xN, hdrB, 1.2); ln(xS, tTop, xS, hdrB, 1.2);
  txt(x, 'المواد', (xS + xR) / 2, (tTop + hdrB) / 2 + 3, { s: 17, w: 800, a: 'center', c: INK });
  txt(x, 'الدرجات', (xN + xS) / 2, (tTop + hdrB) / 2 + 3, { s: 17, w: 800, a: 'center', c: INK });
  txt(x, 'الملاحظات', (xL + xN) / 2, (tTop + hdrB) / 2 + 3, { s: 17, w: 800, a: 'center', c: INK });
  // الصفوف: المادة | درجة التلميذ | السقف | الملاحظات
  for (let i = 0; i < rows; i++) {
    const y = bodyTop + i * rh, s = ex.subjects[i], v = s ? row.g[s.id] : null;
    ln(xL, y + rh, xR, y + rh, 1.2);
    if (!s) continue;
    txt(x, s.n, xR - 4, y + rh / 2 + 2, { s: 16.5, w: 700, c: INK, m: xR - xS - 8 });
    txt(x, v == null ? '' : v === ABS ? 'غائب' : num(v), (xS + xV) / 2, y + rh / 2 + 2, { s: v === ABS ? 15 : 20, w: 800, a: 'center', c: INK, m: xS - xV - 6 });
    txt(x, num(s.max), (xV + xN) / 2, y + rh / 2 + 2, { s: 20, w: 800, a: 'center', c: INK });
  }
  ln(xN, hdrB, xN, totTop, 1.2); ln(xV, hdrB, xV, totTop, 3.2); ln(xS, hdrB, xS, totTop, 1.2);
  // المجموع | المعدل | الرتبة
  const rowsT = [['المجموع', row.n ? num(row.tot) : '', num(total.sm), t1], ['المعدل', row.avg == null ? '' : num(row.avg), '20', t2], ['الرتبة', row.rank ? String(row.rank) : '', row.rank ? 'من ' + total.done : '', t3]];
  let yy = totTop;
  rowsT.forEach(([lab, val, mx, h], i) => {
    if (i === 1) box(xV, yy, xS - xV, h, 3.4, '#d9d9d9');
    txt(x, lab, xR - 6, yy + h / 2 + 2, { s: 17, w: 800, c: INK });
    txt(x, val, (xS + xV) / 2, yy + h / 2 + 2, { s: 22, w: 800, a: 'center', c: INK });
    txt(x, mx, (xV + xN) / 2, yy + h / 2 + 2, { s: i === 2 ? 14 : 22, w: i === 2 ? 700 : 800, a: 'center', c: INK, m: xV - xN - 6 });
    yy += h; if (i < 2) ln(xN, yy, xR, yy, 1.2);
  });
  ln(xN, totTop, xN, footTop, 1.2); ln(xV, totTop, xV, footTop, 1.2); ln(xS, totTop, xS, footTop, 1.2);
  ln(xL, totTop, xR, totTop, 3.4); ln(xL, footTop, xR, footTop, 3.4);
  // خانة الملاحظات في الأسفل: النسبة المئوية والتقدير (اختياريان من الإعدادات)
  if (row.avg != null) {
    const lines = []; if (DB.showPct) lines.push('النسبة: ' + num(row.avg * 5) + '%'); if (DB.showRemark) lines.push(remark(row.avg));
    lines.forEach((t, i) => txt(x, t, (xL + xN) / 2, totTop + (t1 + t2 + t3) / (lines.length + 1) * (i + 1), { s: 18, w: 800, a: 'center', c: INK, m: xN - xL - 10 }));
  }
  // التواقيع
  ln(xL, footTop + footH, xR, footTop + footH, 3.4);
  txt(x, 'توقيع المعلم(ة)', xR - 8, footTop + 36 * K, { s: 19, w: 800, c: INK });
  txt(x, DB.teacher || '', xR - 8, footTop + 62 * K, { s: 14, c: '#444', m: 220 });
  txt(x, 'المدير', X(110), footTop + 36 * K, { s: 19, w: 800, a: 'center', c: INK });
  ln(xL, tTop, xL, footTop + footH, 3.2); ln(xR, tTop, xR, footTop + footH, 3.2);
  return c;
}
/* ---------- الشكلية الثنائية اللغة (عربي/فرنسي) — نتيجتان في الصفحة ---------- */
const FR_SUB = { 'التربية الإسلامية': 'Education Islamique', 'التربية الاسلامية': 'Education Islamique', 'اللغة العربية': 'Langue arabe', 'الرياضيات': 'Mathématiques', 'التربية المدنية': 'Education Civique', 'التربية الفنية': 'Education Technique', 'التربية التقنية': 'Education Technique', 'Français': 'Français', 'اللغة الفرنسية': 'Français', 'الفرنسية': 'Français', 'التاريخ والجغرافيا': 'Histoire Géographie', 'العلوم': 'Sciences Naturelles', 'العلوم الطبيعية': 'Sciences Naturelles', 'الرياضة': 'Education Sportive', 'الرياضة البدنية': 'Education Sportive', 'التربية البدنية': 'Education Sportive' };
function drawCardBi(cls, ex, row, total) {
  const W = 1000, n = ex.subjects.length, rh = 32, T0 = 218, hh = 34, bodyTop = T0 + hh, totTop = bodyTop + n * rh, obsTop = totTop + 3 * rh, obsH = 44, sigTop = obsTop + obsH, sigH = 72, H = sigTop + sigH + 14;
  const [c, x] = mkCanvas(W, H), INK = '#000';
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  const L = 14, R = 986, M = 500, cA = 756, cF = 244, tA = 630, tF = 370; // أعمدة: R..cA مواد عربية | cA..M درجات | M..cF درجات فرنسية | cF..L مواد فرنسية
  const ln = (x1, y1, x2, y2, w = 1.2) => { x.strokeStyle = INK; x.lineWidth = w; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
  const fr = (s, px, py, o = {}) => { x.direction = 'ltr'; txt(x, s, px, py, { c: INK, ...o }); x.direction = 'rtl'; };
  box0(x, 2, 2, W - 4, H - 4, 3.2); box0(x, 7, 7, W - 14, H - 14, 1);
  // الترويسة
  ['الجمهورية الاسلامية الموريتانية', 'شرف - إخاء - عدل', 'وزارة التربية وإصلاح النظام التعليمي', 'الإدارة الجهوية للتربية في: ' + (DB.wilaya || ''), 'مفتشية مقاطعة: ' + (DB.insp || ''), 'مدرسة: ' + (DB.school || '')]
    .forEach((t, i) => txt(x, t, R - 2, 30 + i * 23, { s: 16, w: 700, c: INK, m: 300 }));
  ['République Islamique de Mauritanie', 'Honneur Fraternité Justice', "Ministère de l'éducation et de RSE", 'DREN de: ' + (DB.wilaya || ''), 'IDEN de: ' + (DB.insp || ''), 'Ecole: ' + (DB.school || '')]
    .forEach((t, i) => fr(t, L + 4, 30 + i * 23, { s: 16, w: 700, a: 'left', m: 300 }));
  if (IMG.emblem) x.drawImage(IMG.emblem, M - 48, 16, 96, 85);
  const nm = ex.name || '', tri = /(الثالث|3)/.test(nm) ? 3 : /(الثاني|2)/.test(nm) ? 2 : /(الأول|الاول|1)/.test(nm) ? 1 : 0;
  const frTri = tri === 1 ? '1er trimestre' : tri === 2 ? '2è trimestre' : tri === 3 ? '3è trimestre' : nm;
  fr(frTri, M - 108, 118, { s: 17, w: 800, a: 'center', m: 150 }); txt(x, nm, M + 108, 118, { s: 18, w: 800, a: 'center', c: INK, m: 150 }); txt(x, cls.year ? 'العام الدراسي \u2066' + cls.year + '\u2069' : '', M, 142, { s: 15, w: 700, a: 'center', c: INK, m: 220 });
  fr('Relevés de la classe ' + (cls.level !== 'X' ? cls.level : ''), M - 108, 166, { s: 15, w: 700, a: 'center', m: 190 });
  txt(x, 'كشوف القسم ' + (PRESETS[cls.level] && cls.level !== 'X' ? PRESETS[cls.level][0].replace('السنة ', '') : '') + (cls.section ? ' - ' + cls.section : ''), M + 108, 166, { s: 15, w: 700, a: 'center', c: INK, m: 190 });
  // الرقم والاسم
  box0(x, L, 180, 232, 34, 1.8); box0(x, L + 240, 180, R - L - 240, 34, 1.8);
  fr('RIM:', L + 8, 197, { s: 15, w: 700, a: 'left' }); txt(x, 'الرقم', L + 226, 197, { s: 15, w: 700, c: INK });
  if (DB.showNns !== false) txt(x, row.st.nns || '', L + 118, 198, { s: 19, w: 800, a: 'center', c: INK, m: 120 });
  fr('Nom :', L + 250, 197, { s: 17, w: 700, a: 'left' }); txt(x, 'الاسم :', R - 8, 197, { s: 17, w: 700, c: INK });
  txt(x, row.st.name, (L + 300 + R - 90) / 2, 198, { s: 21, w: 800, a: 'center', c: INK, m: 520 });
  if (medalsOn() && row.rank && row.rank <= 3) medalDraw(x, L + 340, 194, 10, row.rank);
  // رأس الجدول
  ln(L, T0, R, T0, 3); ln(L, T0 + hh, R, T0 + hh, 1.4);
  txt(x, 'المواد', (R + cA) / 2, T0 + hh / 2 + 2, { s: 17, w: 800, a: 'center', c: INK }); txt(x, 'الدرجات', (cA + M) / 2, T0 + hh / 2 + 2, { s: 17, w: 800, a: 'center', c: INK });
  fr('Les Notes', (M + cF) / 2, T0 + hh / 2 + 2, { s: 17, w: 800, a: 'center' }); fr('Les Matières', (cF + L) / 2, T0 + hh / 2 + 2, { s: 17, w: 800, a: 'center' });
  // الصفوف
  const cell = (s, v, y) => {
    const my = y + rh / 2 + 2, sv = v == null ? '' : v === ABS ? 'غائب' : num(v), sz = v === ABS ? 14 : 19;
    txt(x, s.n, R - 6, my, { s: 16, w: 700, c: INK, m: R - cA - 10 });
    fr(FR_SUB[s.n] || s.n, (cF + L) / 2, my, { s: 16, w: 700, a: 'center', m: cF - L - 10 });
    txt(x, num(s.max), 532, my, { s: 18, w: 700, a: 'center', c: INK }); txt(x, '\\', 580, my, { s: 18, w: 400, a: 'center', c: INK }); txt(x, sv, 668, my, { s: sz, w: 800, a: 'center', c: INK, m: 120 });
    txt(x, sv, 332, my, { s: sz, w: 800, a: 'center', c: INK, m: 120 }); txt(x, '/', 428, my, { s: 18, w: 400, a: 'center', c: INK }); txt(x, num(s.max), 466, my, { s: 18, w: 700, a: 'center', c: INK });
  };
  ex.subjects.forEach((s, i) => { const y = bodyTop + i * rh; cell(s, row.g[s.id], y); ln(L, y + rh, R, y + rh, 1.2); });
  // المجموع والمعدل والرتبة (+ معدلات الفصول)
  const done = row.avg != null, avgS = done ? num(row.avg) : '';
  const T = [['المجموع', 'Total:', row.n ? num(row.tot) : '', num(total.sm)], ['المعدل العام', 'Moyen Général', avgS, '20'], ['الرتبة', 'Rang', row.rank ? String(row.rank) : '', row.rank ? 'من ' + total.done : '']];
  T.forEach(([ar, f, v, mx], i) => {
    const y = totTop + i * rh, my = y + rh / 2 + 2;
    txt(x, ar, R - 6, my, { s: 16, w: 800, c: INK }); fr(f, M + 8, my, { s: 15, w: 700, a: 'left' });
    if (i === 1) { x.fillStyle = '#d9d9d9'; x.fillRect(tA + 1, y + 1, cA - tA - 2, rh - 2); }
    txt(x, v, 722, my, { s: 19, w: 800, a: 'center', c: INK, m: 70 }); txt(x, '\\', 676, my, { s: 18, w: 400, a: 'center', c: INK }); txt(x, mx, 650, my, { s: i === 2 ? 12 : 18, w: 700, a: 'center', c: INK, m: 40 });
    const k = i + 1, lab = 'M.' + (k === 1 ? '1er' : k + 'è') + ' trimestre', val = (tri === k && done) ? avgS : '';
    fr(lab, L + 8, my, { s: 15, w: 700, a: 'left' }); txt(x, 'معدل الفصل ' + k, M - 6, my, { s: 15, w: 700, c: INK });
    txt(x, val, tF - 88, my, { s: 19, w: 800, a: 'center', c: INK, m: 60 }); txt(x, k === tri ? '/' : '', tF - 44, my, { s: 18, w: 400, a: 'center', c: INK }); txt(x, k === tri ? '20' : '', tF - 22, my, { s: 16, w: 700, a: 'center', c: INK }); 
    ln(L, y + rh, R, y + rh, 1.2);
  });
  ln(L, totTop, R, totTop, 3); 
  // الملاحظات
  const ob = []; if (done) { if (DB.showPct) ob.push('النسبة: ' + num(row.avg * 5) + '%'); if (DB.showRemark) ob.push(remark(row.avg)); }
  fr('Observations', L + 10, obsTop + obsH / 2 + 1, { s: 17, w: 800, a: 'left' }); txt(x, 'الملاحظات', R - 8, obsTop + obsH / 2 + 1, { s: 17, w: 800, c: INK });
  if (ob.length) txt(x, ob.join('  ·  '), M, obsTop + obsH / 2 + 1, { s: 18, w: 800, a: 'center', c: INK, m: 480 });
  ln(L, obsTop, R, obsTop, 3); ln(L, sigTop, R, sigTop, 1.4);
  fr('Le directeur', L + 14, sigTop + 24, { s: 17, w: 800, a: 'left' }); txt(x, 'المدير', L + 220, sigTop + 24, { s: 17, w: 800, c: INK });
  fr("L'enseignant", M + 14, sigTop + 24, { s: 17, w: 800, a: 'left' }); txt(x, 'المعلم(ة)', R - 8, sigTop + 24, { s: 17, w: 800, c: INK });
  if (DB.teacher) txt(x, DB.teacher, R - 8, sigTop + 52, { s: 14, c: '#444', m: 220 });
  // الخطوط العمودية
  const yb = obsTop;
  [cA, M, cF].forEach(px => ln(px, T0, px, yb, px === M ? 3 : 1.2));
  ln(L, T0, L, sigTop + sigH, 3); ln(R, T0, R, sigTop + sigH, 3); ln(L, sigTop + sigH, R, sigTop + sigH, 3);
  [tA, tF, tF - 126].forEach(px => ln(px, totTop, px, obsTop, 1.2));
  ln(M, sigTop, M, sigTop + sigH, 1.2);
  return c;
}
function box0(x, x1, y1, w, h, lw) { x.strokeStyle = '#000'; x.lineWidth = lw; x.strokeRect(x1, y1, w, h); }
function drawHonor(cls, ex, total) {
  const W = 900, N = Math.min(DB.topN || 3, total.ranked.length), H = 330 + Math.max(N, 1) * 96 + 70;
  const [c, x] = mkCanvas(W, H);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1f2a69'); g.addColorStop(1, '#3d4bb3'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#e0a526'; x.lineWidth = 4; x.strokeRect(22, 22, W - 44, H - 44);
  txt(x, '🏆', W / 2, 90, { s: 56, a: 'center' });
  txt(x, 'لوحة الشرف', W / 2, 158, { s: 56, w: 800, c: '#ffd76a', a: 'center' });
  txt(x, `${ex.name} — ${cls.name}`, W / 2, 210, { s: 25, w: 700, c: '#fff', a: 'center', m: 780 });
  txt(x, [DB.school, cls.year ? 'العام ' + cls.year : ''].filter(Boolean).join(' · '), W / 2, 248, { s: 20, c: '#c9cffa', a: 'center', m: 780 });
  total.ranked.slice(0, N).forEach((r, i) => {
    const y = 290 + i * 96; rr(x, 60, y, W - 120, 82, 18, 'rgba(255,255,255,.12)', 'rgba(255,215,106,.55)');
    medalDraw(x, W - 120, y + 41, 28, r.rank);
    txt(x, r.st.name, W - 170, y + 41, { s: 30, w: 800, c: '#fff', m: 470 });
    txt(x, num(r.avg) + ' / 20', 130, y + 41, { s: 30, w: 800, c: '#ffd76a', a: 'center' });
  });
  txt(x, 'مبارك للأوائل، ووفّق الله الجميع 🌟', W / 2, H - 52, { s: 22, c: '#c9cffa', a: 'center' });
  watermark(x, W, H);
  return c;
}
function shareCanvas(c, name, text) {
  c.toBlob(async b => {
    const f = new File([b], name + '.png', { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: text || '' }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name + '.png'; document.body.appendChild(a); a.click(); a.remove(); toast('تم حفظ الصورة ✔');
  });
}

/* ---------- الصفحات ---------- */
let installEv = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; const b = $('#inst'); if (b) b.style.display = ''; });
function crumbs(...a) { return `<div class="muted small" style="margin-bottom:6px">${a.map(([t, h]) => h ? `<a href="${h}">${esc(t)}</a>` : esc(t)).join(' › ')}</div>`; }

function pageHome() {
  const bk = DB.lastBackup ? Math.floor((Date.now() - DB.lastBackup) / 864e5) : null;
  app.innerHTML = `
    ${PRO ? '' : `<div class="hero"><h1>🏅 نتائجي</h1><p>أدخل نقاط تلاميذك، والتطبيق يحسب المعدل والرتبة ويصنع لكل تلميذ كشفاً خاصاً به مع ميداليات للأوائل.</p>
      <a class="btn b-gold" href="#/buy" style="margin-top:14px">🛒 تفعيل التطبيق</a></div>`}
    <h1>فصولي</h1>
    ${DB.classes.length ? DB.classes.map(c => `<a class="row" href="#/c/${c.id}"><span style="font-size:24px">🏫</span><span class="grow"><b>${esc(c.name)}</b><br><small class="muted">${esc(lvName(c))} · ${c.students.length} تلميذاً · ${c.exams.length} امتحاناً</small></span><span>‹</span></a>`).join('')
      : '<div class="notice n-info">ابدأ بإنشاء فصلك الأول، ثم أضف أسماء التلاميذ.</div>'}
    <a class="btn block" href="#/new" style="margin-top:6px">＋ فصل جديد</a>
    ${FREE ? `<div class="notice n-ok" style="margin-top:14px">🎁 التطبيق مجاني حالياً بكل مزاياه حتى ${EXP}.</div>` : PRO ? `<div class="notice n-ok" style="margin-top:14px">✔ التطبيق مفعّل حتى ${EXP}${daysLeft() <= 30 ? ' (بقي ' + daysLeft() + ' يوماً)' : ''}</div>` : `<div class="notice n-warn" style="margin-top:14px">النسخة التجريبية: ${C.TRIAL.classes} فصل و${C.TRIAL.students} تلاميذ فقط. فعّل التطبيق لإزالة الحدود.</div>`}
    <button class="b-line block" id="gd" style="margin-top:14px">❓ دليل الاستخدام (شرح خطوة بخطوة)</button>
    <h2>النسخ الاحتياطي</h2>
    <div class="card"><div class="small muted">بياناتك محفوظة على هذا الهاتف فقط (لا تُرفع إلى أي مكان). احفظ نسخة احتياطية بين حين وآخر، خاصة قبل تغيير الهاتف أو مسح بيانات المتصفح.</div>
      <div style="margin-top:6px">${bk === null ? '<span class="badge r">لم تحفظ نسخة بعد</span>' : bk > 14 ? `<span class="badge a">آخر نسخة منذ ${bk} يوماً</span>` : `<span class="badge g">آخر نسخة منذ ${bk} يوماً</span>`}</div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="b-light" id="bkx" style="flex:1">💾 حفظ نسخة</button><button class="b-line" id="bki" style="flex:1">📂 استرجاع نسخة</button></div>
      <input type="file" id="bkf" accept=".json,application/json" style="display:none"></div>
    <h2>بياناتي</h2>
    <div class="card"><label style="margin-top:0">اسم المعلم(ة)</label><input id="st" value="${esc(DB.teacher)}" placeholder="يظهر في الكشف">
      <label>اسم المدرسة</label><input id="ss" value="${esc(DB.school)}" placeholder="يظهر في الكشف">
      <label>الولاية</label><input id="sw" value="${esc(DB.wilaya || '')}" placeholder="مثال: ترارزة">
      <label>المفتشية (المقاطعة)</label><input id="si" value="${esc(DB.insp || '')}" placeholder="مثال: كرمسين">
      <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="sp" style="width:auto" ${DB.showPct ? 'checked' : ''}> إظهار النسبة المئوية في الكشف</label>
      <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="sr" style="width:auto" ${DB.showRemark ? 'checked' : ''}> إظهار التقدير (ممتاز، جيد…) في الكشف</label>
      ${C.MEDALS === 'on' || C.MEDALS === 'off' ? `<div class="small muted" style="margin-top:10px">🏅 الميداليات في الكشف: ${C.MEDALS === 'on' ? 'مفعّلة' : 'متوقفة'} (بإعداد من المالك)</div>` : `<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="sm" style="width:auto" ${DB.showMedals !== false ? 'checked' : ''}> إظهار الميدالية للأوائل في الكشف</label>`}
      <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="sq" style="width:auto" ${DB.showNns !== false ? 'checked' : ''}> إظهار مربع الرقم المدرسي في الكشف</label>
      <label>شكل الكشف</label><select id="scs"><option value="ar" ${DB.cardStyle !== 'bi' ? 'selected' : ''}>الكشف العربي (٤ في الصفحة)</option><option value="bi" ${DB.cardStyle === 'bi' ? 'selected' : ''}>عربي / Français (٢ في الصفحة)</option></select>
      <label>عدد الأوائل في لوحة الشرف</label><select id="sn">${[3, 5, 10].map(n => `<option ${DB.topN === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <button class="b-light block" id="inst" style="display:${installEv ? '' : 'none'};margin-top:8px">📲 تثبيت التطبيق على الهاتف</button>
    <p class="muted small" style="text-align:center;margin-top:18px">رقم جهازك: <span class="copy">${deviceId()}</span> · <a href="#/admin">المالك</a></p>`;
  ['st', 'ss'].forEach(id => $('#' + id).oninput = e => { DB[id === 'st' ? 'teacher' : 'school'] = e.target.value.trim(); save(); });
  $('#sw').oninput = e => { DB.wilaya = e.target.value.trim(); save(); };
  $('#si').oninput = e => { DB.insp = e.target.value.trim(); save(); };
  $('#sp').onchange = e => { DB.showPct = e.target.checked; save(); };
  $('#sr').onchange = e => { DB.showRemark = e.target.checked; save(); };
  if ($('#sm')) $('#sm').onchange = e => { DB.showMedals = e.target.checked; save(); };
  $('#sq').onchange = e => { DB.showNns = e.target.checked; save(); };
  $('#gd').onclick = () => showTour();
  $('#scs').onchange = e => { DB.cardStyle = e.target.value; save(); toast('تم اختيار شكل الكشف ✔'); };
  $('#sn').onchange = e => { DB.topN = +e.target.value; save(); };
  $('#inst').onclick = async () => { if (installEv) { installEv.prompt(); installEv = null; } };
  $('#bkx').onclick = exportBackup; $('#bki').onclick = () => $('#bkf').click();
  $('#bkf').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (!d || d.v !== 1 || !Array.isArray(d.classes)) throw 0;
      if (!confirm(`استرجاع النسخة؟ (${d.classes.length} فصل) سيستبدل ذلك البيانات الحالية.`)) return;
      const lic = DB.license; DB = d; DB.license = DB.license || lic; save(); await refreshLicense(); toast('تم الاسترجاع ✔'); route();
    } catch (er) { toast('الملف غير صالح'); }
  };
}
function exportBackup() {
  const blob = new Blob([JSON.stringify(DB)], { type: 'application/json' });
  const name = 'natayiji-backup-' + new Date().toISOString().slice(0, 10) + '.json', f = new File([blob], name, { type: 'application/json' });
  DB.lastBackup = Date.now(); save();
  (async () => {
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); route(); return; } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('تم حفظ النسخة ✔'); route();
  })();
}

function pageNew() {
  if (!limitCheck('class')) return;
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], ['فصل جديد'])}<h1>فصل جديد</h1>
    <label>اسم الفصل</label><input id="n" placeholder="مثال: السنة الثالثة — الفوج أ">
    <label>المستوى (يحدد المواد وسقف كل مادة)</label>
    <select id="lv">${Object.entries(PRESETS).map(([k, v]) => `<option value="${k}">${esc(v[0])}${k !== 'X' ? ' (' + k + ')' : ''}</option>`).join('')}</select>
    <label>رقم القسم (اختياري)</label><input id="sec" placeholder="مثال: 1" inputmode="numeric">
    <label>العام الدراسي</label><input id="y" value="2026-2027">
    <div class="notice n-info small">المواد وسقوفها منقولة من كشوف الدرجات الرسمية (المجموع 200 والمعدل من 20)، وتستطيع تعديلها لكل امتحان.</div>
    <button class="block" id="ok" style="margin-top:10px">إنشاء الفصل</button>`;
  $('#ok').onclick = () => {
    const n = $('#n').value.trim(); if (!n) return toast('اكتب اسم الفصل');
    const c = { id: uid(), name: n, level: $('#lv').value, section: $('#sec').value.trim(), year: $('#y').value.trim(), students: [], exams: [] };
    DB.classes.push(c); save(); go('#/c/' + c.id);
  };
}

function pageClass(cid, tab) {
  const c = getC(cid); if (!c) return go('#/');
  tab = tab || 'students';
  const tabs = `<div class="tabs"><a class="${tab === 'students' ? 'on' : ''}" href="#/c/${cid}">👥 التلاميذ (${c.students.length})</a><a class="${tab === 'exams' ? 'on' : ''}" href="#/c/${cid}/exams">📝 الامتحانات (${c.exams.length})</a></div>`;
  if (tab === 'exams') {
    app.innerHTML = `${crumbs(['الرئيسية', '#/'], [c.name])}<h1>${esc(c.name)}</h1>${tabs}
      ${c.exams.length ? c.exams.map(e => { const t = calc(c, e); return `<a class="row" href="#/e/${cid}/${e.id}"><span style="font-size:22px">📝</span><span class="grow"><b>${esc(e.name)}</b><br><small class="muted">اكتملت نقاط ${t.done} من ${c.students.length}</small></span><span class="badge ${t.done === c.students.length && t.done ? 'g' : 'a'}">${t.done}/${c.students.length}</span></a>`; }).join('')
        : '<div class="notice n-info">لا يوجد امتحان بعد. أنشئ امتحاناً (مثلاً: الفصل الأول) ثم أدخل نقاط التلاميذ.</div>'}
      <button class="block" id="ne" style="margin-top:6px">＋ امتحان جديد</button>`;
    $('#ne').onclick = () => {
      if (!c.students.length) return toast('أضف التلاميذ أولاً');
      const name = prompt('اسم الامتحان', c.exams.length ? '' : 'الفصل الأول'); if (!name || !name.trim()) return;
      const last = c.exams[c.exams.length - 1];
      const subjects = last ? last.subjects.map(s => ({ id: uid(), n: s.n, max: s.max })) : mkSubjects(c.level);
      const e = { id: uid(), name: name.trim(), subjects, grades: {} }; c.exams.push(e); save(); go('#/e/' + cid + '/' + e.id);
    };
    return;
  }
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], [c.name])}<h1>${esc(c.name)}</h1>${tabs}
    <div class="muted small" style="margin-bottom:8px">${esc(lvName(c))}${c.year ? ' · ' + esc(c.year) : ''}</div>
    ${c.students.length ? c.students.map((s, i) => `<div class="row"><span class="muted" style="min-width:26px">${i + 1}</span><span class="grow"><b>${esc(s.name)}</b>${s.nns ? `<br><small class="muted">NNS: ${esc(s.nns)}</small>` : ''}</span><button class="b-light sm" data-rn="${s.id}">✏️</button><button class="b-red sm" data-dl="${s.id}">🗑️</button></div>`).join('')
      : '<div class="notice n-info">أضف أسماء التلاميذ: اسماً اسماً، أو الصق قائمة كاملة (اسم في كل سطر).</div>'}
    <div class="card" style="margin-top:10px"><b>إضافة تلميذ</b>
      <label>اسم التلميذ</label><input id="an" maxlength="80" placeholder="مثال: محمد ولد أحمد">
      <label>الرقم المدرسي NNS <span class="muted small">(اختياري)</span></label><input id="ak" inputmode="numeric" maxlength="20" placeholder="يظهر في مربع الكشف" style="direction:ltr;text-align:right">
      <button class="block" id="a1" style="margin-top:10px">＋ إضافة التلميذ</button></div>
    <div class="card"><b>أو الصق قائمة كاملة</b><div class="small muted" style="margin-top:4px">اسم في كل سطر. إن أردت الرقم المدرسي فاكتبه بعد الاسم وبينهما العلامة |</div>
      <textarea id="nm" placeholder="محمد ولد أحمد&#10;فاطمة بنت سالم | 1234567&#10;…"></textarea>
      <button class="b-light block" id="add" style="margin-top:8px">＋ إضافة القائمة</button></div>
    <button class="b-red block" id="dc" style="margin-top:16px">🗑️ حذف هذا الفصل</button>`;
  $('#a1').onclick = () => {
    const n = $('#an').value.trim(), k = $('#ak').value.trim();
    if (!n) return toast('اكتب اسم التلميذ');
    if (!limitCheck('student', c)) return;
    const st = { id: uid(), name: n }; if (k) st.nns = k; c.students.push(st); save(); toast('أُضيف ✔'); route();
    setTimeout(() => { const f = $('#an'); f && f.focus(); }, 50);
  };
  $('#add').onclick = () => {
    const names = $('#nm').value.split('\n').map(s => s.replace(/^\s*\d+\s*[-.)]\s*/, '').trim()).filter(Boolean).map(l => { const [a, b] = l.split('|'); return { n: a.trim(), k: (b || '').trim() }; }).filter(o => o.n);
    if (!names.length) return toast('اكتب اسماً واحداً على الأقل');
    let added = 0;
    for (const o of names) { if (!limitCheck('student', c)) break; const st = { id: uid(), name: o.n }; if (o.k) st.nns = o.k; c.students.push(st); added++; }
    save(); if (added) { toast(`أُضيف ${added} ✔`); route(); }
  };
  $$('[data-rn]').forEach(b => b.onclick = () => { const s = c.students.find(x => x.id === b.dataset.rn), n = prompt('الاسم', s.name); if (n && n.trim()) { s.name = n.trim(); const k = prompt('الرقم المدرسي NNS (اختياري)', s.nns || ''); if (k !== null) s.nns = k.trim(); save(); route(); } });
  $$('[data-dl]').forEach(b => b.onclick = () => { if (!confirm('حذف التلميذ ونقاطه؟')) return; c.students = c.students.filter(x => x.id !== b.dataset.dl); c.exams.forEach(e => delete e.grades[b.dataset.dl]); save(); route(); });
  $('#dc').onclick = () => { if (!confirm('حذف الفصل بكل تلاميذه وامتحاناته؟ لا رجعة فيه.')) return; DB.classes = DB.classes.filter(x => x.id !== cid); save(); go('#/'); };
}

function pageExam(cid, eid) {
  const c = getC(cid), e = getE(c, eid); if (!e) return go('#/');
  const t = calc(c, e), tot = c.students.length;
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], [c.name, '#/c/' + cid + '/exams'], [e.name])}<h1>📝 ${esc(e.name)}</h1>
    <div class="card"><div style="display:flex;justify-content:space-between"><b>اكتمال النقاط</b><span>${t.done} من ${tot}</span></div><div class="bar" style="margin-top:8px"><i style="width:${tot ? t.done * 100 / tot : 0}%"></i></div></div>
    <h2>أدخل النقاط حسب المادة</h2><div class="small muted" style="margin:-4px 0 8px">الأسرع: تختار المادة وتكتب نقطة كل التلاميذ.</div>
    ${e.subjects.map(s => { const n = c.students.filter(st => (e.grades[st.id] || {})[s.id] != null).length; return `<a class="row" href="#/g/${cid}/${eid}/${s.id}"><span class="grow"><b>${esc(s.n)}</b> <span class="muted small">من ${num(s.max)}</span></span><span class="badge ${n === tot && tot ? 'g' : n ? 'a' : 'n'}">${n}/${tot}</span></a>`; }).join('')}
    <h2>أو حسب التلميذ</h2>
    <a class="row" href="#/gs/${cid}/${eid}/0"><span class="grow">إدخال كل مواد تلميذ واحد تلو الآخر</span><span>‹</span></a>
    <div style="display:flex;gap:8px;margin-top:14px"><a class="btn block" style="flex:2" href="#/r/${cid}/${eid}">🏆 النتائج والترتيب</a><a class="btn b-light block" style="flex:1" href="#/subj/${cid}/${eid}">⚙️ المواد</a></div>
    <div style="display:flex;gap:8px;margin-top:10px"><button class="b-line block" id="rn">✏️ تسمية</button><button class="b-line block" id="dp">📄 نسخ</button><button class="b-red block" id="dl">🗑️ حذف</button></div>`;
  $('#rn').onclick = () => { const n = prompt('اسم الامتحان', e.name); if (n && n.trim()) { e.name = n.trim(); save(); route(); } };
  $('#dp').onclick = () => { const n = prompt('اسم النسخة الجديدة (بمواد فارغة النقاط)', e.name + ' (2)'); if (!n) return; const x = { id: uid(), name: n.trim(), subjects: e.subjects.map(s => ({ ...s, id: uid() })), grades: {} }; c.exams.push(x); save(); go('#/e/' + cid + '/' + x.id); };
  $('#dl').onclick = () => { if (!confirm('حذف الامتحان ونقاطه؟')) return; c.exams = c.exams.filter(x => x.id !== eid); save(); go('#/c/' + cid + '/exams'); };
}

function pageSubjects(cid, eid) {
  const c = getC(cid), e = getE(c, eid); if (!e) return go('#/');
  const draw = () => {
    const sm = e.subjects.reduce((a, s) => a + s.max, 0);
    app.innerHTML = `${crumbs(['الرئيسية', '#/'], [c.name, '#/c/' + cid + '/exams'], [e.name, '#/e/' + cid + '/' + eid], ['المواد'])}<h1>⚙️ المواد وسقوفها</h1>
      ${e.subjects.map(s => `<div class="row"><input data-n="${s.id}" value="${esc(s.n)}" class="grow"><input data-m="${s.id}" value="${num(s.max)}" inputmode="decimal" style="width:70px;text-align:center"><button class="b-red sm" data-d="${s.id}">✕</button></div>`).join('')}
      <button class="b-light block" id="am">＋ مادة</button>
      <div class="notice ${sm === 200 ? 'n-ok' : 'n-info'}" style="margin-top:12px">مجموع السقوف: <b>${num(sm)}</b> — المعدل يُحسب من 20 (المجموع ÷ ${num(sm)} × 20).</div>
      <a class="btn block" href="#/e/${cid}/${eid}">تم</a>`;
    $$('[data-n]').forEach(i => i.onchange = () => { e.subjects.find(s => s.id === i.dataset.n).n = i.value.trim() || 'مادة'; save(); });
    $$('[data-m]').forEach(i => i.onchange = () => { const v = parseNum(i.value), s = e.subjects.find(s => s.id === i.dataset.m); if (v === null || isNaN(v) || v <= 0) { toast('سقف غير صحيح'); i.value = num(s.max); return; } s.max = v; Object.values(e.grades).forEach(g => { if (g[s.id] > v) delete g[s.id]; }); save(); draw(); });
    $$('[data-d]').forEach(b => b.onclick = () => { if (e.subjects.length <= 1) return toast('يلزم مادة واحدة على الأقل'); if (!confirm('حذف المادة ونقاطها؟')) return; e.subjects = e.subjects.filter(s => s.id !== b.dataset.d); save(); draw(); });
    $('#am').onclick = () => { e.subjects.push({ id: uid(), n: 'مادة جديدة', max: 10 }); save(); draw(); };
  };
  draw();
}

const showV = v => v === ABS ? 'غائب' : v != null ? num(v) : '';
const parseG = v => /^\s*غ(ائب|ايب)?\s*$/.test(v) ? ABS : parseNum(v);
function bindGradeInput(inp, g, s, after) {
  inp.oninput = () => {
    const v = parseG(inp.value);
    if (v === null) { delete g[s.id]; inp.classList.remove('bad'); }
    else if (v !== ABS && (isNaN(v) || v > s.max)) { inp.classList.add('bad'); return; }
    else { g[s.id] = v; inp.classList.remove('bad'); }
    inp.parentNode.querySelector('.ab').classList.toggle('on', g[s.id] === ABS); save(); after && after();
  };
  const ab = inp.parentNode.querySelector('.ab');
  ab.onclick = () => {
    if (g[s.id] === ABS) { delete g[s.id]; inp.value = ''; } else { g[s.id] = ABS; inp.value = 'غائب'; inp.classList.remove('bad'); }
    ab.classList.toggle('on', g[s.id] === ABS); save(); after && after();
  };
  inp.onfocus = () => inp.select();
}
function pageGrades(cid, eid, sid) {
  const c = getC(cid), e = getE(c, eid), si = e && e.subjects.findIndex(s => s.id === sid); if (!e || si < 0) return go('#/');
  const s = e.subjects[si], prev = e.subjects[si - 1], next = e.subjects[si + 1];
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], [c.name, '#/c/' + cid + '/exams'], [e.name, '#/e/' + cid + '/' + eid], [s.n])}
    <h1>${esc(s.n)} <span class="muted" style="font-size:16px;font-weight:400">من ${num(s.max)}</span></h1>
    <div class="card"><b id="cnt"></b> <span class="muted small">— اكتب النقطة ثم «التالي». للتلميذ الغائب اضغط «غائب».</span></div>
    ${c.students.map((st, i) => { const v = (e.grades[st.id] || {})[s.id]; return `<div class="row"><span class="muted" style="min-width:26px">${i + 1}</span><span class="grow"><b>${esc(st.name)}</b></span><input class="gi" data-s="${st.id}" inputmode="decimal" enterkeyhint="${i === c.students.length - 1 ? 'done' : 'next'}" value="${showV(v)}" placeholder="—"><button type="button" class="ab ${v === ABS ? 'on' : ''}">غائب</button></div>`; }).join('')}
    <div class="sticky"><div style="display:flex;gap:8px"><a class="btn b-light block" style="flex:1;${prev ? '' : 'visibility:hidden'}" href="#/g/${cid}/${eid}/${prev ? prev.id : ''}">→ ${esc(prev ? prev.n : '')}</a>${next ? `<a class="btn block" style="flex:1" href="#/g/${cid}/${eid}/${next.id}">${esc(next.n)} ←</a>` : `<a class="btn block" style="flex:1" href="#/r/${cid}/${eid}">🏆 النتائج</a>`}</div></div>`;
  const inputs = $$('.gi'), cnt = () => { $('#cnt').textContent = c.students.filter(st => (e.grades[st.id] || {})[s.id] != null).length + ' من ' + c.students.length + ' أُدخلت'; };
  cnt();
  inputs.forEach((inp, i) => {
    const g = e.grades[inp.dataset.s] = e.grades[inp.dataset.s] || {};
    bindGradeInput(inp, g, s, cnt);
    inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); (inputs[i + 1] || inp).focus(); if (!inputs[i + 1]) inp.blur(); } };
  });
  inputs[0]?.focus();
}

function pageStudentGrades(cid, eid, idx) {
  const c = getC(cid), e = getE(c, eid), i = +idx; if (!e || !c.students[i]) return go('#/e/' + cid + '/' + eid);
  const st = c.students[i], g = e.grades[st.id] = e.grades[st.id] || {};
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], [c.name, '#/c/' + cid + '/exams'], [e.name, '#/e/' + cid + '/' + eid], [st.name])}
    <h1>${esc(st.name)} <span class="muted" style="font-size:16px;font-weight:400">${i + 1} / ${c.students.length}</span></h1>
    ${e.subjects.map(s => `<div class="row"><span class="grow"><b>${esc(s.n)}</b> <span class="muted small">من ${num(s.max)}</span></span><input class="gi" data-s="${s.id}" inputmode="decimal" enterkeyhint="next" value="${showV(g[s.id])}" placeholder="—"><button type="button" class="ab ${g[s.id] === ABS ? 'on' : ''}">غائب</button></div>`).join('')}
    <div class="sticky"><div style="display:flex;gap:8px"><a class="btn b-light block" style="flex:1;${i ? '' : 'visibility:hidden'}" href="#/gs/${cid}/${eid}/${i - 1}">→ السابق</a>${c.students[i + 1] ? `<a class="btn block" style="flex:1" href="#/gs/${cid}/${eid}/${i + 1}">التالي ←</a>` : `<a class="btn block" style="flex:1" href="#/r/${cid}/${eid}">🏆 النتائج</a>`}</div></div>`;
  const inputs = $$('.gi');
  inputs.forEach((inp, k) => {
    bindGradeInput(inp, g, e.subjects.find(x => x.id === inp.dataset.s));
    inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); if (inputs[k + 1]) inputs[k + 1].focus(); else inp.blur(); } };
  });
  inputs[0]?.focus();
}

function pageResults(cid, eid) {
  const c = getC(cid), e = getE(c, eid); if (!e) return go('#/');
  const t = calc(c, e);
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], [c.name, '#/c/' + cid + '/exams'], [e.name, '#/e/' + cid + '/' + eid], ['النتائج'])}<h1>🏆 ${esc(e.name)}</h1>
    ${t.done ? `<div class="stats"><div><b>${num(t.classAvg)}</b><span class="small muted">معدل القسم</span></div><div><b>${num(t.max)}</b><span class="small muted">الأعلى</span></div><div><b>${num(t.min)}</b><span class="small muted">الأدنى</span></div><div><b>${Math.round(t.pass * 100 / t.done)}%</b><span class="small muted">النجاح</span></div></div>` : ''}
    ${t.ranked.length ? t.ranked.map(r => `<a class="row" href="#/card/${cid}/${eid}/${r.st.id}">${medalHtml(r.rank)}<span class="grow"><b>${esc(r.st.name)}</b><br><small class="muted">المجموع ${num(r.tot)} / ${num(t.sm)}</small></span><span class="badge ${remCls(r.avg)}">${num(r.avg)}</span></a>`).join('')
      : '<div class="notice n-info">لم تكتمل نقاط أي تلميذ بعد. الترتيب يشمل من أُدخلت كل مواده.</div>'}
    ${t.incomplete.length ? `<h2>لم تكتمل نقاطهم (${t.incomplete.length})</h2>${t.incomplete.map(r => `<a class="row" href="#/card/${cid}/${eid}/${r.st.id}" style="opacity:.8"><span class="medal mn">—</span><span class="grow">${esc(r.st.name)}</span><span class="badge a">${r.n}/${e.subjects.length}</span></a>`).join('')}` : ''}
    ${t.done ? `<div class="card" style="margin-top:14px"><b>مشاركة وطباعة</b>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="b-gold" id="hn" style="flex:1 1 100%">🥇 لوحة الشرف (صورة للمشاركة)</button><button class="b-light" id="pd" style="flex:1">⬇️ تنزيل PDF</button><button class="b-light" id="pr" style="flex:1">🖨️ طباعة الكل</button><button class="b-light" id="cp" style="flex:1">📋 نسخ النتائج</button><button class="b-light" id="cv" style="flex:1">📊 ملف Excel</button></div>
      <div class="small muted" style="margin-top:8px">لإرسال كل كشف لولي أمره: افتح التلميذ من القائمة واضغط «مشاركة».</div></div>` : ''}`;
  if (!t.done) return;
  $('#hn').onclick = () => shareCanvas(drawHonor(c, e, t), 'لوحة-الشرف', `🏆 لوحة الشرف — ${e.name}`);
  $('#pr').onclick = () => {
    const box = $('#print'); box.innerHTML = '';
    const cs = allCards(c, e, t);
    const per = DB.cardStyle === 'bi' ? 2 : 4;
    for (let i = 0; i < cs.length; i += per) { const pg = document.createElement('div'); pg.className = 'pg' + (per === 2 ? ' pg2' : ''); cs.slice(i, i + per).forEach(cv => { const im = new Image(); im.src = cv.toDataURL('image/jpeg', 0.92); pg.appendChild(im); }); box.appendChild(pg); }
    setTimeout(() => window.print(), 500);
  };
  $('#pd').onclick = () => { toast('جارٍ إنشاء الملف…'); setTimeout(() => { try { savePdf(allCards(c, e, t), 'كشوف-' + (e.name || 'النتائج') + '.pdf'); toast('تم تنزيل PDF ✔'); } catch (er) { console.error(er); toast('تعذّر إنشاء PDF'); } }, 60); };
  $('#cp').onclick = () => copyText(`📊 نتائج «${e.name}» — ${c.name}\n` + t.ranked.map(r => `${r.rank <= 3 ? ['', '🥇', '🥈', '🥉'][r.rank] : r.rank + '.'} ${r.st.name}: ${num(r.avg)}/20`).join('\n') + `\n\nمعدل القسم: ${num(t.classAvg)}`);
  $('#cv').onclick = () => {
    if (!PRO) { toast('تصدير Excel في النسخة المفعّلة'); return go('#/buy'); }
    const q = s => '"' + String(s).replace(/"/g, '""') + '"';
    const rows = [['الرتبة', 'الاسم', ...e.subjects.map(s => s.n + ' /' + num(s.max)), 'المجموع', 'المعدل /20', 'الملاحظة'].map(q).join(',')];
    t.rows.slice().sort((a, b) => (a.rank || 999) - (b.rank || 999)).forEach(r => rows.push([r.rank || '', q(r.st.name), ...e.subjects.map(s => r.g[s.id] ?? ''), num(r.tot), r.avg ?? '', q(r.avg == null ? '' : remark(r.avg))].join(',')));
    const b = new Blob(['﻿' + rows.join('\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = (e.name || 'results') + '.csv'; document.body.appendChild(a); a.click(); a.remove(); toast('تم الحفظ ✔');
  };
}

function pageCard(cid, eid, stid) {
  const c = getC(cid), e = getE(c, eid), t = e && calc(c, e), row = t && t.rows.find(r => r.st.id === stid); if (!row) return go('#/');
  const canvas = drawCard(c, e, row, t), list = t.ranked.concat(t.incomplete), k = list.indexOf(row);
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], [c.name, '#/c/' + cid + '/exams'], [e.name, '#/r/' + cid + '/' + eid], [row.st.name])}
    <img id="im" style="width:100%;border-radius:12px;border:1px solid var(--line);background:#fff" alt="كشف ${esc(row.st.name)}">
    ${row.complete ? '' : '<div class="notice n-warn">نقاط هذا التلميذ غير مكتملة، فلا رتبة ولا معدل له بعد.</div>'}
    <div class="sticky"><div style="display:flex;gap:8px;margin-bottom:8px"><button id="sh" style="flex:2">📲 مشاركة لولي الأمر</button><button class="b-light" id="dw" style="flex:1">⬇️ صورة</button><button class="b-light" id="pf" style="flex:1">📄 PDF</button></div>
      <div style="display:flex;gap:8px"><a class="btn b-line block" style="flex:1;${k > 0 ? '' : 'visibility:hidden'}" href="#/card/${cid}/${eid}/${k > 0 ? list[k - 1].st.id : ''}">→ السابق</a><a class="btn b-line block" style="flex:1;${k < list.length - 1 ? '' : 'visibility:hidden'}" href="#/card/${cid}/${eid}/${k < list.length - 1 ? list[k + 1].st.id : ''}">التالي ←</a></div></div>`;
  $('#im').src = canvas.toDataURL('image/png');
  const nm = 'كشف-' + row.st.name.replace(/\s+/g, '-');
  $('#sh').onclick = () => shareCanvas(canvas, nm, `كشف درجات ${row.st.name} — ${e.name}`);
  $('#pf').onclick = () => { try { savePdf([canvas], nm + '.pdf'); toast('تم تنزيل PDF ✔'); } catch (er) { console.error(er); toast('تعذّر إنشاء PDF'); } };
  $('#dw').onclick = () => canvas.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nm + '.png'; document.body.appendChild(a); a.click(); a.remove(); toast('تم الحفظ ✔'); });
}

/* ---------- PDF: كل الكشوف (٤ في الصفحة: اثنان فوق واثنان تحت) ---------- */
const allCards = (c, e, t) => t.rows.filter(r => r.n).sort((a, b) => (a.rank || 999) - (b.rank || 999)).map(r => drawCard(c, e, r, t));
function buildPdf(canvases) {
  const PW = 595.28, PH = 841.89, M = 22, GAP = 10, enc = new TextEncoder(), parts = [], offs = [];
  let len = 0; const push = u => { parts.push(u); len += u.length; }, pushS = t => push(enc.encode(t));
  const imgs = canvases.map(cv => { const b = atob(cv.toDataURL('image/jpeg', 0.93).split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return { w: cv.width, h: cv.height, u }; });
  const n = imgs.length, per = n === 1 ? 1 : (DB.cardStyle === 'bi' ? 2 : 4), nPages = Math.ceil(n / per);
  const imgId = i => 3 + i, contId = p => 3 + n + p * 2, pageId = p => 4 + n + p * 2, total = 3 + n + nPages * 2;
  push(new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10, 37, 226, 227, 207, 211, 10]));
  const start = id => { offs[id] = len; pushS(id + ' 0 obj\n'); }, end = () => pushS('\nendobj\n');
  start(1); pushS('<< /Type /Catalog /Pages 2 0 R >>'); end();
  start(2); pushS('<< /Type /Pages /Count ' + nPages + ' /Kids [' + Array.from({ length: nPages }, (_, p) => pageId(p) + ' 0 R').join(' ') + '] >>'); end();
  imgs.forEach((im, i) => { start(imgId(i)); pushS(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.u.length} >>\nstream\n`); push(im.u); pushS('\nendstream'); end(); });
  for (let p = 0; p < nPages; p++) {
    const items = imgs.slice(p * per, p * per + per); let cs = '', xo = '';
    items.forEach((im, k) => {
      let cw, ch, x0, top;
      if (per === 1) { cw = PW - 2 * M; ch = PH - 2 * M; x0 = M; top = M; }
      else if (per === 2) { cw = PW - 2 * M; ch = (PH - 2 * M - GAP) / 2; x0 = M; top = M + k * (ch + GAP); }
      else { cw = (PW - 2 * M - GAP) / 2; ch = (PH - 2 * M - GAP) / 2; x0 = M + (1 - (k % 2)) * (cw + GAP); top = M + Math.floor(k / 2) * (ch + GAP); }
      const sc = Math.min(cw / im.w, ch / im.h), dw = im.w * sc, dh = im.h * sc, x = x0 + (cw - dw) / 2, y = PH - top - ch + (ch - dh) / 2;
      cs += `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${k} Do Q\n`; xo += `/Im${k} ${imgId(p * per + k)} 0 R `;
    });
    start(contId(p)); pushS(`<< /Length ${cs.length} >>\nstream\n${cs}endstream`); end();
    start(pageId(p)); pushS(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << ${xo}>> >> /Contents ${contId(p)} 0 R >>`); end();
  }
  const xr = len; pushS(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let id = 1; id < total; id++) pushS(String(offs[id]).padStart(10, '0') + ' 00000 n \n');
  pushS(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
function savePdf(canvases, name) {
  const b = buildPdf(canvases), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

/* ---------- دليل الاستخدام (يظهر أول مرة، ويمكن فتحه من الرئيسية) ---------- */
function showTour() {
  const inApp = window.matchMedia && matchMedia('(display-mode: standalone)').matches;
  const S = [
    ['👋', 'أهلاً بك في «نتائجي»', 'تُدخل درجات تلاميذك فيحسب التطبيق المجموع والمعدل والرتبة، ويصنع لك كشفاً رسمياً لكل تلميذ.' + (inApp ? '' : '<div class="tnote">📲 <b>ثبّته على هاتفك:</b> من قائمة المتصفح ⋮ اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»، فيعمل كأي تطبيق.<br><button type="button" id="tinst" style="display:' + (installEv ? 'block' : 'none') + ';margin-top:8px">📲 تثبيت الآن</button></div>')],
    ['📝', 'أولاً: أكمل بياناتك', 'تظهر في ترويسة كل كشف. يمكنك تعديلها لاحقاً من «بياناتي» في الصفحة الرئيسية.<div class="tform"><input id="tt" placeholder="اسم المعلم(ة)"><input id="ts" placeholder="اسم المدرسة"><input id="tw" placeholder="الولاية (مثال: ترارزة)"><input id="ti" placeholder="المفتشية (مثال: كرمسين)"></div>'],
    ['🏫', '١) أنشئ فصلاً', 'اضغط «＋ فصل جديد» واختر المستوى (من الأولى إلى السادسة). تأتي المواد وسقف كل مادة جاهزة، وتستطيع تعديلها.'],
    ['👥', '٢) أضف التلاميذ', 'اكتب اسم التلميذ ثم رقمه المدرسي في خانته الخاصة (اختياري)، أو الصق قائمة كاملة اسماً في كل سطر.'],
    ['✍️', '٣) أدخل الدرجات', 'أنشئ امتحاناً ثم اختر مادة واكتب نقطة كل تلميذ. اضغط «غائب» للتلميذ الغائب (تُحسب له صفراً). يمنعك التطبيق من تجاوز سقف المادة.'],
    ['🏆', '٤) النتائج والكشوف', 'يظهر الترتيب والمعدل تلقائياً. لكل تلميذ كشف تحفظه صورة أو PDF أو ترسله لولي أمره. ولوحة شرف للأوائل، وطباعة ٤ كشوف في الصفحة.<br>الميداليات والنسبة المئوية والرقم المدرسي كلها اختيارية من «بياناتي» في الصفحة الرئيسية.'],
    ['💾', '٥) احفظ نسخة احتياطية', 'بياناتك على هاتفك وحدك. اضغط «حفظ نسخة» في الصفحة الرئيسية من حين لآخر، خاصة قبل تغيير الهاتف.<br>النسخة التجريبية: فصل واحد و٥ تلاميذ. وللفتح الكامل اضغط «نسخة تجريبية» أعلى الشاشة.']
  ];
  let i = 0; const ov = document.createElement('div'); ov.id = 'tour'; document.body.appendChild(ov);
  const done = () => { DB.tour = true; save(); ov.remove(); };
  const draw = () => {
    const [ic, t, d] = S[i];
    ov.innerHTML = `<div class="tbox"><div class="tic">${ic}</div><h2>${t}</h2><div class="tdesc">${d}</div>
      <div class="tdots">${S.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div style="display:flex;gap:8px"><button type="button" class="b-light" id="tp" style="flex:1;${i ? '' : 'visibility:hidden'}">→ السابق</button><button type="button" id="tn" style="flex:2">${i === S.length - 1 ? 'ابدأ الآن ✔' : 'التالي ←'}</button></div>
      <button type="button" class="b-line" id="tx" style="margin-top:8px;width:100%;${i === S.length - 1 ? 'display:none' : ''}">تخطّي</button></div>`;
    $('#tp').onclick = () => { i--; draw(); }; $('#tn').onclick = () => { if (i === S.length - 1) done(); else { i++; draw(); } }; $('#tx').onclick = done;
    [['tt', 'teacher'], ['ts', 'school'], ['tw', 'wilaya'], ['ti', 'insp']].forEach(([id, k]) => { const el = $('#' + id); if (el) { el.value = DB[k] || ''; el.oninput = () => { DB[k] = el.value.trim(); save(); }; } });
    const ti = $('#tinst'); if (ti) ti.onclick = async () => { if (installEv) { installEv.prompt(); installEv = null; ti.style.display = 'none'; } };
  };
  draw();
}

/* ---------- المتجر والتفعيل ---------- */
function pageBuy() {
  const dev = deviceId();
  const msg = `السلام عليكم، دفعت ثمن تطبيق «${C.APP_NAME}».\nرقم جهازي: ${dev}\nأرفقت صورة الدفع.`;
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], ['التفعيل'])}
    <div class="hero"><h1>🛒 تفعيل «${esc(C.APP_NAME)}»</h1><p>${esc(C.PRICE_TEXT)}</p></div>
    ${DB.revoked && !PRO ? '<div class="notice n-warn">⛔ أُوقف اشتراك هذا الجهاز. للاستفسار تواصل مع صاحب التطبيق، أو أرسل صورة دفع جديدة أدناه.</div>' : ''}
    ${FREE ? `<div class="notice n-ok">🎁 التطبيق مجاني حالياً حتى ${EXP}، ولا تحتاج إلى الدفع الآن.</div>` : PRO ? `<div class="notice n-ok">✔ تطبيقك مفعّل حتى ${EXP}.</div>` : ''}
    <div class="card"><b>ماذا تحصل عليه؟</b><div style="margin-top:6px">✅ فصول وتلاميذ بلا حد<br>✅ كشف خاص بكل تلميذ بلا علامة تجريبية<br>✅ لوحة الشرف بالميداليات<br>✅ طباعة كل الكشوف (3 في الصفحة) وملف Excel<br>✅ يعمل بلا إنترنت، وبياناتك على هاتفك وحدك</div></div>
    <h2>الخطوات</h2>
    <div class="card"><b>1) ادفع المبلغ</b> على أحد الأرقام:${C.PAY.map(p => `<div style="display:flex;align-items:center;gap:8px;margin-top:8px"><span class="grow"><b>${esc(p.name)}</b> <span class="copy">${esc(p.number)}</span></span><button class="b-light sm" data-cp="${esc(p.number)}">نسخ</button></div>`).join('')}</div>
    <div class="card"><b>2) أرسل صورة الدفع من هنا</b>
      ${DB.pending ? `<div class="notice n-ok" style="margin-top:8px">✔ أُرسل طلبك (${new Date(DB.pending.at).toLocaleDateString('ar-u-nu-latn')}). سيُفعَّل التطبيق تلقائياً هنا بعد التحقق من الدفع، فقط افتح هذه الصفحة وأنت متصل بالإنترنت. يمكنك إرسال صورة أخرى إن لزم.</div>` : ''}
      <label>رقم هاتفك للتواصل (اختياري)</label><input id="rp" type="tel" inputmode="tel" placeholder="مثال: 22231105620" value="${esc(DB.pending && DB.pending.phone !== '000000' ? DB.pending.phone : '')}">
      <label>اسمك (اختياري)</label><input id="rnm" maxlength="80" value="${esc(DB.teacher)}">
      <label>صورة الدفع</label><input type="file" id="rf" accept="image/*" style="display:none">
      <button class="b-light block" id="rpick">📷 اختر صورة الدفع</button>
      <img id="rprev" style="display:none;width:100%;max-height:260px;object-fit:contain;margin-top:8px;border-radius:10px;border:1px solid var(--line)">
      <button class="b-gold block" id="rsend" style="margin-top:10px" disabled>📤 إرسال الطلب</button>
      <div class="small muted" style="margin-top:8px">رقم جهازك (يُرسل معها تلقائياً): <span class="copy">${dev}</span></div></div>
    <div class="card"><b>3) التفعيل التلقائي</b> بعد التحقق من دفعك يُفعَّل التطبيق من تلقاء نفسه.
      <button class="block" id="chk" style="margin-top:8px">🔄 تحقق من التفعيل</button></div>
    <a class="btn b-line block" href="#/">أكمل بالنسخة التجريبية</a>`;
  $$('[data-cp]').forEach(b => b.onclick = () => copyText(b.dataset.cp));
  let rfile = null;
  $('#rpick').onclick = () => $('#rf').click();
  $('#rf').onchange = e => { rfile = e.target.files[0] || null; if (rfile) { const p = $('#rprev'); p.src = URL.createObjectURL(rfile); p.style.display = 'block'; $('#rsend').disabled = false; } };
  $('#rsend').onclick = async () => {
    let phone = $('#rp').value.trim().replace(/[\s+()-]/g, '');
    if (!phone) phone = '000000'; else if (!/^\d{6,15}$/.test(phone)) return toast('اكتب رقماً صحيحاً أو اتركه فارغاً');
    if (!rfile) return toast('اختر صورة الدفع');
    $('#rsend').disabled = true; $('#rsend').textContent = 'جارٍ الإرسال…';
    try { await sendReceipt(rfile, $('#rnm').value.trim(), phone); DB.pending = { at: Date.now(), phone }; save(); toast('تم إرسال الطلب ✔'); pageBuy(); }
    catch (er) { console.error(er); $('#rsend').disabled = false; $('#rsend').textContent = '📤 إرسال الطلب'; toast(navigator.onLine ? 'تعذّر الإرسال: ' + String((er && (er.message || er.error || er.code)) || er).slice(0, 90) : 'لا يوجد اتصال بالإنترنت'); }
  };
  $('#chk').onclick = async () => { $('#chk').disabled = true; const ok = await claimLicense(); $('#chk').disabled = false; if (ok) go('#/'); else toast(navigator.onLine ? 'لم يُفعَّل بعد، سنخبرك فور التحقق من الدفع' : 'لا يوجد اتصال بالإنترنت'); };
  if (DB.pending && !PRO) { clearInterval(pageBuy._t); pageBuy._t = setInterval(async () => { if (!/#\/buy/.test(location.hash)) return clearInterval(pageBuy._t); if (await claimLicense()) { clearInterval(pageBuy._t); go('#/'); } }, 15000); }
}
/* إرسال صورة الدفع إلى خادم الاستقبال (صورة مضغوطة + طلب مرتبط برقم الجهاز) */
async function compressImg(file) {
  /* نحاول عدة طرق لقراءة الصورة، فبعض الهواتف ترفض إحداها */
  const load = async () => {
    try { const b = await createImageBitmap(file); return { src: b, w: b.width, h: b.height }; } catch (e) {}
    return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => res({ src: im, w: im.naturalWidth, h: im.naturalHeight, u }); im.onerror = () => rej(new Error('img')); im.src = u; });
  };
  try {
    const d = await load(), k = Math.min(1, 1400 / Math.max(d.w, d.h));
    const c = document.createElement('canvas'); c.width = Math.round(d.w * k); c.height = Math.round(d.h * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(d.src, 0, 0, c.width, c.height);
    if (d.u) URL.revokeObjectURL(d.u);
    const b = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.82));
    if (b) return b;
  } catch (e) { console.warn('compress failed', e); }
  /* آخر حل: نرسل الصورة الأصلية إن كانت مناسبة */
  if (/^image\/(jpeg|png|webp)$/.test(file.type) && file.size <= 3 * 1024 * 1024) return file;
  throw new Error('تعذّر قراءة الصورة، اختر صورة أخرى (JPG أو PNG)');
}
async function sendReceipt(file, name, phone) {
  if (!window.supabase) throw new Error('offline');
  const cl = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const dev = deviceId(), blob = await compressImg(file), path = dev + '/' + Date.now() + '.jpg';
  const u = await cl.storage.from('nat-receipts').upload(path, blob, { contentType: blob.type || 'image/jpeg' });
  if (u.error) throw u.error;
  const r = await cl.from('nat_requests').insert({ device: dev, name, phone, image_path: path });
  if (r.error) throw r.error;
}
async function activate(tok) {
  tok = String(tok || '').trim().replace(/\s+/g, '');
  const v = await verifyToken(tok);
  if (!v) return toast('رمز التفعيل غير صحيح');
  if (normDev(v.device) !== deviceId()) return toast('هذا الرمز لجهاز آخر (' + v.device + ')');
  if (new Date(v.exp + 'T23:59:59') < new Date()) return toast('انتهت صلاحية هذا الرمز');
  DB.license = tok; save(); await refreshLicense(); toast('🎉 تم التفعيل حتى ' + v.exp); go('#/');
}

/* استلام التفعيل تلقائياً من الخادم (يصل بعد أن يفعّل المالك الطلب) */
async function claimLicense(silent) {
  if (!window.supabase || !navigator.onLine) return false;
  try {
    const cl = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const r = await cl.rpc('nat_claim', { p_device: deviceId() });
    const row = r.data && r.data[0];
    if (row && row.revoked) {
      if (!DB.license) return false;
      DB.license = null; DB.revoked = true; save(); await refreshLicense();
      if (!silent) toast('أُوقف اشتراك هذا الجهاز'); return true;
    }
    if (!row || !row.token || row.token === DB.license) return false;
    const v = await verifyToken(row.token);
    if (!v || normDev(v.device) !== deviceId() || new Date(v.exp + 'T23:59:59') < new Date()) return false;
    DB.license = row.token; DB.revoked = false; save(); await refreshLicense();
    if (!silent) toast('🎉 تم التفعيل حتى ' + v.exp);
    return true;
  } catch (e) { return false; }
}

/* ---------- لوحة المالك: إصدار رموز التفعيل (لا يفيد دون مفتاحك الخاص) ---------- */
function pageIssue() {
  const key = localStorage.getItem(OWNERKEY) || '';
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], ['لوحة المالك'])}<h1>🔑 إصدار تفعيل</h1>
    <div class="card"><label style="margin-top:0">المفتاح الخاص (يُحفظ على هاتفك فقط)</label><textarea id="pk" style="direction:ltr;min-height:80px" placeholder='{"kty":"EC",...}'>${esc(key)}</textarea>
      <label>رقم جهاز المعلم </label><input id="dv" style="direction:ltr" placeholder="XXXX-XXXX">
      <label>آخر يوم صلاحية</label><input id="ex" type="date" value="${esc(C.DEFAULT_EXPIRY)}">
      <button class="block" id="go" style="margin-top:12px">إصدار الرابط</button></div><div id="out"></div>`;
  $('#go').onclick = async () => {
    try {
      const jwk = JSON.parse($('#pk').value.trim()); localStorage.setItem(OWNERKEY, JSON.stringify(jwk));
      const dv = normDev($('#dv').value); if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(dv)) return toast('رقم الجهاز غير صحيح');
      const tok = await signToken(dv, $('#ex').value, jwk), link = location.origin + location.pathname + '#/activate/' + tok;
      const m = `تم التحقق من دفعك ✔\nاضغط الرابط لتفعيل «${C.APP_NAME}» على جهازك (حتى ${$('#ex').value}):\n${link}`;
      $('#out').innerHTML = `<div class="card"><b>الرسالة الجاهزة للمعلم:</b><div class="small" style="white-space:pre-wrap;word-break:break-all;direction:ltr;margin:8px 0">${esc(m)}</div>
        <div style="display:flex;gap:8px"><button id="cc" class="b-light" style="flex:1">📋 نسخ</button></div></div>`;
      $('#cc').onclick = () => copyText(m);
    } catch (e) { toast('المفتاح الخاص غير صالح'); }
  };
}

/* ---------- لوحة المالك: طلبات الدفع والتفعيل (بحساب مدير «ملخصاتي») ---------- */
let admCl = null;
const admClient = () => admCl || (admCl = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'nat-admin-auth' } }));
const waNum = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 8) d = '222' + d; return d; };
async function pageAdmin() {
  if (!window.supabase) { app.innerHTML = '<div class="notice n-warn">تحتاج اتصالاً بالإنترنت.</div>'; return; }
  const cl = admClient();
  app.innerHTML = '<div class="muted" style="text-align:center;padding:30px">جارٍ التحميل…</div>';
  const { data: { session } } = await cl.auth.getSession();
  if (!session) return admLogin(cl);
  const pr = await cl.from('profiles').select('role').eq('id', session.user.id).single();
  if (!pr.data || pr.data.role !== 'admin') {
    app.innerHTML = `${crumbs(['الرئيسية', '#/'], ['لوحة المالك'])}<div class="notice n-warn">هذا الحساب ليس حساب مدير.</div><button class="b-light block" id="lo">تسجيل الخروج</button>`;
    $('#lo').onclick = async () => { await cl.auth.signOut(); route(); }; return;
  }
  admPanel(cl, 'new');
}
function admLogin(cl) {
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], ['لوحة المالك'])}<h1>🔐 دخول المالك</h1>
    <div class="card"><label style="margin-top:0">البريد أو رقم الهاتف</label><input id="ae" dir="ltr" style="text-align:right" autocomplete="username">
      <label>كلمة المرور</label><input id="ap" type="password" autocomplete="current-password">
      <button class="block" id="ag" style="margin-top:12px">دخول</button>
      <div class="small muted" style="margin-top:8px">حساب المدير نفسه الذي تدخل به إلى «ملخصاتي».</div></div>`;
  $('#ag').onclick = async () => {
    const raw = $('#ae').value.trim(); let email = raw;
    if (!raw.includes('@')) { let d = raw.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.length === 11 && d.startsWith('222')) d = d.slice(3); email = `u${d}@mulakhasati.app`; }
    $('#ag').disabled = true;
    const r = await cl.auth.signInWithPassword({ email, password: $('#ap').value });
    if (r.error) { $('#ag').disabled = false; return toast('بيانات الدخول غير صحيحة'); }
    route();
  };
}
const admTabs = (tab, nNew, nLic) => `<div class="tabs"><a class="${tab === 'new' ? 'on' : ''}" data-t="new">🆕 جديدة${nNew != null ? ' (' + nNew + ')' : ''}</a><a class="${tab === 'done' ? 'on' : ''}" data-t="done">السجل</a><a class="${tab === 'lic' ? 'on' : ''}" data-t="lic">✔ المفعّلون${nLic != null ? ' (' + nLic + ')' : ''}</a><a class="${tab === 'set' ? 'on' : ''}" data-t="set">⚙️</a></div>`;
async function admSettings(cl) {
  const r = await cl.from('nat_settings').select('*').eq('id', 1).maybeSingle();
  if (r.error) { app.innerHTML = `<div class="notice n-warn">تعذّر التحميل: ${esc(r.error.message)}<br>شغّل ملف add-nataiji3.sql أولاً.</div>`; return; }
  const s = r.data || {}, pay = (Array.isArray(s.pay) && s.pay.length ? s.pay : C.PAY).map(p => p.name + ' | ' + p.number).join('\n');
  const today = new Date().toISOString().slice(0, 10), freeNow = s.free_until && s.free_until >= today;
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], ['لوحة المالك'])}<h1>🛠️ لوحة المالك</h1>${admTabs('set')}
    <div class="card"><b>🎁 المجانية</b>
      <div class="notice ${freeNow ? 'n-ok' : 'n-info'}" style="margin-top:8px">${freeNow ? 'التطبيق مجاني الآن حتى ' + esc(s.free_until) + ' (كل المزايا لكل المعلمين).' : 'التطبيق غير مجاني: المعلم يدفع ليفعّل.'}</div>
      <label style="margin-top:6px">مجاني حتى تاريخ (اتركه فارغاً لإنهاء المجانية)</label><input type="date" id="fu" value="${esc(s.free_until || '')}">
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button class="b-light sm" id="f1">مجاني حتى نهاية السنة الميلادية</button><button class="b-light sm" id="f2">مجاني بلا نهاية</button><button class="b-red sm" id="f0">إنهاء المجانية</button></div></div>
    <div class="card"><b>💰 السعر والحدود</b>
      <label style="margin-top:6px">نص السعر (كما يظهر في صفحة الشراء)</label><input id="pt" value="${esc(s.price_text || C.PRICE_TEXT)}">
      <div style="display:flex;gap:8px"><div style="flex:1"><label>فصول التجربة</label><input id="tc" type="number" inputmode="numeric" min="0" value="${s.trial_classes ?? C.TRIAL.classes}"></div><div style="flex:1"><label>تلاميذ التجربة</label><input id="ts" type="number" inputmode="numeric" min="0" value="${s.trial_students ?? C.TRIAL.students}"></div></div>
      <label>آخر يوم صلاحية يُقترح عند التفعيل</label><input type="date" id="de" value="${esc(s.default_expiry || C.DEFAULT_EXPIRY)}"></div>
    <div class="card"><b>🏅 الميداليات في الكشف</b>
      <label style="margin-top:6px">من يتحكم في ظهورها؟</label><select id="md"><option value="teacher" ${(s.medals_mode || 'teacher') === 'teacher' ? 'selected' : ''}>المعلم يختار (افتراضي)</option><option value="on" ${s.medals_mode === 'on' ? 'selected' : ''}>تظهر لكل المعلمين</option><option value="off" ${s.medals_mode === 'off' ? 'selected' : ''}>تُخفى عن كل المعلمين</option></select></div>
    <div class="card"><b>📲 الدفع</b>
      <label>طرق الدفع (سطر لكل طريقة: الاسم | الرقم)</label><textarea id="py" style="min-height:90px">${esc(pay)}</textarea></div>
    <button class="block" id="sv">💾 حفظ الإعدادات</button><button class="b-line block" id="lo" style="margin-top:8px">خروج</button>`;
  $$('[data-t]').forEach(a => a.onclick = () => admPanel(cl, a.dataset.t));
  $('#f1').onclick = () => { $('#fu').value = new Date().getFullYear() + '-12-31'; };
  $('#f2').onclick = () => { $('#fu').value = '2099-12-31'; };
  $('#f0').onclick = () => { $('#fu').value = ''; };
  $('#lo').onclick = async () => { await cl.auth.signOut(); route(); };
  $('#sv').onclick = async () => {
    const payArr = $('#py').value.split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0] && p[1]).map(p => ({ name: p[0], number: p[1] }));
    const row = { id: 1, free_until: $('#fu').value || null, price_text: $('#pt').value.trim(), trial_classes: Math.max(0, parseInt($('#tc').value) || 0), trial_students: Math.max(0, parseInt($('#ts').value) || 0),
      default_expiry: $('#de').value || null, medals_mode: $('#md').value, pay: payArr, updated_at: new Date().toISOString() };
    if (!row.price_text || !payArr.length) return toast('اكتب السعر وطريقة دفع واحدة على الأقل');
    const u = await cl.from('nat_settings').upsert(row);
    if (u.error) return toast(/medals_mode/.test(u.error.message) ? 'شغّل ملف add-nataiji6.sql في سيباباز أولاً' : 'تعذّر الحفظ: ' + u.error.message);
    toast('تم الحفظ ✔ — تصل التغييرات لكل التطبيقات عند فتحها'); admSettings(cl);
  };
}
async function admPanel(cl, tab) {
  if (tab === 'set') return admSettings(cl);
  const [rq, lc] = await Promise.all([
    cl.from('nat_requests').select('*').order('created_at', { ascending: false }).limit(100),
    cl.from('nat_licenses').select('*').order('issued_at', { ascending: false }).limit(200)]);
  if (rq.error || lc.error) { app.innerHTML = `<div class="notice n-warn">تعذّر تحميل البيانات: ${esc((rq.error || lc.error).message)}<br>تأكد أنك شغّلت ملفي SQL.</div>`; return; }
  const reqs = rq.data, lics = lc.data, nNew = reqs.filter(r => r.status === 'new').length;
  const list = tab === 'new' ? reqs.filter(r => r.status === 'new') : tab === 'done' ? reqs.filter(r => r.status !== 'new') : null;
  const today = new Date().toISOString().slice(0, 10);
  app.innerHTML = `${crumbs(['الرئيسية', '#/'], ['لوحة المالك'])}<h1>🛠️ لوحة المالك</h1>
    ${admTabs(tab, nNew, lics.length)}
    ${list ? (list.length ? list.map(r => `<div class="card" data-r="${esc(r.id)}">
        <div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(r.name || 'بلا اسم')}</b><span class="badge ${r.status === 'new' ? 'a' : r.status === 'done' ? 'g' : 'r'}">${r.status === 'new' ? 'جديد' : r.status === 'done' ? 'مُفعَّل' : 'مرفوض'}</span></div>
        <div class="small muted">${new Date(r.created_at).toLocaleString('ar-u-nu-latn')}</div>
        <div style="margin-top:6px">📱 ${r.phone === '000000' ? 'بلا رقم' : esc(r.phone)} · الجهاز: <span class="copy">${esc(r.device)}</span></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="b-light sm" data-img="${esc(r.image_path)}">🖼️ صورة الدفع</button>
          ${r.status === 'new' ? `<button class="sm" data-act="${esc(r.id)}">✅ تفعيل</button><button class="b-red sm" data-rej="${esc(r.id)}">❌ رفض</button>` : `<button class="b-line sm" data-act="${esc(r.id)}">🔁 إعادة تفعيل</button>`}</div>
        <div class="imgbox"></div><div class="actbox"></div></div>`).join('') : '<div class="notice n-info">لا توجد طلبات هنا.</div>')
      : (lics.length ? lics.map(l => `<div class="card" data-l="${esc(l.device)}"><div style="display:flex;justify-content:space-between"><b>${esc(l.name || 'بلا اسم')}</b><span class="badge ${l.revoked ? 'r' : l.exp >= today ? 'g' : 'r'}">${l.revoked ? '⛔ موقوف' : l.exp >= today ? 'حتى ' + esc(l.exp) : 'منتهٍ ' + esc(l.exp)}</span></div>
        <div class="small muted">${esc(l.phone)} · <span class="copy">${esc(l.device)}</span></div>
        <div style="margin-top:8px"><button class="b-light sm" data-re="${esc(l.device)}">🔁 ${l.revoked ? 'إعادة التفعيل' : 'تجديد الاشتراك'}</button>${l.revoked ? '' : ` <button class="b-red sm" data-stop="${esc(l.device)}">⛔ إيقاف</button>`}</div><div class="actbox"></div></div>`).join('') : '<div class="notice n-info">لا يوجد مفعّلون بعد.</div>')}
    <div style="display:flex;gap:8px;margin-top:12px"><button class="b-line block" id="rf">🔄 تحديث</button><button class="b-line block" id="lo">خروج</button></div>`;
  $$('[data-t]').forEach(a => a.onclick = () => admPanel(cl, a.dataset.t));
  $('#rf').onclick = () => admPanel(cl, tab); $('#lo').onclick = async () => { await cl.auth.signOut(); route(); };
  $$('[data-img]').forEach(b => b.onclick = async () => {
    const box = b.closest('.card').querySelector('.imgbox'), r = await cl.storage.from('nat-receipts').createSignedUrl(b.dataset.img, 600);
    if (r.error) return toast('تعذّر فتح الصورة'); box.innerHTML = `<a href="${esc(r.data.signedUrl)}" target="_blank" rel="noopener"><img src="${esc(r.data.signedUrl)}" style="width:100%;margin-top:10px;border-radius:10px;border:1px solid var(--line)"></a>`;
  });
  $$('[data-rej]').forEach(b => b.onclick = async () => { if (!confirm('رفض هذا الطلب؟')) return; const r = await cl.from('nat_requests').update({ status: 'rejected' }).eq('id', b.dataset.rej); if (r.error) return toast('تعذّر التحديث'); admPanel(cl, tab); });
  const issueBox = (box, info, reqId) => {
    const hasKey = !!localStorage.getItem(OWNERKEY);
    box.innerHTML = `<div style="border-top:1px solid var(--line);margin-top:10px;padding-top:10px">
      ${hasKey ? '' : '<label style="margin-top:0">المفتاح السري (مرة واحدة، يُحفظ على هاتفك)</label><textarea class="kk" style="direction:ltr;min-height:70px"></textarea>'}
      <label ${hasKey ? 'style="margin-top:0"' : ''}>آخر يوم صلاحية</label><input type="date" class="ex" value="${esc(C.DEFAULT_EXPIRY)}">
      <button class="block go" style="margin-top:8px">إصدار الرابط</button><div class="out"></div></div>`;
    $('.go', box).onclick = async () => {
      try {
        if (!hasKey) localStorage.setItem(OWNERKEY, JSON.stringify(JSON.parse($('.kk', box).value.trim())));
        const jwk = JSON.parse(localStorage.getItem(OWNERKEY)), exp = $('.ex', box).value, tok = await signToken(info.device, exp, jwk);
        const link = location.origin + location.pathname + '#/activate/' + tok;
        const m = `تم التحقق من دفعك ✔\nاضغط الرابط لتفعيل «${C.APP_NAME}» على جهازك (حتى ${exp}):\n${link}`;
        const u = await cl.from('nat_licenses').upsert({ device: info.device, name: info.name, phone: info.phone, exp, token: tok, revoked: false, issued_at: new Date().toISOString() });
        if (u.error) throw u.error;
        if (reqId) await cl.from('nat_requests').update({ status: 'done' }).eq('id', reqId);
        $('.out', box).innerHTML = `<div class="notice n-ok" style="margin-top:8px">✔ تم التفعيل. سيصل إلى تطبيق المعلم تلقائياً (حتى ${esc(exp)}).</div>`;
      } catch (e) { console.error(e); toast('تعذّر الإصدار: تأكد من المفتاح السري'); }
    };
  };
  $$('[data-act]').forEach(b => b.onclick = () => { const r = reqs.find(x => x.id === b.dataset.act); issueBox(b.closest('.card').querySelector('.actbox'), r, r.id); });
  $$('[data-stop]').forEach(b => b.onclick = async () => { if (!confirm('إيقاف اشتراك هذا المعلم؟ سيتوقف تطبيقه عند أول فتح له مع الإنترنت.')) return; const r = await cl.from('nat_licenses').update({ revoked: true }).eq('device', b.dataset.stop); if (r.error) return toast('تعذّر الإيقاف'); toast('تم الإيقاف ⛔'); admPanel(cl, tab); });
  $$('[data-re]').forEach(b => b.onclick = () => { const l = lics.find(x => x.device === b.dataset.re); issueBox(b.closest('.card').querySelector('.actbox'), l, null); });
}

/* ---------- إعدادات يتحكم بها المالك عن بُعد (المجانية والأسعار…) ---------- */
function applyCfg(s) {
  if (!s) return;
  if (s.price_text) C.PRICE_TEXT = s.price_text; if (s.owner_wa) C.OWNER_WA = s.owner_wa;
  if (Array.isArray(s.pay) && s.pay.length) C.PAY = s.pay;
  if (Number.isInteger(s.trial_classes)) C.TRIAL.classes = s.trial_classes; if (Number.isInteger(s.trial_students)) C.TRIAL.students = s.trial_students;
  C.MEDALS = ['on', 'off'].includes(s.medals_mode) ? s.medals_mode : 'teacher';
  if (s.default_expiry) C.DEFAULT_EXPIRY = s.default_expiry; C.FREE_UNTIL = s.free_until || '';
}
async function loadRemote() {
  try { applyCfg(JSON.parse(localStorage.getItem('nataiji_cfg') || 'null')); } catch (e) {}
  if (!window.supabase || !navigator.onLine) return false;
  try {
    const cl = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const r = await Promise.race([cl.from('nat_settings').select('*').eq('id', 1).maybeSingle(), new Promise(res => setTimeout(() => res(null), 4000))]);
    if (r && r.data) { const old = localStorage.getItem('nataiji_cfg'), nw = JSON.stringify(r.data); localStorage.setItem('nataiji_cfg', nw); applyCfg(r.data); return old !== nw; }
  } catch (e) {}
  return false;
}

/* ---------- المسارات ---------- */
const routes = {
  '': pageHome, new: pageNew, c: pageClass, e: pageExam, subj: pageSubjects, g: pageGrades, gs: pageStudentGrades, r: pageResults, card: pageCard, buy: pageBuy, issue: pageIssue, admin: pageAdmin,
  activate: async t => { await activate(t); }
};
function route() {
  const p = location.hash.replace(/^#\/?/, '').split('/'); window.scrollTo(0, 0);
  try { (routes[p[0]] || pageHome)(...p.slice(1)); } catch (e) { console.error(e); app.innerHTML = `<div class="notice n-warn">حدث خطأ: ${esc(e.message || e)}</div><a class="btn" href="#/">الرئيسية</a>`; }
}
window.addEventListener('hashchange', route);
window.NAT = { signToken, verifyToken, calc, deviceId, DB: () => DB };
(async () => {
  try { applyCfg(JSON.parse(localStorage.getItem('nataiji_cfg') || 'null')); } catch (e) {}
  await loadAssets(); await refreshLicense(); route();
  if (!DB.tour && !/activate|admin|issue/.test(location.hash)) showTour();
  /* إعادة رسم الصفحة بعد تحديث الإعدادات أو التفعيل، دون مسح ما يكتبه المستخدم أو الصورة التي اختارها */
  const safeRoute = () => {
    if (!/^#?\/?(buy)?$/.test(location.hash)) return;
    const rf = $('#rf'), ae = document.activeElement;
    if ((rf && rf.files && rf.files.length) || (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) { refreshLicense(); return; }
    route();
  };
  claimLicense(true).then(ok => { if (ok) safeRoute(); });
  loadRemote().then(async ch => { if (ch) { await refreshLicense(); safeRoute(); } }).catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
