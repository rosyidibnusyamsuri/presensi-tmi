/* Presensi Guru TMI Hidayatunnajah — frontend (tanpa framework, tanpa build) */
(() => {
'use strict';
const CFG = window.APP_CONFIG || {};
const TZ = 'Asia/Jakarta';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
};
const jget = (k, d) => { try { return JSON.parse(LS.get(k)) ?? d; } catch (e) { return d; } };

/* ---------- deteksi perangkat ---------- */
const UA = navigator.userAgent || '';
const IS_IOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /Android/i.test(UA);
const STANDALONE = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|BytedanceWebview|Snapchat|Messenger|GSA\/|Twitter|LinkedInApp/i.test(UA);
const deviceLabel = () => `${IS_IOS ? 'iPhone/iPad' : IS_ANDROID ? 'Android' : 'Desktop'} ${STANDALONE ? 'app' : 'browser'} | ${UA.slice(0, 70)}`;

/* ---------- state ---------- */
const S = {
  token: LS.get('tk') || '', user: jget('usr', null), cfg: jget('cfg', null), offset: 0, today: null,
  view: 'boot', tab: 'home', guruList: jget('gl', []), chosen: null, q: '',
  riw: { bulan: '', list: null, loading: false },
  adm: { sub: 'hari', tgl: '', dash: null, dashTab: 'sudah', cari: '', log: null, logF: null, rekap: null, rekapF: null, guru: null, gcari: '', cfg: null, loading: false },
  ab: null
};

/* ---------- ikon ---------- */
const ic = (d, extra = '') => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  home: ic('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
  clock: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
  shield: ic('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
  check: ic('<path d="M5 12l5 5L20 7"/>'),
  cam: ic('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  pin: ic('<path d="M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
  x: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
  info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>')
};

/* ---------- util ---------- */
const nowMs = () => Date.now() + S.offset;
const fmtTgl = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: TZ });                       // yyyy-MM-dd
const fmtJam = (ms, s = true) => new Date(ms).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: s ? '2-digit' : undefined, hour12: false });
const fmtHari = ms => new Date(ms).toLocaleDateString('id-ID', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const tglIndo = t => { const d = new Date(t + 'T12:00:00+07:00'); return d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }); };
const menitSekarang = () => { const [h, m] = fmtJam(nowMs(), false).split(':').map(Number); return h * 60 + m; };
const hm = s => { const p = String(s).split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); };
const inisial = n => String(n || '?').replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const awalBulan = () => fmtTgl(nowMs()).slice(0, 8) + '01';
const KEG = ['Bimbel', 'Ekskul'];     // kegiatan tanpa jam pelajaran: cukup nama kegiatan
const masukJ = j => j === 'Hadir' || KEG.includes(j);
const durasi = m => { m = Math.round(Number(m) || 0); return m >= 60 ? `${Math.floor(m / 60)} j ${m % 60} m` : `${m} m`; };
const JN = { Hadir: 'Masuk', Bimbel: 'Bimbel', Ekskul: 'Ekskul', Pulang: 'Pulang', Izin: 'Izin', Sakit: 'Sakit', 'Tugas Luar': 'Tugas Luar' };
const lbl = j => JN[j] || j;
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const namaHari = t => HARI[new Date(t + 'T05:00:00Z').getUTCDay()];
const tglId = t => t.split('-').reverse().join('-');
function ringkasEntri(x) {
  if (x.jenis === 'Hadir') return `Masuk jam ke-${x.jam_ke}`;
  if (KEG.includes(x.jenis)) return `${x.jenis}: ${x.keterangan}`;
  if (x.jenis === 'Pulang') return 'Pulang';
  return x.jenis + (x.keterangan ? ': ' + x.keterangan : '');
}
function grupHari(list) {
  const m = {}; list.forEach(x => (m[x.tanggal] = m[x.tanggal] || []).push(x));
  return Object.keys(m).sort().reverse().map(t => ({ t, items: m[t].sort((a, b) => a.jam < b.jam ? -1 : 1) }));
}
const adaMasukHari = () => (S.today || []).some(x => masukJ(x.jenis));
const pulangHari = () => (S.today || []).filter(x => x.jenis === 'Pulang').slice(-1)[0];
// pulang dibuka bila ada masuk setelah pulang terakhir (atau belum pernah pulang)
function bisaPulang() {
  let m = '', p = '';
  (S.today || []).forEach(x => { if (masukJ(x.jenis) && x.jam > m) m = x.jam; if (x.jenis === 'Pulang' && x.jam > p) p = x.jam; });
  return !!m && (!p || m > p);
}
function fitNames() {   // kecilkan huruf supaya nama muat satu baris selebar layar
  document.querySelectorAll('.fit').forEach(el => {
    el.style.fontSize = ''; let fs = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && fs > 10) { fs -= 0.5; el.style.fontSize = fs + 'px'; }
  });
}
function loadXLSX() {
  if (window.XLSX) return Promise.resolve();
  return new Promise((res, rej) => { const el = document.createElement('script'); el.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; el.onload = res; el.onerror = () => rej({ message: 'Gagal memuat pustaka Excel. Cek internet.' }); document.head.appendChild(el); });
}

let toastT;
function toast(msg, ms = 3200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}
function toastTutup() { const t = $('#toast'); if (t) t.classList.remove('on'); clearTimeout(toastT); }
function busy(btn, on, txt) {
  if (!btn) return;
  if (on) { btn.dataset.h = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spin"></span> ${esc(txt || 'Memproses…')}`; }
  else { btn.disabled = false; if (btn.dataset.h != null) btn.innerHTML = btn.dataset.h; }
}

/* ---------- API ---------- */
async function api(action, data = {}, opts = {}) {
  if (!CFG.API_URL || /^GANTI/.test(CFG.API_URL)) throw { message: 'Alamat server belum diisi. Edit file config.js (API_URL).', code: 'CONFIG' };
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), opts.timeout || 45000);
  let res;
  try {
    res = await fetch(CFG.API_URL, {
      method: 'POST', redirect: 'follow', signal: ctrl.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },      // text/plain → tanpa preflight CORS
      body: JSON.stringify(Object.assign({ action, token: S.token }, data))
    });
  } catch (e) {
    throw { message: e.name === 'AbortError' ? 'Server lambat merespons. Periksa sinyal lalu coba lagi.' : 'Tidak ada koneksi internet.', code: 'NET' };
  } finally { clearTimeout(to); }
  let j;
  try { j = await res.json(); } catch (e) { throw { message: 'Respons server tidak terbaca. Pastikan URL Web App benar dan akses "Anyone".', code: 'RESP' }; }
  if (!j.ok) {
    if (j.code === 'AUTH' && S.token) { keluarLokal('Sesi berakhir, silakan masuk lagi.'); }
    throw { message: j.error || 'Gagal.', code: j.code };
  }
  return j;
}

/* ---------- sesi ---------- */
function terapkanSesi(r, simpanToken) {
  if (simpanToken) { S.token = r.token; LS.set('tk', r.token); }
  S.user = r.user; S.cfg = r.config; S.today = r.hari_ini || [];
  if (r.waktu) S.offset = r.waktu - Date.now();
  LS.set('usr', JSON.stringify(r.user)); LS.set('cfg', JSON.stringify(r.config));
  setTimeout(syncAvatar, 0);
}
async function syncAvatar() {
  const u = S.user; if (!u || !S.token) return;
  if (!u.foto_ver) { LS.del('av:' + u.id); LS.del('avv:' + u.id); return; }
  if (LS.get('avv:' + u.id) === u.foto_ver && LS.get('av:' + u.id)) return;
  try {
    const r = await api('profilFoto');
    if (r.foto) { LS.set('av:' + u.id, r.foto); LS.set('avv:' + u.id, r.ver); if (S.view === 'main' && !S.ab && !$('#modal')) render(); }
  } catch (e) { /* diam */ }
}
function keluarLokal(msg) {
  S.token = ''; S.user = null; S.view = 'login'; S.tab = 'home'; S.today = []; S.ab = null;
  LS.del('tk'); LS.del('usr');
  render(); if (msg) toast(msg);
}

/* ---------- lokasi ---------- */
function ambilLokasi(onUpdate, cek) {
  // Strategi untuk di dalam gedung: jalankan GPS presisi DAN lokasi jaringan (Wi-Fi/seluler) bersamaan,
  // pakai fix mana pun yang sudah memenuhi syarat; terakhir coba lokasi tersimpan (maks 10 menit).
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject({ code: 0 });
    let best = null, valid = null, lastErr = null, done = false, last = false;
    const t0 = Date.now(), G = navigator.geolocation;
    const take = p => {
      if (!p || !p.coords) return;
      if (!best || p.coords.accuracy < best.coords.accuracy) best = p;
      if (cek && cek(p.coords) && (!valid || p.coords.accuracy < valid.coords.accuracy)) valid = p;
      onUpdate && best && onUpdate(best.coords.accuracy);
      cekSelesai();
    };
    const cekSelesai = () => {
      if (!best) return; const el = Date.now() - t0;
      if (best.coords.accuracy <= 25 || (valid && el >= 1500) || el >= 12000) fin();
    };
    const fin = err => {
      if (done) return; done = true; clearInterval(iv); G.clearWatch(wid);
      const pick = valid || best;
      pick ? resolve({ lat: pick.coords.latitude, lng: pick.coords.longitude, acc: pick.coords.accuracy }) : reject(err || lastErr || { code: 3 });
    };
    const bad = e => { lastErr = (lastErr && lastErr.code === 1) ? lastErr : e; if (e && e.code === 1) fin(e); };
    const wid = G.watchPosition(take, bad, { enableHighAccuracy: true, maximumAge: 0, timeout: 40000 });
    G.getCurrentPosition(take, bad, { enableHighAccuracy: false, maximumAge: 120000, timeout: 15000 });   // lokasi jaringan: cepat di dalam gedung
    const iv = setInterval(() => {
      const el = Date.now() - t0;
      if (!best && !last && el >= 16000) { last = true; G.getCurrentPosition(take, bad, { enableHighAccuracy: false, maximumAge: 600000, timeout: 10000 }); }
      cekSelesai(); if (el >= 40000) fin();
    }, 300);
  });
}
function jarakM(a, b, c, d) {
  const R = 6371000, t = x => x * Math.PI / 180, dl = t(c - a), dg = t(d - b);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(dg / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function panduanLokasi(code) {
  const ios = `<ol><li>Buka <b>Pengaturan → Privasi &amp; Keamanan → Layanan Lokasi</b>, pastikan aktif.</li>
    <li>Pada daftar, ketuk <b>Situs Web Safari</b> (atau <b>Safari</b>) → pilih <b>Saat Menggunakan App</b> dan aktifkan <b>Lokasi Tepat</b>.</li>
    <li>Di Safari: ketuk ikon <b>aA</b> di kolom alamat → <b>Pengaturan Situs Web</b> → <b>Lokasi</b> → <b>Izinkan</b>.</li>
    <li>Muat ulang halaman (atau tutup lalu buka lagi aplikasinya), lalu ketuk <b>Cek ulang</b>.</li></ol>`;
  const and = `<ol><li>Ketuk <b>titik tiga (⋮)</b> di kanan atas → <b>Setelan</b> → <b>Setelan situs</b> → <b>Lokasi</b>. Cari situs ini lalu pilih <b>Izinkan</b> (jika ada di daftar <b>Diblokir</b>, ketuk lalu ubah ke Izinkan).</li>
    <li>Jika halaman dibuka dari WhatsApp: ketuk ⋮ → <b>Buka di Chrome</b>, lalu ulangi langkah di atas.</li>
    <li>Pastikan <b>Lokasi/GPS</b> di panel notifikasi menyala dan <b>Lokasi tepat</b> aktif untuk Chrome.</li><li>Muat ulang halaman lalu ketuk <b>Cek ulang</b>.</li></ol>`;
  const pc = `<ol><li>Klik ikon gembok/pengaturan di kolom alamat → izinkan <b>Lokasi</b>.</li><li>Muat ulang halaman.</li></ol>`;
  const cara = IS_IOS ? ios : IS_ANDROID ? and : pc;
  if (code === 1) return `<b>Izin lokasi ditolak.</b>${cara}`;
  if (code === 2) return `<b>Lokasi tidak tersedia.</b> Nyalakan GPS/Layanan Lokasi dan <b>Wi-Fi</b> (tidak harus tersambung), lalu cek ulang. Jika masih gagal, geser ke dekat pintu atau jendela.`;
  if (code === 3) return `<b>Sinyal GPS belum didapat.</b> Di dalam ruangan: nyalakan <b>Wi-Fi</b> (tidak harus tersambung) dan <b>Mode lokasi akurasi tinggi</b>, geser ke dekat pintu atau jendela, lalu tekan Cek ulang.${IS_IOS ? ' Pastikan <b>Lokasi Tepat</b> aktif untuk Safari.' : ''}`;
  return `<b>Browser ini tidak mendukung lokasi.</b> Buka dengan Safari (iPhone) atau Chrome (Android).`;
}
function peringatanBrowser() {
  if (!IN_APP) return '';
  return `<div class="alert warn mt"><b>Anda membuka lewat aplikasi lain (WhatsApp/Instagram/dll).</b> Browser bawaan aplikasi tersebut sering memblokir lokasi dan kamera.
    Buka tautan ini di <b>${IS_IOS ? 'Safari' : 'Chrome'}</b>: ketuk menu ⋯ → <i>Buka di browser</i>, atau
    <button class="btn sm soft" data-act="salin" style="margin-top:6px">Salin tautan</button></div>`;
}

/* ---------- kamera selfie dalam aplikasi (sudut lebar) ---------- */
let KAM = null, KAM_BUSY = false;
const tunggu = ms => new Promise(r => setTimeout(r, ms));

/** Membuka kamera depan. Mencoba tiga susunan syarat (dari yang terbaik ke yang paling longgar) dan berhenti menunggu setelah 20 detik. */
async function bukaStream() {
  const tries = [
    { audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } },
    { audio: false, video: { facingMode: 'user' } },
    { audio: false, video: true }
  ];
  let last = null;
  for (const c of tries) {
    let batal = false;
    try {
      const p = navigator.mediaDevices.getUserMedia(c);
      return await new Promise((res, rej) => {
        const t = setTimeout(() => { batal = true; rej({ name: 'Timeout', message: 'kamera tidak merespons 20 detik' }); }, 20000);
        p.then(st => { clearTimeout(t); if (batal) st.getTracks().forEach(x => x.stop()); else res(st); }, e => { clearTimeout(t); rej(e); });
      });
    } catch (e) {
      last = e; const n = e && e.name;
      if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError' || n === 'Timeout') break;   // mencoba lagi tidak akan membantu
    }
  }
  throw last || { name: 'Unknown' };
}

/** Mengubah galat kamera menjadi pesan dan langkah perbaikan yang bisa dipahami guru. */
function infoKamera(e) {
  const n = (e && e.name) || '';
  if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError') {
    return { kode: 'IZIN', judul: 'Izin kamera ditolak untuk situs ini.', langkah: IS_IOS
      ? `<ol><li>Ketuk ikon <b>aA</b> di kolom alamat → <b>Pengaturan Situs Web</b> → <b>Kamera</b> → <b>Izinkan</b>.</li><li>Atau buka <b>Pengaturan → Safari → Kamera</b> → pilih <b>Tanya</b> atau <b>Izinkan</b>.</li><li>Muat ulang halaman, lalu ketuk <b>Ambil selfie</b>.</li></ol>`
      : `<ol><li>Ketuk <b>titik tiga (⋮)</b> di kanan atas → <b>Setelan</b> → <b>Setelan situs</b> → <b>Kamera</b>. Cari situs ini lalu pilih <b>Izinkan</b>.</li><li>Jika halaman dibuka dari WhatsApp: ketuk ⋮ → <b>Buka di Chrome</b> dulu.</li><li>Muat ulang halaman, lalu ketuk <b>Ambil selfie</b>.</li></ol>` };
  }
  if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') return { kode: 'DIPAKAI', judul: 'Kamera tidak bisa dibuka.', langkah: 'Kamera mungkin sedang dipakai aplikasi lain (kamera, video call, WhatsApp). Tutup aplikasi itu lalu coba lagi.' };
  if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') return { kode: 'TIDAKADA', judul: 'Kamera depan tidak ditemukan.', langkah: 'Coba tombol <b>Kamera bawaan HP</b> di bawah.' };
  if (n === 'Timeout') return { kode: 'LAMBAT', judul: 'Kamera tidak merespons.', langkah: 'Tunggu sebentar lalu coba lagi, atau pakai tombol <b>Kamera bawaan HP</b> di bawah.' };
  return { kode: 'LAIN', judul: 'Kamera langsung tidak bisa dipakai di sini.', langkah: 'Pakai tombol <b>Kamera bawaan HP</b> di bawah.' };
}

/** Catat galat ke sheet "Galat" (tanpa menunggu, tanpa mengganggu guru) supaya admin tahu penyebabnya di tiap HP. */
function lapor(jenis, kode, detail) {
  try {
    if (!S.token) return;
    api('lapor', { jenis, kode, detail: String(detail || '').slice(0, 280), perangkat: deviceLabel(), versi: CFG.VERSI }, { timeout: 15000 }).catch(() => {});
  } catch (e) { /* abaikan */ }
}

function kameraGagal(e) {
  kameraTutup();
  const i = infoKamera(e);
  if (S.ab) { S.ab.camErr = i; renderAbsen(); }
  lapor('kamera', i.kode, ((e && e.name) || '') + ': ' + ((e && e.message) || ''));
}

async function bukaKamera() {
  if (KAM_BUSY || KAM) return;
  if (S.ab) S.ab.camErr = null;
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return kameraGagal({ name: 'Unsupported', message: 'getUserMedia tidak ada' });
  KAM_BUSY = true; toast('Membuka kamera…', 1500);
  try {
    const st = await bukaStream();
    const tr = st.getVideoTracks()[0]; let zoom = null;
    try { const cp = tr.getCapabilities ? tr.getCapabilities() : {}; if (cp.zoom && cp.zoom.max > cp.zoom.min) zoom = cp.zoom; } catch (e) { /* tidak didukung */ }
    KAM = { st, tr, zoom };
    const m = document.createElement('div'); m.id = 'kam'; m.className = 'kam';
    m.innerHTML = `<video id="kamv" autoplay playsinline muted></video>
      <div class="kamui">${zoom ? `<div class="kamz"><span>Lebar</span><input id="kamz" type="range" min="${zoom.min}" max="${zoom.max}" step="${zoom.step || 0.1}" value="${zoom.min}"><span>Dekat</span></div>` : ''}
        <div class="row"><button class="btn ghost grow" data-act="kameraTutup">Batal</button><button class="btn grow" data-act="kameraAmbil">Ambil foto</button></div>
        <button class="btn sm ghost block mt" data-act="kameraBawaan">Pakai kamera bawaan HP</button></div>`;
    document.body.appendChild(m);
    const v = $('#kamv'); v.srcObject = st; v.play().catch(() => {});
    if (zoom) { tr.applyConstraints({ advanced: [{ zoom: zoom.min }] }).catch(() => {}); $('#kamz').addEventListener('input', e => tr.applyConstraints({ advanced: [{ zoom: Number(e.target.value) }] }).catch(() => {})); }
  } catch (e) { toastTutup(); kameraGagal(e); } finally { KAM_BUSY = false; toastTutup(); }
}
function kameraTutup() { if (KAM) { KAM.st.getTracks().forEach(t => t.stop()); KAM = null; } const m = $('#kam'); if (m) m.remove(); }

/** Foto sudah didapat (dari kamera dalam aplikasi atau kamera bawaan HP): kompres lalu simpan di data presensi. */
async function terimaFoto(fileOrBlob) {
  const a = S.ab; if (!a) return;
  try {
    a.foto = await kompres(fileOrBlob, Number(S.cfg && S.cfg.selfie_px) || 960, Number(S.cfg && S.cfg.selfie_kualitas) || 0.7);
    a.err = ''; a.camErr = null; a.fotoErr = null; a.lewati = false;
  } catch (er) {
    a.fotoErr = { judul: 'Foto tidak bisa diproses.', langkah: er.message || 'Coba ambil ulang atau pakai tombol <b>Kamera bawaan HP</b>.' };
    lapor('foto', 'PROSES', (er && er.detail) || (er && er.message));
  }
  renderAbsen();
}
async function kameraAmbil() {
  const v = $('#kamv'); if (!v || !v.videoWidth) return toast('Kamera belum siap, tunggu sebentar.');
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); kameraTutup();
  if (!blob) { if (S.ab) S.ab.fotoErr = { judul: 'Foto gagal diambil.', langkah: 'Ketuk <b>Ambil selfie</b> lagi atau pakai <b>Kamera bawaan HP</b>.' }; return renderAbsen(); }
  await terimaFoto(blob);
}

/* ---------- foto ---------- */
async function kompres(file, max = 640, q = 0.6) {
  let src = null, url = '', sw = 0, sh = 0;
  try {
    // createImageBitmap mengecilkan saat dekode, jadi foto 12-50 MP dari kamera bawaan tidak menghabiskan memori HP
    if (window.createImageBitmap) {
      try { src = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: max, resizeQuality: 'medium' }); } catch (e) { src = null; }
    }
    if (src) { sw = src.width; sh = src.height; }
    else {
      url = URL.createObjectURL(file);
      src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej({ message: 'Foto tidak bisa dibaca.' }); i.src = url; });
      sw = src.naturalWidth; sh = src.naturalHeight;
    }
    if (!sw || !sh) throw { message: 'Foto kosong.' };
    const sc = Math.min(1, max / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * sc)), h = Math.max(1, Math.round(sh * sc));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0, w, h);
    const cap = `${fmtTgl(nowMs())} ${fmtJam(nowMs())}`;
    x.font = `600 ${Math.max(12, Math.round(w / 32))}px system-ui,sans-serif`;
    const pad = 6, tw = x.measureText(cap).width;
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, h - (Math.round(w / 32) + pad * 2), tw + pad * 2, Math.round(w / 32) + pad * 2);
    x.fillStyle = '#fff'; x.textBaseline = 'bottom'; x.fillText(cap, pad, h - pad);
    const out = c.toDataURL('image/jpeg', q);
    if (!out || out.indexOf('data:image/jpeg') !== 0 || out.length < 1500) throw { message: 'Hasil foto kosong.' };
    return out;
  } catch (e) {
    throw { message: 'Foto tidak bisa diproses di HP ini. Ketuk <b>Ambil selfie</b> lagi atau pakai tombol <b>Kamera bawaan HP</b>.', detail: (e && e.message) || String(e) };
  } finally { if (url) URL.revokeObjectURL(url); if (src && src.close) src.close(); }
}

async function kompresKotak(file, size = 256, q = 0.78) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej({ message: 'Foto tidak bisa dibaca.' }); i.src = url; });
    const m = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - m) / 2, sy = (img.naturalHeight - m) / 2;
    const c = document.createElement('canvas'); c.width = c.height = size;
    c.getContext('2d').drawImage(img, sx, sy, m, m, 0, 0, size, size);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}
async function simpanProfil(file) {
  toast('Mengunggah foto profil…');
  try {
    const d = await kompresKotak(file);
    const r = await api('simpanProfilFoto', { foto: d });
    LS.set('av:' + S.user.id, d); LS.set('avv:' + S.user.id, r.ver); S.user.foto_ver = r.ver;
    LS.set('usr', JSON.stringify(S.user)); render(); toast('Foto profil diperbarui ✓');
  } catch (e) { toast(e.message || 'Gagal mengunggah foto.', 4500); }
}

/* ======================================================================
   TAMPILAN: LOGIN
   ====================================================================== */
function viewLogin() {
  const c = S.chosen;
  $('#app').innerHTML = `<div class="login">
    <div class="brand"><img src="logo.png" alt="Logo Hidayatunnajah" width="96" height="96"><h1>Presensi Guru</h1><p class="muted">${esc(CFG.INSTANSI || (S.cfg && S.cfg.nama_instansi) || "TMI An-Najah")}</p></div>
    ${peringatanBrowser()}
    <div class="card mt">
      ${c ? `<div class="chosen"><div><b>${esc(c.nama)}</b><div class="small muted">${esc(c.jabatan)}</div></div><button class="btn sm ghost" data-act="ganti">Ganti</button></div>
        <label class="field"><span>PIN / kata sandi</span><input id="pin" class="inp" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="20" placeholder="PIN Anda"></label>
        <button class="btn block mt" data-act="login">Masuk</button>
        <p class="small muted center mt">Setelah masuk, Anda tetap login di perangkat ini.</p>`
      : `<label class="field" style="margin-top:0"><span>Cari nama Anda</span><input id="q" class="inp" type="search" autocomplete="off" placeholder="Ketik sebagian nama…" value="${esc(S.q)}"></label>
        <div id="hasil"></div>
        ${S.guruList.length ? '' : (S.listErr ? `<div class="alert bad mt"><b>Tidak bisa memuat daftar nama.</b><br>${esc(S.listErr)}<br><button class="btn sm soft" style="margin-top:8px" data-act="muatUlang">Coba lagi</button></div>` : '<p class="small muted mt">Memuat daftar nama…</p>')}`}
    </div>
    <p class="small center mt2">${c ? '' : '<a href="#" data-act="cariAdmin">Masuk sebagai Admin</a><br>'}<span class="muted">Lupa PIN? Hubungi admin presensi.</span></p>
  </div>`;
  if (!c) { renderHasil(); setTimeout(() => $('#q') && !IS_IOS && $('#q').focus(), 50); } else setTimeout(() => $('#pin') && $('#pin').focus(), 50);
}
function renderHasil() {
  const el = $('#hasil'); if (!el) return;
  const q = S.q.trim().toLowerCase();
  if (!q) { el.innerHTML = ''; return; }
  const m = S.guruList.filter(g => g.nama.toLowerCase().includes(q)).slice(0, 10);
  el.innerHTML = m.length ? `<div class="hasil">${m.map(g => `<button data-act="pilih" data-id="${esc(g.id)}">${esc(g.nama)}<small>${esc(g.jabatan)}</small></button>`).join('')}</div>`
    : '<p class="small muted mt">Nama tidak ditemukan. Cek ejaan atau hubungi admin.</p>';
}
async function muatGuruList() {
  S.listErr = ''; try { const r = await api('guruList'); S.guruList = r.guru; LS.set('gl', JSON.stringify(r.guru)); if (S.view === 'login' && !S.chosen) viewLogin(); } catch (e) { S.listErr = e.message; if (S.view === 'login' && !S.chosen && !S.guruList.length) viewLogin(); }
}
async function doLogin(btn) {
  const pin = ($('#pin').value || '').trim();
  if (!S.chosen) return toast('Pilih nama Anda dulu.');
  if (!pin) return toast('Isi PIN Anda.');
  busy(btn, true, 'Memeriksa…');
  try {
    const r = await api('login', { guru_id: S.chosen.id, pin, perangkat: deviceLabel() });
    LS.set('last', JSON.stringify(S.chosen));
    terapkanSesi(r, true);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    S.view = 'main'; S.tab = 'home'; render();
  } catch (e) { busy(btn, false); toast(e.message, 4500); const p = $('#pin'); if (p) { p.value = ''; p.focus(); } }
}

/* ======================================================================
   KERANGKA UTAMA
   ====================================================================== */
function render() {
  if (S.view === 'login') return viewLogin();
  if (S.view !== 'main' || !S.user) return;
  const u = S.user, adm = u.role === 'admin' || u.role === 'pimpinan';
  const tabs = [['home', 'Beranda', ICON.home], ['riwayat', 'Riwayat', ICON.clock]];
  if (adm) tabs.push(['admin', 'Admin', ICON.shield]);
  tabs.push(['akun', 'Akun', ICON.user]);
  const wide = S.tab === 'admin';
  $('#app').innerHTML = `<div class="shell ${wide ? 'wide' : ''}" id="shell">${tabHtml()}</div>
    <nav class="nav ${wide ? 'wide' : ''}"><div>${tabs.map(t => `<button class="${S.tab === t[0] ? 'on' : ''}" data-act="tab" data-t="${t[0]}">${t[2]}${t[1]}</button>`).join('')}</div></nav>`;
  afterTab(); fitNames();
}
function tabHtml() {
  switch (S.tab) {
    case 'riwayat': return htmlRiwayat();
    case 'akun': return htmlAkun();
    case 'admin': return htmlAdmin();
    default: return htmlHome();
  }
}
function afterTab() {
  if (S.tab === 'home') tickClock();
  if (S.tab === 'riwayat' && !S.riw.list && !S.riw.loading) muatRiwayat();
  if (S.tab === 'admin') afterAdmin();
}
const avatarSrc = () => (S.user && LS.get('av:' + S.user.id)) || 'logo.png';
function header(sub) {
  const u = S.user;
  return `<div class="top"><div class="row"><img class="lg" src="${avatarSrc()}" alt=""><div class="grow"><h1 class="fit">${esc(u.nama)}</h1><p>${esc(sub || u.jabatan)}</p></div></div><div class="gold-line"></div></div>`;
}

/* ---------- Beranda ---------- */
function htmlHome() {
  const list = S.today || [], cfg = S.cfg;
  const adaMasuk = list.some(x => masukJ(x.jenis));
  let status;
  if (list.length) {
    status = `<div class="status"><div class="ico">${ICON.check}</div><div class="grow"><b style="font-size:1.1rem">Presensi hari ini</b><div class="muted small">${list.length} catatan tersimpan</div></div></div>
      <div class="list tl">${list.map(x => `<div><div class="grow"><b>${esc(ringkasEntri(x))}</b>${x.jarak !== '' && x.jarak != null ? `<div class="small muted">${esc(x.jarak)} m dari titik</div>` : ''}</div>
        <div style="text-align:right"><div class="mono"><b>${esc(x.jam)}</b></div>${pillJenis(x)}</div></div>`).join('')}</div>`;
  } else {
    status = `<div class="status idle"><div class="ico">${ICON.clock}</div><div class="grow"><b style="font-size:1.1rem">Belum presensi hari ini</b><div class="muted small">Tekan Masuk saat mulai mengajar.</div></div></div>`;
  }
  const tombol = `<div class="row mt"><button class="btn grow" data-act="mulaiAbsen" data-j="Hadir">${ICON.pin} ${adaMasuk ? 'Masuk lagi' : 'Masuk'}</button>${bisaPulang() ? '<button class="btn grow gold" data-act="mulaiAbsen" data-j="Pulang">Pulang</button>' : pulangHari() ? `<button class="btn grow gold" disabled>Sudah pulang ${esc(pulangHari().jam)}</button>` : '<button class="btn grow gold" disabled title="Presensi masuk dulu">Pulang</button>'}</div>
    ${!adaMasuk ? '<p class="small muted" style="margin:6px 0 0">Tombol Pulang aktif setelah Anda presensi masuk.</p>' : pulangHari() && !bisaPulang() ? '<p class="small muted" style="margin:6px 0 0">Jika mengajar lagi (jam ke-8/9, bimbel, atau ekskul), tekan Masuk lagi; Pulang aktif kembali setelahnya.</p>' : ''}
    <div class="row mt"><button class="btn grow ghost" data-act="mulaiAbsen" data-j="Bimbel">Masuk bimbel</button><button class="btn grow ghost" data-act="mulaiAbsen" data-j="Ekskul">Masuk ekskul</button></div>
    <div class="row mt"><button class="btn grow ghost" data-act="mulaiAbsen" data-j="Izin">Izin / Sakit / Tugas luar</button></div>`;
  const geser = Math.abs(S.offset) > 120000 ? `<div class="alert warn mt"><b>Jam HP Anda tidak sesuai</b> (selisih ${Math.round(Math.abs(S.offset) / 60000)} menit). Presensi memakai jam server, bukan jam HP.</div>` : '';
  const pasang = (IS_IOS && !STANDALONE && !LS.get('hidepasang')) ? `<div class="alert mt"><b>Agar tetap login di iPhone:</b> ketuk tombol Bagikan <b>⬆︎</b> di Safari → <b>Tambah ke Layar Utama</b>, lalu buka aplikasi dari ikon itu.
    <div style="margin-top:8px"><button class="btn sm soft" data-act="tutupPasang">Mengerti</button></div></div>` : '';
  return `${header()}<div class="pull"><div class="card">
      <div class="clock mono" id="clk">--:--:--</div><div class="muted" id="tgl">${esc(fmtHari(nowMs()))}</div></div>
      <div class="card">${status}${tombol}</div>${geser}${pasang}${peringatanBrowser()}</div>
      <div class="page"><p class="small muted center">${esc(cfg ? cfg.nama_instansi : '')} · v${esc(CFG.VERSI)}</p></div>`;
}
let clkIv;
function tickClock() {
  clearInterval(clkIv);
  const f = () => { const a = $('#clk'); if (!a) return clearInterval(clkIv); a.textContent = fmtJam(nowMs()); const b = $('#tgl'); if (b) b.textContent = fmtHari(nowMs()); };
  f(); clkIv = setInterval(f, 1000);
}

/* ---------- Riwayat ---------- */
function htmlRiwayat() {
  const r = S.riw; if (!r.bulan) r.bulan = fmtTgl(nowMs()).slice(0, 7);
  let body = '<p class="muted center mt2"><span class="spin"></span></p>';
  if (r.list) {
    const hari = new Set(r.list.filter(x => masukJ(x.jenis)).map(x => x.tanggal)).size;
    const sesi = r.list.filter(x => x.jenis === 'Hadir').length, tl = r.list.filter(x => x.status === 'Terlambat').length, tlm = r.list.filter(x => x.status === 'Terlambat').reduce((a, x) => a + (Number(x.telat_menit) || 0), 0);
    const lain = new Set(r.list.filter(x => ['Izin', 'Sakit', 'Tugas Luar'].includes(x.jenis)).map(x => x.tanggal + x.jenis)).size;
    body = `<div class="stats four"><div class="stat g"><b>${hari}</b><span>Hari hadir</span></div><div class="stat"><b>${sesi}</b><span>Sesi masuk</span></div><div class="stat w"><b>${tl}×</b><span>Terlambat · ${durasi(tlm)}</span></div><div class="stat i"><b>${lain}</b><span>Izin/Sakit/TL</span></div></div>
      ${r.list.length ? '<button class="btn block gold mt" data-act="unduhRiwayat">Unduh laporan bulan ini (Excel)</button>' : ''}
      ${grupHari(r.list).map(g => `<div class="card mt"><b>${esc(tglIndo(g.t))}</b><div class="list tl">${g.items.map(x => `<div><div class="mono jam"><b>${esc(x.jam)}</b></div>
        <div class="grow"><div>${esc(ringkasEntri(x))}</div>${x.jarak !== '' && x.jarak != null ? `<div class="small muted">${esc(x.jarak)} m dari titik</div>` : ''}</div>${pillJenis(x)}</div>`).join('')}</div></div>`).join('')}
      ${r.list.length ? '' : '<p class="muted center mt2">Belum ada data bulan ini.</p>'}`;
  }
  return `${header('Laporan saya')}<div class="pull"><div class="card"><label class="field" style="margin:0"><span>Bulan</span><input class="inp" type="month" id="bln" value="${esc(r.bulan)}"></label></div></div><div class="page">${body}</div>`;
}
function pillJenis(x) {
  if (x.jenis === 'Hadir') return x.status === 'Terlambat' ? `<span class="pill warn">Terlambat ${esc(x.telat_menit)}m</span>` : '<span class="pill">Tepat waktu</span>';
  if (KEG.includes(x.jenis)) return `<span class="pill info">${esc(x.jenis)}</span>`;
  if (x.jenis === 'Pulang') return '<span class="pill gray">Pulang</span>';
  return `<span class="pill ${x.jenis === 'Sakit' ? 'bad' : 'info'}">${esc(x.jenis)}</span>`;
}
async function muatRiwayat() {
  S.riw.loading = true;
  try { const r = await api('riwayat', { bulan: S.riw.bulan }); S.riw.list = r.riwayat; }
  catch (e) { S.riw.list = []; toast(e.message); }
  S.riw.loading = false; if (S.tab === 'riwayat') { $('#shell').innerHTML = htmlRiwayat(); fitNames(); }
}
async function unduhRiwayat(btn) {
  busy(btn, true, 'Menyiapkan…');
  try {
    await loadXLSX();
    const rows = S.riw.list.slice().sort((a, b) => (a.tanggal + a.jam) < (b.tanggal + b.jam) ? -1 : 1)
      .map(x => [tglId(x.tanggal), namaHari(x.tanggal), lbl(x.jenis), x.jenis === 'Hadir' ? 'Jam ke-' + x.jam_ke : (x.keterangan || ''), x.jam, x.status === '-' ? '' : x.status, x.telat_menit || '', x.jarak === '' ? '' : x.jarak, x.akurasi === '' ? '' : x.akurasi]);
    const ws = XLSX.utils.aoa_to_sheet([['Tanggal', 'Hari', 'Jenis', 'Keterangan', 'Jam (HH:MM:SS)', 'Status', 'Terlambat (menit)', 'Jarak (m)', 'Akurasi GPS (m)'], ...rows]);
    ws['!cols'] = [{ wch: 12 }, { wch: 9 }, { wch: 11 }, { wch: 26 }, { wch: 15 }, { wch: 13 }, { wch: 16 }, { wch: 10 }, { wch: 15 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Laporan Saya');
    XLSX.writeFile(wb, `Laporan_Presensi_${S.user.nama.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 40)}_${S.riw.bulan}.xlsx`);
  } catch (e) { toast(e.message || 'Gagal membuat Excel.'); }
  busy(btn, false);
}

/* ---------- Akun ---------- */
function htmlAkun() {
  const u = S.user;
  return `${header('Akun')}<div class="pull"><div class="card">
    <div class="center"><img class="avbig" src="${avatarSrc()}" alt="Foto profil"><div><button class="btn sm soft" data-act="ubahFoto">Ubah foto profil</button></div>
    <input id="pfoto" type="file" accept="image/*" class="hide"></div>
    <dl class="kv"><dt>Nama</dt><dd>${esc(u.nama)}</dd><dt>Jabatan</dt><dd>${esc(u.jabatan)}</dd><dt>Peran</dt><dd>${esc(u.role)}</dd><dt>Mode</dt><dd>${STANDALONE ? 'Aplikasi (Layar Utama)' : 'Browser'}</dd></dl></div>
    <div class="card"><button class="btn block soft" data-act="gantiPin">Ganti PIN</button>
    <button class="btn block ghost mt" data-act="tesLokasi">Tes lokasi &amp; GPS</button><div id="teslok"></div>
    <button class="btn block ghost mt" data-act="tesKamera">Tes kamera &amp; selfie</button><div id="teskam"></div>
    <button class="btn block ghost mt" data-act="panduan">Cara pasang di layar utama</button>
    <button class="btn block danger mt" data-act="keluar">Keluar</button></div></div>
    <div class="page"><p class="small muted center">Versi ${esc(CFG.VERSI)} · ${esc(deviceLabel().split('|')[0])}</p></div>`;
}
function modal(html) {
  closeModal();
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal'; m.innerHTML = `<div>${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m) closeModal(); });
  document.body.appendChild(m);
}
function closeModal() { const m = $('#modal'); if (m) m.remove(); }
function modalPanduan() {
  modal(`<h2>Pasang di layar utama</h2><p class="muted small">Dengan cara ini aplikasi terbuka seperti aplikasi biasa dan login tidak hilang.</p>
    <h3 class="mt">iPhone (Safari)</h3><ol><li>Buka alamat presensi di <b>Safari</b> (bukan dari dalam WhatsApp).</li><li>Ketuk tombol <b>Bagikan ⬆︎</b> di bawah.</li><li>Pilih <b>Tambah ke Layar Utama</b> → <b>Tambah</b>.</li><li>Buka aplikasi dari ikon baru di layar utama.</li></ol>
    <h3 class="mt">Android (Chrome)</h3><ol><li>Buka alamat presensi di <b>Chrome</b>.</li><li>Ketuk menu <b>⋮</b> → <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</li></ol>
    <button class="btn block mt" data-act="closeModal">Tutup</button>`);
}
function modalPin() {
  modal(`<h2>Ganti PIN</h2><label class="field"><span>PIN lama</span><input id="pl" class="inp" type="password" maxlength="20" autocomplete="current-password" autocapitalize="off"></label>
    <label class="field"><span>PIN baru (minimal 4 karakter)</span><input id="pb" class="inp" type="password" maxlength="20" autocomplete="new-password" autocapitalize="off"></label>
    <label class="field"><span>Ulangi PIN baru</span><input id="pb2" class="inp" type="password" maxlength="20" autocomplete="new-password" autocapitalize="off"></label>
    <div class="row mt"><button class="btn ghost grow" data-act="closeModal">Batal</button><button class="btn grow" data-act="simpanPin">Simpan</button></div>`);
}
async function simpanPin(btn) {
  const l = $('#pl').value, b = $('#pb').value, b2 = $('#pb2').value;
  if (b.length < 4 || /\s/.test(b)) return toast('PIN baru minimal 4 karakter, tanpa spasi.');
  if (b !== b2) return toast('Ulangi PIN tidak sama.');
  busy(btn, true, 'Menyimpan…');
  try { await api('gantiPin', { pin_lama: l, pin_baru: b }); S.user.pin_diganti = true; closeModal(); toast('PIN berhasil diganti.'); }
  catch (e) { busy(btn, false); toast(e.message, 4000); }
}
async function tesKamera() {
  const el = $('#teskam'); if (!el) return;
  el.innerHTML = '<p class="small muted mt"><span class="spin"></span> Memeriksa kamera…</p>';
  let izin = '';
  try { if (navigator.permissions) izin = (await navigator.permissions.query({ name: 'camera' })).state; } catch (e) { /* tidak didukung */ }
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
    el.innerHTML = '<div class="alert warn mt">Browser ini tidak bisa membuka kamera langsung. Saat presensi, pakai tombol <b>Kamera bawaan HP</b>.</div>'; return;
  }
  try {
    const st = await bukaStream(); const tr = st.getVideoTracks()[0];
    const set = tr && tr.getSettings ? tr.getSettings() : {}; let zoom = 'tidak diketahui';
    try { const cp = tr.getCapabilities ? tr.getCapabilities() : {}; zoom = cp.zoom ? 'ada' : 'tidak ada'; } catch (e) { /* abaikan */ }
    st.getTracks().forEach(t => t.stop());
    el.innerHTML = `<div class="alert ok mt"><b>Kamera berfungsi</b><br>Resolusi ${set.width || '?'}×${set.height || '?'} · izin kamera: ${esc(izin || 'tidak diketahui')} · zoom lebar: ${zoom}</div>`;
  } catch (e) {
    const i = infoKamera(e);
    el.innerHTML = `<div class="alert bad mt"><b>${i.judul}</b><div class="small" style="margin-top:4px">${i.langkah}</div>Izin kamera: ${esc(izin || 'tidak diketahui')}</div>`;
    lapor('tes-kamera', i.kode, ((e && e.name) || '') + ': ' + ((e && e.message) || ''));
  }
}
async function tesLokasi(btn) {
  const el = $('#teslok'); el.innerHTML = '<p class="small muted mt"><span class="spin"></span> Mencari GPS…</p>';
  let izin = '';
  try { if (navigator.permissions) izin = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch (e) { /* iOS lama */ }
  try {
    const p = await ambilLokasi(a => { el.innerHTML = `<p class="small muted mt"><span class="spin"></span> Akurasi saat ini ±${Math.round(a)} m…</p>`; });
    const c = S.cfg, d = c ? Math.round(jarakM(p.lat, p.lng, c.lat, c.lng)) : '-';
    el.innerHTML = `<div class="alert ${c && d <= c.radius ? 'ok' : 'warn'} mt"><b>Lokasi terbaca</b><br>Akurasi ±${Math.round(p.acc)} m · jarak ke titik pesantren ${d} m${c ? ' (batas ' + c.radius + ' m)' : ''}<br>Izin lokasi: ${esc(izin || 'tidak diketahui')}<br>${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}</div>`;
  } catch (e) { el.innerHTML = `<div class="alert bad mt">${panduanLokasi(e.code)}<br>Izin lokasi: ${esc(izin || 'tidak diketahui')}</div>`; }
}

/* ======================================================================
   LAYAR PRESENSI
   ====================================================================== */
const PERLU_LOK = ['Hadir', 'Bimbel', 'Ekskul', 'Pulang'];
const SEG = ['Hadir', 'Bimbel', 'Ekskul', 'Pulang', 'Izin', 'Sakit', 'Tugas Luar'];
function perluFoto(j) { const c = S.cfg; return masukJ(j) ? c.selfie_wajib !== 'T' : (j === 'Pulang' ? c.selfie_pulang === 'Y' : false); }
function posValid(co) {
  const c = S.cfg, d = jarakM(co.latitude, co.longitude, c.lat, c.lng);
  return co.accuracy <= c.maks_akurasi && d <= c.radius + Math.min(co.accuracy, c.toleransi_lokasi || 0);
}
const lokOk = a => a.posState === 'ok' && a.pos.acc <= S.cfg.maks_akurasi && a.dist <= S.cfg.radius + Math.min(a.pos.acc, S.cfg.toleransi_lokasi || 0);
function siapAbsen() {
  const a = S.ab; if (!a || a.sending) return false;
  const j = a.jenis;
  if (PERLU_LOK.includes(j) && !lokOk(a)) return false;
  if (perluFoto(j) && !a.foto && !a.lewati) return false;
  if (j !== 'Hadir' && j !== 'Pulang' && !a.ket.trim()) return false;
  if (j === 'Pulang' && !bisaPulang()) return false;
  return true;
}
function autoJamKe() {
  const m = menitSekarang(), j = (S.cfg && S.cfg.jam) || [];
  for (const s of j) if (m < hm(s.e)) return s.k;
  return 9;
}
function jamKeTersedia() {
  const used = new Set((S.today || []).filter(x => x.jenis === 'Hadir').map(x => Number(x.jam_ke)));
  const k = autoJamKe();
  for (let i = k; i <= 9; i++) if (!used.has(i)) return i;
  for (let i = 1; i < k; i++) if (!used.has(i)) return i;
  return k;
}
function mulaiAbsen(j) {
  if (j === 'Pulang' && !bisaPulang()) return toast(pulangHari() ? `Pulang sudah tercatat pukul ${pulangHari().jam}. Untuk pulang lagi, presensi masuk dulu.` : 'Presensi masuk dulu sebelum presensi pulang.', 4500);
  S.ab = { jenis: j || 'Hadir', pos: null, posState: 'idle', posErr: null, acc: null, dist: null, foto: null, jamKe: jamKeTersedia(), ket: '', err: '', sending: false };
  renderAbsen(); if (PERLU_LOK.includes(S.ab.jenis)) cekLokasi();
}
function radarSvg(a) {
  const c = S.cfg, R = 42; let dot = '';
  if (a.pos) {
    const dN = (a.pos.lat - c.lat) * 111320, dE = (a.pos.lng - c.lng) * 111320 * Math.cos(c.lat * Math.PI / 180);
    let x = dE / c.radius * R, y = -dN / c.radius * R; const d = Math.hypot(x, y), lim = 47;
    if (d > lim) { x *= lim / d; y *= lim / d; }
    dot = `<circle cx="${52 + x}" cy="${52 + y}" r="5.5" fill="${lokOk(a) ? 'var(--green)' : 'var(--danger)'}" stroke="#fff" stroke-width="2"/>`;
  }
  return `<svg class="radar" viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="${R}" fill="var(--green-l)" stroke="var(--green)" stroke-width="2" stroke-dasharray="4 3"/><circle cx="52" cy="52" r="3" fill="var(--gold)"/>${dot}</svg>`;
}
function cardLokasi(n) {
  const a = S.ab, c = S.cfg; let gps;
  if (a.posState === 'loading') gps = `<div class="gps">${radarSvg(a)}<div class="grow"><b><span class="spin"></span> Mencari lokasi…</b><div class="small muted">${a.acc ? 'Akurasi saat ini ±' + Math.round(a.acc) + ' m. ' : ''}Tunggu beberapa detik. Di dalam gedung, dekati jendela.</div></div></div>`;
  else if (a.posState === 'err') gps = `<div class="alert bad">${panduanLokasi(a.posErr)}</div><button class="btn block soft mt" data-act="cekLokasi">Cek ulang</button>`;
  else if (a.posState === 'ok') {
    const ok = lokOk(a), dekat = a.dist <= c.radius;
    const judul = ok ? (dekat ? 'Di dalam area pesantren' : 'Di sekitar area pesantren') : (a.pos.acc > c.maks_akurasi ? 'Akurasi GPS terlalu rendah' : 'Di luar area pesantren');
    gps = `<div class="gps">${radarSvg(a)}<div class="grow"><b style="color:var(--${ok ? 'green' : 'danger'})">${judul}</b>
      <div class="small muted">${a.dist} m dari titik (batas ${c.radius} m) · akurasi ±${Math.round(a.pos.acc)} m</div>
      ${ok && !dekat ? '<div class="small muted">Diterima dengan kelonggaran GPS dalam gedung.</div>' : ''}
      ${!ok && a.pos.acc > 100 ? `<div class="small" style="color:var(--danger)">Sinyal GPS lemah${IS_IOS ? '; aktifkan <b>Lokasi Tepat</b> untuk Safari' : ''}. Dekati jendela atau tempat terbuka, lalu cek ulang.</div>` : ''}
      <button class="btn sm soft mt" data-act="cekLokasi">Cek ulang</button></div></div>`;
  } else gps = '<button class="btn block soft" data-act="cekLokasi">Cek lokasi</button>';
  return `<div class="card"><div class="step"><i class="${lokOk(a) ? 'done' : ''}">${lokOk(a) ? '✓' : n}</i> Lokasi</div>${gps}</div>`;
}
function renderAbsen() {
  const a = S.ab, c = S.cfg; if (!a) return;
  let sh = $('#sheet'); if (!sh) { sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'sheet'; document.body.appendChild(sh); }
  const j = a.jenis, lok = PERLU_LOK.includes(j), foto = perluFoto(j);
  const seg = SEG.map(s => { const off = s === 'Pulang' && !bisaPulang(); return `<button class="${j === s ? 'on' : ''}" ${off ? 'disabled style="opacity:.4"' : ''} data-act="jenis" data-j="${s}">${esc(lbl(s))}</button>`; }).join('');
  let n = 0; const cards = [];
  if (lok) cards.push(cardLokasi(++n));
  if (j === 'Hadir') {
    const used = new Set((S.today || []).filter(x => x.jenis === 'Hadir').map(x => Number(x.jam_ke)));
    const opsi = c.jam.map(x => `<option value="${x.k}" ${a.jamKe === x.k ? 'selected' : ''} ${used.has(x.k) ? 'disabled' : ''}>Jam ke-${x.k} (${x.s}–${x.e})${used.has(x.k) ? ' — sudah masuk' : ''}</option>`).join('');
    cards.push(`<div class="card"><div class="step"><i>${++n}</i> Mulai mengajar di jam ke</div><select id="jamke" class="inp">${opsi}</select>
      <p class="small muted" style="margin:6px 0 0">Pilih jam pelajaran tempat Anda masuk. Boleh masuk lebih dari sekali sehari (misalnya jam ke-1 lalu jam ke-8). Keterlambatan dihitung dari jam ini.</p></div>`);
  }
  if (KEG.includes(j)) cards.push(`<div class="card"><div class="step"><i>${++n}</i> Nama ${j.toLowerCase()}</div><input id="ket" class="inp" placeholder="${j === 'Ekskul' ? 'Contoh: Ekskul Pramuka' : 'Contoh: Bimbel Tahfidz'}" value="${esc(a.ket)}" autocomplete="off"><p class="small muted" style="margin:6px 0 0">${j} tidak terikat jam pelajaran; cukup tulis namanya.</p></div>`);
  if (foto) {
    const boleh = !S.cfg || S.cfg.selfie_boleh_lewati !== 'T';
    const masalah = !!(a.camErr || a.fotoErr || a.kirimGagal);
    const ok = !!a.foto || a.lewati;
    const err = a.camErr || a.fotoErr;
    cards.push(`<div class="card"><div class="step"><i class="${ok ? 'done' : 'todo'}">${ok ? '✓' : ++n}</i> Selfie</div>
      <div class="selfie ${a.foto ? 'has' : ''}">${a.foto ? `<img src="${a.foto}" alt="Selfie Anda">` : `<div>${ICON.cam}<div class="small mt">${a.lewati ? 'Selfie dilewati' : 'Belum ada foto'}</div></div>`}</div>
      <input id="foto" type="file" accept="image/*" capture="user" class="vh" tabindex="-1" aria-hidden="true">
      ${err ? `<div class="alert bad mt"><b>${err.judul}</b><div class="small" style="margin-top:4px">${err.langkah}</div></div>` : ''}
      <button class="btn block ${a.foto ? 'ghost' : ''} mt" data-act="ambilFoto">${ICON.cam} ${a.foto ? 'Ulangi selfie' : 'Ambil selfie'}</button>
      <button class="btn block ghost sm mt" data-act="kameraBawaan">Pakai kamera bawaan HP</button>
      ${a.lewati ? `<div class="alert warn mt small">Presensi akan dikirim <b>tanpa selfie</b> dan tercatat di log admin. <button class="btn sm ghost" data-act="batalLewati" style="margin-left:6px">Batalkan</button></div>`
        : (masalah && !a.foto && boleh ? `<div class="alert warn mt small">Kamera tetap bermasalah? Presensi bisa dikirim tanpa selfie. Admin akan melihat catatannya di log.<button class="btn block soft mt" data-act="lewatiSelfie">Kirim tanpa selfie</button></div>` : '')}
    </div>`);
  }
  if (!lok) cards.push(`<div class="card"><label class="field" style="margin-top:0"><span>Keterangan ${esc(j)} (wajib)</span><textarea id="ket" class="inp" placeholder="${j === 'Sakit' ? 'Contoh: demam, istirahat di rumah' : j === 'Izin' ? 'Contoh: keperluan keluarga' : 'Contoh: mengikuti pelatihan di …'}">${esc(a.ket)}</textarea></label>
      <p class="small muted">Untuk ${esc(j)}, lokasi dan selfie tidak diwajibkan.</p></div>`);
  if (j === 'Pulang') cards.push('<div class="alert">Presensi pulang dicatat lengkap dengan jam, menit, dan detik. Jika Anda mengajar lagi setelah pulang, presensi masuk lagi lalu pulang lagi.</div>');
  const kirimLbl = { Hadir: 'Kirim presensi masuk', Bimbel: 'Kirim presensi bimbel', Ekskul: 'Kirim presensi ekskul', Pulang: 'Kirim presensi pulang' }[j] || 'Kirim ' + j;
  sh.innerHTML = `<div class="bar"><button class="btn sm ghost" data-act="tutupAbsen" ${a.sending ? 'disabled' : ''}>${ICON.x} Tutup</button><b>Presensi — ${esc(fmtJam(nowMs(), false))}</b></div>
    <div class="inner"><div class="seg s6">${seg}</div><div class="mt">${cards.join('')}
      ${a.err ? `<div class="alert bad">${esc(a.err)}</div>` : ''}
      <button class="btn block mt" id="kirim" data-act="kirim" ${siapAbsen() ? '' : 'disabled'}>${a.sending ? '<span class="spin"></span> Mengirim…' : kirimLbl}</button></div></div>`;
}
async function cekLokasi() {
  const a = S.ab; if (!a) return;
  a.posState = 'loading'; a.acc = null; a.err = ''; renderAbsen();
  try {
    const p = await ambilLokasi(acc => { if (S.ab === a) { a.acc = acc; const el = $('#sheet .gps .small'); if (el) el.textContent = `Akurasi saat ini ±${Math.round(acc)} m. Tunggu beberapa detik; di dalam gedung, dekati pintu atau jendela.`; } }, posValid);
    if (S.ab !== a) return;
    a.pos = p; a.dist = Math.round(jarakM(p.lat, p.lng, S.cfg.lat, S.cfg.lng)); a.posState = 'ok';
  } catch (e) { if (S.ab !== a) return; a.posState = 'err'; a.posErr = e && e.code != null ? e.code : 3; }
  renderAbsen();
}
async function kirimAbsen() {
  const a = S.ab; if (!a || !siapAbsen()) return;
  const body = { jenis: a.jenis, keterangan: a.ket.trim(), perangkat: deviceLabel() };
  if (PERLU_LOK.includes(a.jenis)) Object.assign(body, { lat: a.pos.lat, lng: a.pos.lng, akurasi: a.pos.acc });
  if (a.jenis === 'Hadir') body.jam_ke = a.jamKe;
  if (perluFoto(a.jenis)) {
    if (a.foto) body.foto = a.foto;
    else if (a.lewati) { body.lewati_selfie = true; body.alasan_selfie = (a.camErr && a.camErr.kode) || (a.fotoErr ? 'FOTO' : (a.kirimGagal ? 'UNGGAH' : 'KAMERA')); }
  }
  a.sending = true; a.err = ''; renderAbsen();
  const MAKS = 3; let ulang = false;
  try {
    let r = null, e1 = null;
    for (let i = 1; i <= MAKS; i++) {
      const bt = $('#kirim'); if (bt && i > 1) bt.innerHTML = `<span class="spin"></span> Mengirim… (percobaan ${i} dari ${MAKS})`;
      try { r = await api('absen', body, { timeout: 45000 }); e1 = null; break; }
      catch (e) {
        e1 = e;
        // gangguan jaringan / server sibuk: ulangi otomatis (presensi ganda ditolak server, jadi aman)
        if (!(e.code === 'NET' || e.code === 'RESP' || e.code === 'BUSY') || i === MAKS) break;
        ulang = true; await tunggu(1500 * i);
      }
    }
    if (e1) throw e1;
    S.today = (S.today || []).concat([r.rekam]); tutupAbsen(true); toast(`${lbl(r.rekam.jenis)} tercatat pukul ${r.rekam.jam} ✓`, 4500); render();
    if (ulang) lapor('kirim', 'PULIH', 'berhasil setelah percobaan ulang');
  } catch (e) {
    a.sending = false;
    if (e.code === 'DUP') {
      await segarkan(); tutupAbsen(true); render();
      return toast(ulang ? 'Presensi Anda sudah tercatat ✓' : e.message, 5000);
    }
    const jaringan = e.code === 'NET' || e.code === 'RESP' || e.code === 'BUSY';
    a.err = e.message + (a.foto && jaringan ? ' Foto Anda masih tersimpan, ketuk Kirim untuk mencoba lagi.' : '');
    if (jaringan) { a.kirimGagal = true; lapor('kirim', e.code, e.message); }
    renderAbsen();
    const sh = $('#sheet'); if (sh) sh.scrollTo({ top: sh.scrollHeight, behavior: 'smooth' });
  }
}
function tutupAbsen(force) {
  if (S.ab && S.ab.sending && !force) return;
  S.ab = null; const sh = $('#sheet'); if (sh) sh.remove();
}
async function segarkan() {
  if (!S.token) return;
  try { const r = await api('me'); terapkanSesi(r, false); if (S.view === 'main' && S.tab === 'home' && !S.ab) { $('#shell').innerHTML = htmlHome(); tickClock(); fitNames(); } } catch (e) { /* diam */ }
}

/* ======================================================================
   ADMIN
   ====================================================================== */
const canEdit = () => S.user && S.user.role === 'admin';
function htmlAdmin() {
  const subs = [['hari', 'Hari ini'], ['log', 'Log'], ['rekap', 'Rekap'], ['user', 'Per guru'], ['guru', 'Guru'], ['setelan', 'Setelan']];
  return `${header('Panel admin')}<div class="pull"><div class="card" style="padding:10px 12px"><div class="tabs" style="padding:0">${subs.map(s => `<button class="${S.adm.sub === s[0] ? 'on' : ''}" data-act="sub" data-s="${s[0]}">${s[1]}</button>`).join('')}</div></div></div>
    <div class="page" id="adm">${admBody()}</div>`;
}
function admBody() {
  switch (S.adm.sub) {
    case 'log': return admLog();
    case 'rekap': return admRekap();
    case 'user': return admUser();
    case 'guru': return admGuru();
    case 'setelan': return admSetelan();
    default: return admHari();
  }
}
function afterAdmin() {
  const A = S.adm;
  if (A.sub === 'hari') { if (!A.dash && !A.loading) muatDash(); startAuto(); } else stopAuto();
  if (A.sub === 'log' && !A.log && !A.loading) { A.logF = A.logF || { dari: fmtTgl(nowMs()), sampai: fmtTgl(nowMs()), cari: '' }; muatLog(); }
  if (A.sub === 'rekap' && !A.rekap && !A.loading) { A.rekapF = A.rekapF || { dari: awalBulan(), sampai: fmtTgl(nowMs()), jab: '' }; muatRekap(); }
  if (A.sub === 'user') { A.uf = A.uf || { dari: awalBulan(), sampai: fmtTgl(nowMs()), id: '', nama: '' }; if (!A.guru && !A.loading) muatGuru(); }
  if ((A.sub === 'guru' || A.sub === 'setelan') && !A.guru && !A.loading) muatGuru();
}
let autoIv;
function startAuto() { stopAuto(); autoIv = setInterval(() => { if (document.hidden || $('#modal') || S.tab !== 'admin' || S.adm.sub !== 'hari') return; muatDash(true); }, 20000); }
function stopAuto() { clearInterval(autoIv); }
function admRender() { const el = $('#adm'); if (el) el.innerHTML = admBody(); }
function loadingHtml() { return '<p class="muted center mt2"><span class="spin"></span> Memuat…</p>'; }

/* --- Hari ini --- */
const singkat = e => e.jenis === 'Hadir' ? `Masuk J${e.jam_ke}` : KEG.includes(e.jenis) ? `${e.jenis} ${e.keterangan}` : e.jenis === 'Pulang' ? 'Pulang' : e.jenis;
function admHari() {
  const A = S.adm; if (!A.tgl) A.tgl = fmtTgl(nowMs());
  const d = A.dash;
  const filt = `<div class="filters"><label class="field"><span>Tanggal</span><input id="dtgl" class="inp" type="date" value="${esc(A.tgl)}"></label>
    <label class="field grow" style="flex:2"><span>Cari nama</span><input id="dcari" class="inp" type="search" value="${esc(A.cari)}" placeholder="Nama guru…"></label>
    <button class="btn soft" data-act="segarDash" style="min-height:48px">Segarkan</button></div>`;
  if (!d) return filt + loadingHtml();
  const s = d.ringkas;
  return `${filt}<div class="stats six mt">
    <div class="stat g"><b>${s.hadir}</b><span>Hadir</span></div><div class="stat w"><b>${s.terlambat}</b><span>Terlambat</span></div>
    <div class="stat i"><b>${s.izin}</b><span>Izin</span></div><div class="stat r"><b>${s.sakit}</b><span>Sakit</span></div>
    <div class="stat i"><b>${s.tl}</b><span>Tugas luar</span></div><div class="stat"><b>${s.pulang}</b><span>Sudah pulang</span></div><div class="stat"><b>${s.belum}</b><span>Belum presensi</span></div></div>
    <p class="small muted">Diperbarui ${esc(fmtJam(d.waktu))} · otomatis tiap 20 detik · total ${s.total} guru aktif</p>
    <div class="tabs"><button class="${A.dashTab === 'sudah' ? 'on' : ''}" data-act="dtab" data-t="sudah">Sudah (${d.daftar.length})</button><button class="${A.dashTab === 'belum' ? 'on' : ''}" data-act="dtab" data-t="belum">Belum (${d.belum.length})</button></div>
    <div class="card list" id="lst">${admHariList()}</div>`;
}
function admHariList() {
  const A = S.adm, d = A.dash, q = A.cari.trim().toLowerCase();
  if (A.dashTab === 'belum') {
    const l = d.belum.filter(g => g.nama.toLowerCase().includes(q));
    return l.length ? l.map(g => `<div><div class="av">${esc(inisial(g.nama))}</div><div class="grow"><b class="nm">${esc(g.nama)}</b><div class="small muted">${esc(g.jabatan)}</div></div><span class="pill gray">Belum</span></div>`).join('') : '<p class="muted center">Semua sudah presensi 🎉</p>';
  }
  const l = d.daftar.filter(g => g.nama.toLowerCase().includes(q));
  return l.length ? l.map(g => {
    const u = g.entri.find(e => e.jenis !== 'Pulang') || g.entri[0];
    return `<div><div class="av">${esc(inisial(g.nama))}</div><div class="grow"><b class="nm">${esc(g.nama)}</b><div class="small muted">${esc(g.jabatan)}</div>
      <div class="small mono ent">${g.entri.map(e => `<span>${esc(e.jam)} ${esc(singkat(e))}</span>`).join('')}</div></div>
      <div style="text-align:right"><div class="mono"><b>${esc(u.jam)}</b></div>${pillJenis(u)}</div>
      ${g.entri.filter(e => e.foto).map(e => `<button class="btn sm ghost" data-act="foto" data-id="${esc(e.id)}" title="Foto ${esc(e.jam)}" aria-label="Lihat foto ${esc(e.jam)}" style="padding:8px">${ICON.cam}</button>`).join('')}</div>`;
  }).join('') : '<p class="muted center">Belum ada data.</p>';
}
async function muatDash(silent) {
  const A = S.adm; if (A.loading && !silent) return; if (!silent) A.loading = true;
  try { A.dash = await api('adminDash', { tanggal: A.tgl }); }
  catch (e) { if (!silent) toast(e.message); }
  A.loading = false; if (S.tab === 'admin' && A.sub === 'hari') {
    const f = document.activeElement; const keep = f && f.id === 'dcari';
    if (keep) { const l = $('#lst'); if (l && A.dash) { l.innerHTML = admHariList(); } } else admRender();
  }
}
async function lihatFoto(btn, id) {
  modal(`<div class="center">${loadingHtml()}</div>`);
  try { const r = await api('adminFoto', { id }); $('#modal > div').innerHTML = `<img src="${r.foto}" alt="Selfie" style="width:100%;border-radius:14px"><button class="btn block mt" data-act="closeModal">Tutup</button>`; }
  catch (e) { $('#modal > div').innerHTML = `<div class="alert bad">${esc(e.message)}</div><button class="btn block mt" data-act="closeModal">Tutup</button>`; }
}

/* --- Log --- */
function admLog() {
  const A = S.adm, f = A.logF || (A.logF = { dari: fmtTgl(nowMs()), sampai: fmtTgl(nowMs()), cari: '' });
  const filt = `<div class="filters"><label class="field"><span>Dari</span><input id="ldari" class="inp" type="date" value="${esc(f.dari)}"></label>
    <label class="field"><span>Sampai</span><input id="lsampai" class="inp" type="date" value="${esc(f.sampai)}"></label>
    <label class="field grow"><span>Cari per guru</span><input id="lcari" class="inp" type="search" value="${esc(f.cari)}" placeholder="Ketik nama guru…"></label>
    <button class="btn" data-act="muatLog" style="min-height:48px">Tampilkan</button></div>
    <div class="row wrap mt">${A.log ? '<button class="btn sm gold" data-act="unduhLog">Unduh rincian (Excel)</button>' : ''}${canEdit() ? '<button class="btn sm soft" data-act="manual">+ Input manual</button>' : ''}</div>`;
  if (!A.log) return filt + loadingHtml();
  return `${filt}<p class="small muted" id="lgn">${logFiltered().length} catatan · jam tercatat sampai detik</p><div class="tw mt" id="lgt">${admLogTable()}</div>${A.logCut ? '<p class="small muted">Hanya 8000 baris terbaru yang ditampilkan; persempit rentang tanggal.</p>' : ''}`;
}
const logFiltered = () => { const q = (S.adm.logF.cari || '').trim().toLowerCase(); return S.adm.log.filter(r => r.nama.toLowerCase().includes(q)); };
function admLogTable() {
  const l = logFiltered();
  return `<table><thead><tr><th>Tanggal</th><th>Nama</th><th>Jenis</th><th>Keterangan</th><th>Jam</th><th>Jam ke</th><th>Status</th><th class="n">Jarak</th><th class="n">Akurasi</th><th></th></tr></thead><tbody>
    ${l.length ? l.map(r => `<tr><td>${esc(r.tanggal)}</td><td>${esc(r.nama)}</td><td>${esc(lbl(r.jenis))}</td><td>${esc(r.keterangan)}</td><td class="mono"><b>${esc(r.jam)}</b></td><td>${r.jenis === 'Hadir' ? esc(r.jam_ke) : ''}</td><td>${r.jenis === 'Hadir' ? esc(r.status) + (r.status === 'Terlambat' ? ' (' + esc(r.telat_menit) + 'm)' : '') : ''}</td><td class="n">${r.jarak !== '' ? esc(r.jarak) + ' m' : '-'}</td><td class="n">${r.akurasi !== '' ? '±' + esc(r.akurasi) + ' m' : '-'}</td>
      <td style="white-space:nowrap">${r.tanpa_selfie ? '<span class="small" style="color:var(--warn);font-weight:600">Tanpa selfie</span> ' : ''}${r.foto ? `<button class="btn sm ghost" data-act="foto" data-id="${esc(r.id)}" style="padding:4px 8px">Foto</button> ` : ''}${canEdit() ? `<button class="btn sm ghost" data-act="edit" data-id="${esc(r.id)}" style="padding:4px 8px">Edit</button> <button class="btn sm ghost" data-act="hapus" data-id="${esc(r.id)}" style="padding:4px 8px;color:var(--danger)">Hapus</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="10" class="center muted">Tidak ada data.</td></tr>'}</tbody></table>`;
}
async function muatLog() {
  const A = S.adm, f = A.logF; A.loading = true; A.log = null; admRender();
  try { const r = await api('adminLog', { dari: f.dari, sampai: f.sampai, cari: f.cari }, { timeout: 60000 }); A.log = r.log; A.logCut = r.terpotong; }
  catch (e) { A.log = []; toast(e.message); }
  A.loading = false; admRender();
}
async function unduhLog(btn) {
  const l = logFiltered().slice().sort((a, b) => (a.tanggal + a.nama + a.jam) < (b.tanggal + b.nama + b.jam) ? -1 : 1);
  if (!l.length) return toast('Tidak ada data untuk diunduh.');
  busy(btn, true, 'Menyiapkan…');
  try {
    await loadXLSX();
    const rinci = l.map(x => [tglId(x.tanggal), namaHari(x.tanggal), x.nama, x.jabatan, lbl(x.jenis), x.jenis === 'Hadir' ? '' : (x.keterangan || ''), x.jam,
      x.jenis === 'Hadir' ? x.jam_ke : '', x.jenis === 'Hadir' ? x.status : '', x.jenis === 'Hadir' ? x.telat_menit : '', x.jarak === '' ? '' : x.jarak, x.akurasi === '' ? '' : x.akurasi, x.tanpa_selfie ? 'Dilewati' : (x.foto ? 'Ada' : '-')]);
    const g = {};
    l.forEach(x => {
      const k = x.tanggal + '|' + x.guru_id; const o = g[k] || (g[k] = { t: x.tanggal, nama: x.nama, jab: x.jabatan, masuk: '', pulang: '', sesi: 0, bimbel: [], lain: [] });
      if (x.jenis === 'Hadir') { o.sesi++; if (!o.masuk || x.jam < o.masuk) o.masuk = x.jam; }
      else if (KEG.includes(x.jenis)) { o.bimbel.push(x.jenis + ' ' + x.keterangan); if (!o.masuk || x.jam < o.masuk) o.masuk = x.jam; }
      else if (x.jenis === 'Pulang') { if (x.jam > o.pulang) o.pulang = x.jam; }
      else o.lain.push(x.jenis + (x.keterangan ? ': ' + x.keterangan : ''));
    });
    const harian = Object.values(g).sort((a, b) => (a.t + a.nama) < (b.t + b.nama) ? -1 : 1).map(o => [tglId(o.t), namaHari(o.t), o.nama, o.jab, o.masuk, o.pulang, o.sesi, o.bimbel.join('; '), o.lain.join('; ')]);
    const f = S.adm.logF, wb = XLSX.utils.book_new();
    const w1 = XLSX.utils.aoa_to_sheet([['Tanggal', 'Hari', 'Nama', 'Jabatan', 'Jenis', 'Keterangan', 'Jam (HH:MM:SS)', 'Jam ke', 'Status', 'Terlambat (menit)', 'Jarak (m)', 'Akurasi GPS (m)', 'Selfie'], ...rinci]);
    w1['!cols'] = [{ wch: 12 }, { wch: 9 }, { wch: 36 }, { wch: 14 }, { wch: 11 }, { wch: 24 }, { wch: 15 }, { wch: 7 }, { wch: 13 }, { wch: 16 }, { wch: 10 }, { wch: 15 }];
    const w2 = XLSX.utils.aoa_to_sheet([['Tanggal', 'Hari', 'Nama', 'Jabatan', 'Masuk pertama', 'Pulang terakhir', 'Jumlah sesi mengajar', 'Bimbel / Ekskul', 'Izin / Sakit / Tugas luar'], ...harian]);
    w2['!cols'] = [{ wch: 12 }, { wch: 9 }, { wch: 36 }, { wch: 14 }, { wch: 14 }, { wch: 15 }, { wch: 20 }, { wch: 26 }, { wch: 28 }];
    XLSX.utils.book_append_sheet(wb, w1, 'Rincian'); XLSX.utils.book_append_sheet(wb, w2, 'Harian');
    const unik = new Set(l.map(x => x.guru_id));
    const nm = unik.size === 1 ? '_' + l[0].nama.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 30) : '';
    XLSX.writeFile(wb, `Presensi_Rinci_${f.dari}_sd_${f.sampai}${nm}.xlsx`);
  } catch (e) { toast(e.message || 'Gagal membuat Excel.'); }
  busy(btn, false);
}
function modalManual(rec) {
  const A = S.adm, ed = !!rec;
  const r = rec || { tanggal: fmtTgl(nowMs()), jenis: 'Hadir', jam: fmtJam(nowMs(), true), jam_ke: '', keterangan: '', guru_id: '' };
  const guruOpt = (A.guru || []).filter(g => g.aktif === 'Y').map(g => `<option value="${esc(g.id)}" ${g.id === r.guru_id ? 'selected' : ''}>${esc(g.nama)}</option>`).join('');
  modal(`<h2>${ed ? 'Edit' : 'Input manual'} presensi</h2>
    <label class="field"><span>Guru</span>${ed ? `<input class="inp" value="${esc(r.nama)}" disabled><input type="hidden" id="mg" value="${esc(r.guru_id)}">` : `<select id="mg" class="inp"><option value="">— pilih —</option>${guruOpt}</select>`}</label>
    <div class="row"><label class="field grow"><span>Tanggal</span><input id="mt" class="inp" type="date" value="${esc(r.tanggal)}"></label><label class="field grow"><span>Jam</span><input id="mj" class="inp" type="time" step="1" value="${esc(String(r.jam).slice(0, 8))}"></label></div>
    <label class="field"><span>Jenis</span><select id="mjn" class="inp">${SEG.map(j => `<option value="${j}" ${j === r.jenis ? 'selected' : ''}>${esc(lbl(j))}</option>`).join('')}</select></label>
    <label class="field"><span>Mulai jam ke- (khusus Masuk; kosong = otomatis)</span><select id="mjk" class="inp"><option value="">Otomatis</option>${S.cfg.jam.map(j => `<option value="${j.k}" ${String(r.jam_ke) === String(j.k) ? 'selected' : ''}>Jam ke-${j.k} (${j.s})</option>`).join('')}</select></label>
    <label class="field"><span>Keterangan / nama bimbel atau ekskul</span><input id="mk" class="inp" value="${esc(r.keterangan)}"></label>
    <div class="row mt"><button class="btn ghost grow" data-act="closeModal">Batal</button><button class="btn grow" data-act="simpanManual" data-id="${esc(r.id || '')}">Simpan</button></div>`);
}
async function simpanManual(btn) {
  const body = { id: btn.dataset.id || undefined, guru_id: $('#mg').value, tanggal: $('#mt').value, jam: $('#mj').value, jenis: $('#mjn').value, jam_ke: $('#mjk').value, keterangan: $('#mk').value };
  if (!body.guru_id) return toast('Pilih guru.');
  busy(btn, true, 'Menyimpan…');
  try { await api('adminSimpan', body); closeModal(); toast('Tersimpan.'); S.adm.dash = null; if (S.adm.sub === 'log') muatLog(); }
  catch (e) { busy(btn, false); toast(e.message, 4500); }
}

/* --- Rekap --- */
function admRekap() {
  const A = S.adm, f = A.rekapF || (A.rekapF = { dari: awalBulan(), sampai: fmtTgl(nowMs()), jab: '', cari: '', kat: '' });
  const jabs = A.rekap ? [...new Set(A.rekap.map(r => r.jabatan))].sort() : [];
  const filt = `<div class="filters"><label class="field"><span>Dari</span><input id="rdari" class="inp" type="date" value="${esc(f.dari)}"></label>
    <label class="field"><span>Sampai</span><input id="rsampai" class="inp" type="date" value="${esc(f.sampai)}"></label>
    <label class="field"><span>Jabatan</span><select id="rjab" class="inp"><option value="">Semua</option>${jabs.map(j => `<option ${j === f.jab ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select></label>
    <label class="field"><span>Tampilkan</span><select id="rkat" class="inp">${KAT_REKAP.map(k => `<option value="${k[0]}" ${k[0] === (f.kat || '') ? 'selected' : ''}>${esc(k[1])}</option>`).join('')}</select></label>
    <label class="field grow"><span>Cari guru</span><input id="rcari" class="inp" type="search" value="${esc(f.cari)}" placeholder="Nama…"></label>
    <button class="btn" data-act="muatRekap" style="min-height:48px">Tampilkan</button></div>`;
  if (!A.rekap) return filt + loadingHtml();
  return `${filt}<div id="rkp">${admRekapIsi()}</div>`;
}
const KAT_REKAP = [['', 'Semua kegiatan'], ['reg', 'Mengajar jam ke-1 s.d. 7'], ['j89', 'Mengajar jam ke-8 dan 9 (satu laporan)'], ['bimbel', 'Bimbel'], ['ekskul', 'Ekskul']];
const rekapNama = k => (KAT_REKAP.find(x => x[0] === (k || '')) || KAT_REKAP[0])[1];
const mnt = r => r ? durasi(r) : '-';
// kolom tiap tampilan: [judul, angka?, fungsi nilai tampil, fungsi nilai Excel]
function rekapKolom(kat) {
  const T = (h, n, f, x) => [h, n, f, x || f];
  if (kat === 'reg') return [T('Hari hadir', 1, r => r.reg.hari), T('Sesi masuk', 1, r => r.reg.sesi), T('Terlambat', 1, r => r.reg.terlambat + '×', r => r.reg.terlambat), T('Total terlambat', 1, r => mnt(r.reg.telat_menit), r => r.reg.telat_menit)];
  if (kat === 'j89') return [T('Hari hadir', 1, r => r.j89.hari), T('Jam ke-8', 1, r => r.j89.j8), T('Jam ke-9', 1, r => r.j89.j9), T('Total sesi', 1, r => r.j89.sesi), T('Terlambat', 1, r => r.j89.terlambat + '×', r => r.j89.terlambat), T('Total terlambat', 1, r => mnt(r.j89.telat_menit), r => r.j89.telat_menit)];
  if (kat === 'bimbel') return [T('Hari', 1, r => r.kb.hari), T('Jumlah masuk', 1, r => r.kb.jumlah), T('Nama bimbel', 0, r => r.kb.daftar)];
  if (kat === 'ekskul') return [T('Hari', 1, r => r.ke.hari), T('Jumlah masuk', 1, r => r.ke.jumlah), T('Nama ekskul', 0, r => r.ke.daftar)];
  return [T('Hari hadir', 1, r => r.hadir), T('Jam 1–7', 1, r => r.reg.sesi), T('Jam 8–9', 1, r => r.j89.sesi), T('Bimbel', 1, r => r.bimbel), T('Ekskul', 1, r => r.ekskul), T('Terlambat', 1, r => r.terlambat + '×', r => r.terlambat), T('Total terlambat', 1, r => mnt(r.telat_menit), r => r.telat_menit), T('Izin', 1, r => r.izin), T('Sakit', 1, r => r.sakit), T('T. Luar', 1, r => r.tl)];
}
const rekapAda = (r, kat) => !kat || (kat === 'reg' ? r.reg.sesi : kat === 'j89' ? r.j89.sesi : kat === 'bimbel' ? r.kb.jumlah : r.ke.jumlah) > 0;
const rekapFiltered = () => { const f = S.adm.rekapF, q = (f.cari || '').trim().toLowerCase(); return S.adm.rekap.filter(r => (!f.jab || r.jabatan === f.jab) && r.nama.toLowerCase().includes(q) && rekapAda(r, f.kat)); };
function admRekapIsi() {
  const l = rekapFiltered(), kat = S.adm.rekapF.kat || '', K = rekapKolom(kat);
  const ring = { '': () => `Hari hadir ${l.reduce((a, r) => a + r.hadir, 0)} · Jam 1–7 ${l.reduce((a, r) => a + r.reg.sesi, 0)} · Jam 8–9 ${l.reduce((a, r) => a + r.j89.sesi, 0)} · Bimbel ${l.reduce((a, r) => a + r.bimbel, 0)} · Ekskul ${l.reduce((a, r) => a + r.ekskul, 0)} · Terlambat ${l.reduce((a, r) => a + r.terlambat, 0)}× (${durasi(l.reduce((a, r) => a + r.telat_menit, 0))})`,
    reg: () => `Sesi ${l.reduce((a, r) => a + r.reg.sesi, 0)} · Terlambat ${l.reduce((a, r) => a + r.reg.terlambat, 0)}× (${durasi(l.reduce((a, r) => a + r.reg.telat_menit, 0))})`,
    j89: () => `Jam ke-8 ${l.reduce((a, r) => a + r.j89.j8, 0)} · Jam ke-9 ${l.reduce((a, r) => a + r.j89.j9, 0)} · Terlambat ${l.reduce((a, r) => a + r.j89.terlambat, 0)}× (${durasi(l.reduce((a, r) => a + r.j89.telat_menit, 0))})`,
    bimbel: () => `Total masuk bimbel ${l.reduce((a, r) => a + r.kb.jumlah, 0)}`, ekskul: () => `Total masuk ekskul ${l.reduce((a, r) => a + r.ke.jumlah, 0)}` }[kat]();
  return `<div class="row between mt wrap"><p class="small muted" style="margin:0"><b>${esc(rekapNama(kat))}</b> · ${l.length} guru · ${ring}</p><button class="btn sm gold" data-act="unduh">Unduh rekap (Excel)</button></div>
    <div class="tw mt"><table><thead><tr><th>No</th><th>Nama</th><th>Jabatan</th>${K.map(k => `<th${k[1] ? ' class="n"' : ''}>${esc(k[0])}</th>`).join('')}</tr></thead><tbody>
    ${l.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.nama)}</td><td>${esc(r.jabatan)}</td>${K.map((k, j) => `<td${k[1] ? ' class="n"' : ''}>${j === 0 && k[1] ? '<b>' + esc(k[2](r)) + '</b>' : esc(k[2](r))}</td>`).join('')}</tr>`).join('')}
    ${l.length ? '' : `<tr><td colspan="${3 + K.length}" class="muted center">Tidak ada data untuk filter ini.</td></tr>`}</tbody></table></div>`;
}
async function muatRekap() {
  const A = S.adm, f = A.rekapF; A.loading = true; A.rekap = null; admRender();
  try { const r = await api('adminRekap', { dari: f.dari, sampai: f.sampai }, { timeout: 60000 }); A.rekap = r.rekap; }
  catch (e) { A.rekap = []; toast(e.message); }
  A.loading = false; admRender();
}
async function unduhExcel(btn) {
  busy(btn, true, 'Menyiapkan…');
  try {
    await loadXLSX();
    const f = S.adm.rekapF, kat = f.kat || '', K = rekapKolom(kat);
    const rows = rekapFiltered().map((r, i) => [i + 1, r.nama, r.jabatan, tglId(f.dari), tglId(f.sampai), ...K.map(k => k[3](r))]);
    const kh = K.map(k => k[0] === 'Total terlambat' ? 'Total terlambat (menit)' : k[0]);
    const ws = XLSX.utils.aoa_to_sheet([['No.', 'Nama', 'Jabatan', 'Tanggal Awal', 'Tanggal Akhir', ...kh], ...rows]);
    ws['!cols'] = [{ wch: 5 }, { wch: 38 }, { wch: 16 }, { wch: 13 }, { wch: 13 }, ...K.map(k => ({ wch: k[1] ? 14 : 40 }))];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Rekap Presensi');
    const sf = { '': '', reg: '_Jam1-7', j89: '_Jam8-9', bimbel: '_Bimbel', ekskul: '_Ekskul' }[kat];
    XLSX.writeFile(wb, `Rekap_Presensi_Guru${sf}_${f.dari}_sd_${f.sampai}.xlsx`);
  } catch (e) { toast(e.message || 'Gagal membuat Excel.'); }
  busy(btn, false);
}

/* --- Laporan per guru (rincian tanggal, jam masuk, jam pulang) --- */
function admUser() {
  const A = S.adm, f = A.uf || (A.uf = { dari: awalBulan(), sampai: fmtTgl(nowMs()), id: '', nama: '' });
  const opts = (A.guru || []).slice().sort((a, b) => a.nama.localeCompare(b.nama)).map(g => `<option value="${esc(g.nama)}"></option>`).join('');
  const filt = `<div class="filters"><label class="field"><span>Dari</span><input id="udari" class="inp" type="date" value="${esc(f.dari)}"></label>
    <label class="field"><span>Sampai</span><input id="usampai" class="inp" type="date" value="${esc(f.sampai)}"></label>
    <label class="field grow" style="flex:2"><span>Guru (ketik lalu pilih nama)</span><input id="ucari" class="inp" list="ulist" value="${esc(f.nama)}" placeholder="Ketik nama guru…" autocomplete="off"><datalist id="ulist">${opts}</datalist></label>
    <button class="btn" data-act="muatUser" style="min-height:48px">Tampilkan</button></div>`;
  if (!A.guru) return filt + loadingHtml();
  if (A.uload) return filt + loadingHtml();
  if (!A.ul) return filt + '<p class="muted center mt2">Pilih nama guru untuk melihat laporan rinci per tanggal.</p>';
  const d = userHarian(A.ul), tl = d.reduce((a, o) => a + o.telat, 0);
  return `${filt}<div class="row between mt wrap"><p class="small muted" style="margin:0"><b>${esc(A.ul.nama)}</b> · ${d.filter(o => o.masuk).length} hari hadir · belum absen pulang ${d.filter(o => o.masuk && !o.pulang).length} hari · terlambat ${d.filter(o => o.terlambat).length}× (${durasi(tl)})</p>
    <button class="btn sm gold" data-act="unduhUser">Unduh laporan (Excel)</button></div>
    <div class="tw mt"><table><thead><tr><th>No</th><th>Tanggal</th><th class="n">Jam masuk</th><th>Status masuk</th><th>Sesi / kegiatan</th><th class="n">Jam pulang</th><th>Keterangan</th></tr></thead><tbody>
    ${d.map((o, i) => `<tr><td>${i + 1}</td><td>${esc(namaHari(o.t))}, ${esc(tglId(o.t))}</td><td class="n"><b>${esc(o.masuk || '-')}</b></td><td>${o.terlambat ? `<span class="pill warn">Terlambat ${esc(durasi(o.telat))}</span>` : (o.masuk && o.adaHadir ? '<span class="pill">Tepat waktu</span>' : '-')}</td><td>${esc(o.sesi || '-')}</td><td class="n"><b>${esc(o.pulang || '-')}</b></td><td>${esc(o.ket)}</td></tr>`).join('')}
    ${d.length ? '' : '<tr><td colspan="7" class="muted center">Tidak ada data pada rentang tanggal ini.</td></tr>'}</tbody></table></div>`;
}
function userHarian(ul) {
  const g = {};
  ul.list.forEach(x => (g[x.tanggal] = g[x.tanggal] || []).push(x));
  return Object.keys(g).sort().map(t => {
    const it = g[t].sort((a, b) => a.jam < b.jam ? -1 : 1), msk = it.filter(x => masukJ(x.jenis)), plg = it.filter(x => x.jenis === 'Pulang');
    const h = it.filter(x => x.jenis === 'Hadir'), tlh = h.filter(x => x.status === 'Terlambat'), lain = it.filter(x => ['Izin', 'Sakit', 'Tugas Luar'].includes(x.jenis));
    return { t, masuk: msk.length ? msk[0].jam : '', adaHadir: h.length > 0, terlambat: tlh.length > 0, telat: tlh.reduce((a, x) => a + (Number(x.telat_menit) || 0), 0),
      sesi: msk.map(x => (x.jenis === 'Hadir' ? `Jam ke-${x.jam_ke}` : `${x.jenis} ${x.keterangan}`) + ` (${x.jam})`).join('; '),
      pulang: plg.map(x => x.jam).join('; '), ket: [msk.length ? 'Hadir' : '', ...lain.map(x => x.jenis + (x.keterangan ? ': ' + x.keterangan : ''))].filter(Boolean).join('; '), items: it };
  });
}
async function muatUser() {
  const A = S.adm, f = A.uf;
  if (!f.id) return toast('Pilih nama guru dari daftar yang muncul saat mengetik.');
  A.uload = true; A.ul = null; admRender();
  try { const r = await api('adminLog', { dari: f.dari, sampai: f.sampai, guru_id: f.id }, { timeout: 60000 }); A.ul = { id: f.id, nama: f.nama, dari: f.dari, sampai: f.sampai, list: r.log }; }
  catch (e) { toast(e.message); }
  A.uload = false; admRender();
}
async function unduhUser(btn) {
  const ul = S.adm.ul; if (!ul) return;
  busy(btn, true, 'Menyiapkan…');
  try {
    await loadXLSX();
    const d = userHarian(ul);
    const rows = d.map((o, i) => [i + 1, tglId(o.t), namaHari(o.t), o.masuk, o.adaHadir ? (o.terlambat ? 'Terlambat' : 'Tepat Waktu') : '-', o.terlambat ? o.telat : '', o.sesi, o.pulang, o.ket]);
    const ws = XLSX.utils.aoa_to_sheet([['No.', 'Tanggal', 'Hari', 'Jam Masuk (HH:MM:SS)', 'Status Masuk', 'Terlambat (menit)', 'Sesi / Kegiatan', 'Jam Pulang (HH:MM:SS)', 'Keterangan'], ...rows]);
    ws['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 9 }, { wch: 18 }, { wch: 14 }, { wch: 16 }, { wch: 50 }, { wch: 20 }, { wch: 30 }];
    const rin = ul.list.slice().sort((a, b) => (a.tanggal + a.jam) < (b.tanggal + b.jam) ? -1 : 1).map(x => [tglId(x.tanggal), namaHari(x.tanggal), lbl(x.jenis), x.jam, x.jenis === 'Hadir' ? x.jam_ke : '', x.jenis === 'Hadir' ? x.status : '', x.keterangan || '', x.jarak === '' ? '' : x.jarak]);
    const w2 = XLSX.utils.aoa_to_sheet([['Tanggal', 'Hari', 'Jenis', 'Jam (HH:MM:SS)', 'Jam ke', 'Status', 'Keterangan', 'Jarak (m)'], ...rin]);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Per tanggal'); XLSX.utils.book_append_sheet(wb, w2, 'Rincian');
    XLSX.writeFile(wb, `Laporan_${ul.nama.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 40)}_${ul.dari}_sd_${ul.sampai}.xlsx`);
  } catch (e) { toast(e.message || 'Gagal membuat Excel.'); }
  busy(btn, false);
}

/* --- Guru --- */
function admGuru() {
  const A = S.adm;
  const top = `<div class="filters"><label class="field grow"><span>Cari guru</span><input id="gcari" class="inp" type="search" value="${esc(A.gcari)}" placeholder="Nama atau jabatan…"></label>
    ${canEdit() ? '<button class="btn" data-act="guruBaru" style="min-height:48px">+ Tambah</button><button class="btn soft" data-act="impor" style="min-height:48px">Impor</button><button class="btn ghost" data-act="adminBaru" style="min-height:48px">+ Akun admin</button>' : ''}</div>
    ${canEdit() ? '<p class="small muted">Tip: nama dan jabatan juga bisa ditulis langsung di sheet Guru. ID dan PIN terisi otomatis, dan PIN bisa diubah di sheet.</p>' : ''}`;
  if (!A.guru) return top + loadingHtml();
  return `${top}<p class="small muted">${A.guru.filter(g => g.aktif === 'Y').length} aktif dari ${A.guru.length}</p><div class="card list" id="glst">${admGuruList()}</div>`;
}
function admGuruList() {
  const q = S.adm.gcari.trim().toLowerCase();
  const l = S.adm.guru.filter(g => (g.nama + ' ' + g.jabatan).toLowerCase().includes(q));
  return l.length ? l.map(g => `<div><div class="av">${esc(inisial(g.nama))}</div><div class="grow"><b class="nm">${esc(g.nama)}</b><div class="small muted">${esc(g.jabatan)} · ${esc(g.role)}${g.pin ? ' · PIN <span class="mono">' + esc(g.pin) + '</span>' : ''}</div></div>
    ${g.aktif === 'Y' ? '' : '<span class="pill gray">Nonaktif</span>'}${canEdit() ? `<button class="btn sm ghost" data-act="guruEdit" data-id="${esc(g.id)}">Ubah</button>` : ''}</div>`).join('') : '<p class="muted center">Tidak ada.</p>';
}
async function muatGuru() {
  const A = S.adm; A.loading = true;
  try { const r = await api('adminGuru'); A.guru = r.guru; A.cfg = r.config; } catch (e) { A.guru = []; toast(e.message); }
  A.loading = false; admRender();
}
function modalGuru(g, preset) {
  const n = !g; g = g || preset || { id: '', nama: '', jabatan: 'Guru TMI', role: 'guru', aktif: 'Y', pin: '' };
  modal(`<h2>${n ? 'Tambah akun' : 'Ubah data guru'}</h2>
    <label class="field"><span>Nama lengkap</span><input id="gn" class="inp" value="${esc(g.nama)}"></label>
    <label class="field"><span>Jabatan</span><input id="gj" class="inp" value="${esc(g.jabatan)}"></label>
    <div class="row"><label class="field grow"><span>Peran</span><select id="gr" class="inp">${['guru', 'pimpinan', 'admin'].map(r => `<option ${r === g.role ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
    <label class="field grow"><span>Status</span><select id="ga" class="inp"><option value="Y" ${g.aktif === 'Y' ? 'selected' : ''}>Aktif</option><option value="T" ${g.aktif !== 'Y' ? 'selected' : ''}>Nonaktif</option></select></label></div>
    <label class="field"><span>PIN / kata sandi ${n ? '(kosong = dibuat otomatis)' : ''}</span><input id="gp" class="inp mono" value="${esc(g.pin || '')}" autocomplete="off" placeholder="${n ? 'otomatis 6 angka' : ''}"></label>
    <p class="small muted">Peran: <b>guru</b> = presensi saja; <b>pimpinan</b> = + melihat dasbor; <b>admin</b> = + mengubah data.</p>
    <div class="row mt"><button class="btn ghost grow" data-act="closeModal">Batal</button><button class="btn grow" data-act="simpanGuru" data-id="${esc(g.id)}">Simpan</button></div>
    ${n ? '' : `<button class="btn block soft mt" data-act="resetPin" data-id="${esc(g.id)}">Buat PIN baru otomatis</button>`}`);
}
async function simpanGuru(btn) {
  const body = { id: btn.dataset.id || undefined, nama: $('#gn').value, jabatan: $('#gj').value, role: $('#gr').value, aktif: $('#ga').value, pin: $('#gp').value };
  busy(btn, true, 'Menyimpan…');
  try {
    const r = await api('adminGuruSimpan', body); S.adm.guru = null;
    if (!body.id) modal(`<h2>Akun dibuat</h2><p>PIN untuk <b>${esc(body.nama)}</b>:</p><div class="pinbox">${esc(r.pin)}</div><p class="small muted">PIN juga terlihat di sheet Guru.</p><button class="btn block mt" data-act="closeModal">Selesai</button>`);
    else { closeModal(); toast('Tersimpan.'); }
    muatGuru();
  } catch (e) { busy(btn, false); toast(e.message, 4500); }
}
async function resetPin(btn) {
  if (!confirm('Buat PIN baru untuk guru ini? PIN lama tidak berlaku lagi.')) return;
  busy(btn, true, 'Memproses…');
  try { const r = await api('adminResetPin', { id: btn.dataset.id }); S.adm.guru = null; modal(`<h2>PIN baru</h2><p>PIN untuk <b>${esc(r.nama)}</b>:</p><div class="pinbox">${esc(r.pin)}</div><button class="btn block mt" data-act="closeModal">Selesai</button>`); muatGuru(); }
  catch (e) { busy(btn, false); toast(e.message); }
}

/* --- Impor guru --- */
function parseDelim(text, d) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === d) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
function parseTeks(text) {
  const first = text.split(/\r?\n/).find(l => l.trim()) || '';
  const d = first.includes('\t') ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
  return tabelKeGuru(parseDelim(text, d));
}
function tabelKeGuru(t) {
  t = t.filter(r => r.some(c => String(c).trim()));
  if (!t.length) return [];
  const clean = v => { v = String(v == null ? '' : v).trim(); return v === '-' ? '' : v; };
  const hi = t.findIndex(r => r.some(c => /^nama/i.test(String(c).trim())));
  let iN, iJ, start;
  if (hi >= 0) {
    const h = t[hi].map(c => String(c).trim().toLowerCase());
    iN = h.findIndex(c => /^nama/.test(c)); iJ = h.findIndex(c => /^jabatan/.test(c)); start = hi + 1;
  } else {
    const k = Math.max(...t.map(r => r.length)); start = 0;
    if (k >= 3) { iN = 1; iJ = 2; } else if (k === 2) { iN = 0; iJ = 1; } else { iN = 0; iJ = -1; }
  }
  return t.slice(start).map(r => ({ nama: clean(r[iN]), jabatan: iJ >= 0 ? clean(r[iJ]) : '' })).filter(x => x.nama);
}
function modalImpor() {
  S.imp = [];
  modal(`<h2>Impor guru</h2>
    <p class="small muted">Unggah file Excel/CSV (boleh langsung laporan dari aplikasi lama) atau tempel dari Excel. Kolom dikenali dari judul: <b>Nama</b> (wajib) dan <b>Jabatan</b>. Tanpa judul: 2 kolom = Nama, Jabatan; kolom pertama dari laporan lama (nomor/NIP) diabaikan. Nama yang sudah ada dilewati; PIN dibuat otomatis.</p>
    <label class="field"><span>File (.xlsx / .csv)</span><input id="impfile" class="inp" type="file" accept=".csv,.xlsx,.xls,.txt"></label>
    <label class="field"><span>Atau tempel di sini</span><textarea id="imptext" class="inp" placeholder="Nama&#9;Jabatan"></textarea></label>
    <div id="imppreview" class="small mt muted">Belum ada data.</div>
    <div class="row mt"><button class="btn ghost grow" data-act="closeModal">Batal</button><button class="btn grow" id="impgo" data-act="imporGo" disabled>Impor</button></div>`);
}
function previewImpor() {
  const l = S.imp || [], el = $('#imppreview'), b = $('#impgo'); if (!el) return;
  el.innerHTML = l.length ? `<b>${l.length} nama terbaca.</b> Contoh: ${l.slice(0, 4).map(x => esc(x.nama) + ' <span class="muted">(' + esc(x.jabatan || 'Guru TMI') + ')</span>').join('; ')}…` : 'Tidak ada nama terbaca. Periksa judul kolom (harus ada "Nama").';
  b.disabled = !l.length; b.textContent = l.length ? `Impor ${l.length} guru` : 'Impor';
}
async function bacaFileImpor(file) {
  try {
    if (/\.xlsx?$/i.test(file.name)) {
      await loadXLSX();
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      S.imp = tabelKeGuru(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' }));
    } else S.imp = parseTeks(await file.text());
  } catch (e) { S.imp = []; toast(e.message || 'File tidak bisa dibaca.'); }
  previewImpor();
}
async function imporGo(btn) {
  const l = S.imp || []; if (!l.length) return;
  busy(btn, true, 'Mengimpor…');
  const hasil = []; let lewati = 0;
  try {
    for (let i = 0; i < l.length; i += 120) {
      const r = await api('adminGuruImpor', { rows: l.slice(i, i + 120) }, { timeout: 60000 });
      hasil.push(...r.tambah); lewati += r.lewati;
    }
  } catch (e) { toast(e.message, 5000); }
  S.pinList = hasil; S.adm.guru = null;
  modal(`<h2>Impor selesai</h2><p><b>${hasil.length}</b> akun dibuat, <b>${lewati}</b> dilewati (nama sudah ada).</p>
    ${hasil.length ? `<div class="alert warn"><b>PIN hanya tampil sekali.</b> Unduh daftar PIN sekarang, bagikan ke guru, lalu hapus filenya.</div>
    <button class="btn block gold mt" data-act="unduhPin">Unduh daftar PIN (Excel)</button>` : ''}
    <button class="btn block ghost mt" data-act="closeModal">Selesai</button>`);
  muatGuru();
}
async function unduhPin(btn) {
  const rows = (S.pinList || []).map(x => [x.id, x.nama, x.jabatan, x.pin]);
  busy(btn, true, 'Menyiapkan…');
  try {
    await loadXLSX();
    const ws = XLSX.utils.aoa_to_sheet([['ID', 'Nama', 'Jabatan', 'PIN'], ...rows]);
    ws['!cols'] = [{ wch: 7 }, { wch: 40 }, { wch: 16 }, { wch: 9 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'PIN Awal'); XLSX.writeFile(wb, 'PIN_Awal_Guru.xlsx');
  } catch (e) {
    const csv = '\ufeffID,Nama,Jabatan,PIN\n' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'PIN_Awal_Guru.csv'; a.click();
  }
  busy(btn, false);
}

/* --- Setelan --- */
function admSetelan() {
  const c = S.adm.cfg; if (!c) return loadingHtml();
  const dis = canEdit() ? '' : 'disabled';
  const F = (k, l, t = 'text', h = '') => `<label class="field"><span>${l}</span><input id="cf_${k}" class="inp" type="${t}" ${t === 'number' ? 'step="any" inputmode="decimal"' : ''} value="${esc(c[k])}" ${dis}>${h ? `<small class="muted">${h}</small>` : ''}</label>`;
  const Y = (k, l, a, b, h = '') => `<label class="field"><span>${l}</span><select id="cf_${k}" class="inp" ${dis}><option value="Y" ${c[k] !== 'T' ? 'selected' : ''}>${a}</option><option value="T" ${c[k] === 'T' ? 'selected' : ''}>${b}</option></select>${h ? `<small class="muted">${h}</small>` : ''}</label>`;
  return `<div class="card"><h3>Titik &amp; radius presensi</h3>
    ${F('lat', 'Latitude', 'number')}${F('lng', 'Longitude', 'number')}${F('radius', 'Radius (meter)', 'number')}
    ${F('toleransi_lokasi', 'Kelonggaran GPS dalam gedung (meter)', 'number', 'Untuk guru di lantai 2/3: jarak yang diterima = radius + kelonggaran (paling banyak sebesar akurasi GPS).')}
    ${F('maks_akurasi', 'Akurasi GPS terburuk yang diterima (meter)', 'number', 'Laptop/Wi-Fi bisa ±300 m. Selama titiknya di dalam radius, tetap diterima.')}
    ${canEdit() ? '<button class="btn sm soft mt" data-act="lokasiSaya">Pakai lokasi saya saat ini</button>' : ''}
    <p class="small"><a href="https://www.google.com/maps?q=${esc(c.lat)},${esc(c.lng)}" target="_blank" rel="noopener">Lihat titik di Google Maps</a></p></div>
    <div class="card"><h3>Selfie</h3>
    ${Y('selfie_wajib', 'Selfie saat masuk (mengajar / bimbel / ekskul)', 'Wajib', 'Tidak diminta')}
    ${Y('selfie_pulang', 'Selfie saat pulang', 'Wajib', 'Tidak diminta')}
    ${Y('selfie_boleh_lewati', 'Guru boleh melewati selfie bila kamera HP bermasalah', 'Boleh (tercatat di log)', 'Tidak boleh', 'Tombol "Kirim tanpa selfie" hanya muncul setelah kamera gagal. Presensinya diberi tanda "Tanpa selfie" di Log.')}
    ${F('selfie_px', 'Ukuran foto (sisi terpanjang, piksel)', 'number', '960 ≈ 0,7 megapiksel. Lebih besar = lebih jelas tapi lebih berat (maks. 1600).')}
    ${F('selfie_kualitas', 'Kualitas JPEG (0.3–0.95)', 'number', '0.7 baik untuk wajah dan ringan.')}</div>
    <div class="card"><h3>Aturan waktu</h3>${F('toleransi_menit', 'Toleransi terlambat (menit)', 'number')}
    ${F('mulai_absen', 'Presensi dibuka', 'time')}${F('akhir_absen', 'Presensi masuk ditutup', 'time', 'Presensi pulang boleh sampai 23:59.')}${F('sesi_hari', 'Lama login tersimpan (hari)', 'number')}${F('foto_hapus_hari', 'Hapus foto otomatis setelah (hari)', 'number')}
    ${F('nama_instansi', 'Nama instansi')}
    ${canEdit() ? '<button class="btn block mt" data-act="simpanSetelan">Simpan setelan</button>' : '<p class="small muted">Hanya admin yang dapat mengubah setelan.</p>'}</div>`;
}
async function simpanSetelan(btn) {
  const keys = ['lat', 'lng', 'radius', 'toleransi_lokasi', 'maks_akurasi', 'selfie_wajib', 'selfie_pulang', 'selfie_boleh_lewati', 'selfie_px', 'selfie_kualitas', 'toleransi_menit', 'mulai_absen', 'akhir_absen', 'sesi_hari', 'foto_hapus_hari', 'nama_instansi'];
  const nilai = {}; keys.forEach(k => { nilai[k] = $('#cf_' + k).value; });
  busy(btn, true, 'Menyimpan…');
  try { const r = await api('adminSetting', { nilai }); S.adm.cfg = r.config; toast('Setelan tersimpan.'); await segarkan(); } catch (e) { toast(e.message, 4500); }
  busy(btn, false);
}


/* ======================================================================
   EVENT
   ====================================================================== */
const ACT = {
  pilih: b => { S.chosen = S.guruList.find(g => g.id === b.dataset.id) || null; viewLogin(); },
  ganti: () => { S.chosen = null; S.q = ''; LS.del('last'); viewLogin(); },
  login: b => doLogin(b),
  salin: () => { (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(() => toast('Tautan disalin. Tempel di Safari/Chrome.'), () => toast(location.href, 6000)); },
  tab: b => { S.tab = b.dataset.t; if (S.tab !== 'admin') stopAuto(); render(); window.scrollTo(0, 0); },
  tutupPasang: () => { LS.set('hidepasang', '1'); render(); },
  mulaiAbsen: b => mulaiAbsen(b.dataset.j || 'Hadir'),
  jenis: b => { if (b.disabled) return; S.ab.jenis = b.dataset.j; S.ab.ket = ''; S.ab.err = ''; if (PERLU_LOK.includes(S.ab.jenis) && S.ab.posState === 'idle') cekLokasi(); else renderAbsen(); },
  cekLokasi: () => cekLokasi(),
  unduhRiwayat: b => unduhRiwayat(b), unduhLog: b => unduhLog(b),
  ambilFoto: () => bukaKamera(),
  lewatiSelfie: () => { if (S.ab) { S.ab.lewati = true; renderAbsen(); } }, batalLewati: () => { if (S.ab) { S.ab.lewati = false; renderAbsen(); } }, tesKamera: () => tesKamera(),
  kameraAmbil: () => kameraAmbil(), kameraTutup: () => kameraTutup(), kameraBawaan: () => { kameraTutup(); $('#foto').click(); },
  kirim: () => kirimAbsen(),
  tutupAbsen: () => tutupAbsen(),
  closeModal: () => closeModal(),
  panduan: () => modalPanduan(),
  gantiPin: () => modalPin(), simpanPin: b => simpanPin(b),
  tesLokasi: b => tesLokasi(b),
  keluar: async () => { if (!confirm('Keluar dari akun ini?')) return; try { await api('logout'); } catch (e) { /* tetap keluar */ } keluarLokal('Anda telah keluar.'); },
  sub: b => { stopAuto(); S.adm.sub = b.dataset.s; render(); },
  segarDash: () => { S.adm.dash = null; admRender(); muatDash(); },
  dtab: b => { S.adm.dashTab = b.dataset.t; admRender(); },
  foto: b => lihatFoto(b, b.dataset.id),
  muatLog: () => muatLog(), manual: async () => { if (!S.adm.guru) await muatGuru(); modalManual(); },
  edit: b => { const r = S.adm.log.find(x => x.id === b.dataset.id); if (r) modalManual(r); }, simpanManual: b => simpanManual(b),
  hapus: async b => { if (!confirm('Hapus data presensi ini? Foto ikut terhapus.')) return; try { await api('adminHapus', { id: b.dataset.id }); toast('Dihapus.'); S.adm.dash = null; muatLog(); } catch (e) { toast(e.message); } },
  muatUser: () => muatUser(), unduhUser: b => unduhUser(b),
  muatRekap: () => muatRekap(), unduh: b => unduhExcel(b),
  guruBaru: () => modalGuru(), adminBaru: () => modalGuru(null, { id: '', nama: 'Admin ', jabatan: 'Administrator', role: 'admin', aktif: 'Y' }),
  impor: () => modalImpor(), imporGo: b => imporGo(b), unduhPin: b => unduhPin(b),
  ubahFoto: () => $('#pfoto').click(),
  muatUlang: () => { S.listErr = ''; viewLogin(); muatGuruList(); },
  cariAdmin: () => { S.q = 'Admin'; S.chosen = null; viewLogin(); }, guruEdit: b => modalGuru(S.adm.guru.find(g => g.id === b.dataset.id)), simpanGuru: b => simpanGuru(b), resetPin: b => resetPin(b),
  lokasiSaya: async b => { busy(b, true, 'Mencari GPS…'); try { const p = await ambilLokasi(); $('#cf_lat').value = p.lat.toFixed(7); $('#cf_lng').value = p.lng.toFixed(7); toast(`Terisi (akurasi ±${Math.round(p.acc)} m). Jangan lupa Simpan.`, 4500); } catch (e) { toast('Gagal membaca lokasi.'); } busy(b, false); },
  simpanSetelan: b => simpanSetelan(b)
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) { e.preventDefault(); ACT[b.dataset.act](b); } });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { S.q = t.value; renderHasil(); }
  else if (t.id === 'ket' && S.ab) { S.ab.ket = t.value; const k = $('#kirim'); if (k) k.disabled = !siapAbsen(); }
  else if (t.id === 'rcari') { S.adm.rekapF.cari = t.value; const r = $('#rkp'); if (r) { r.innerHTML = admRekapIsi(); } }
  else if (t.id === 'imptext') { S.imp = parseTeks(t.value); previewImpor(); }
  else if (t.id === 'dcari') { S.adm.cari = t.value; const l = $('#lst'); if (l && S.adm.dash) l.innerHTML = admHariList(); }
  else if (t.id === 'lcari') { S.adm.logF.cari = t.value; const l = $('#lgt'); if (l && S.adm.log) l.innerHTML = admLogTable(); const n = $('#lgn'); if (n && S.adm.log) n.textContent = logFiltered().length + ' catatan'; }
  else if (t.id === 'gcari') { S.adm.gcari = t.value; const l = $('#glst'); if (l && S.adm.guru) l.innerHTML = admGuruList(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'foto' && t.files && t.files[0]) {
    const f = t.files[0]; t.value = '';           // supaya memilih foto yang sama lagi tetap memicu event
    if (S.ab) await terimaFoto(f);
  }
  else if (t.id === 'pfoto' && t.files && t.files[0]) simpanProfil(t.files[0]);
  else if (t.id === 'impfile' && t.files && t.files[0]) bacaFileImpor(t.files[0]);
  else if (t.id === 'jamke' && S.ab) S.ab.jamKe = Number(t.value);
  else if (t.id === 'bln') { S.riw.bulan = t.value; S.riw.list = null; $('#shell').innerHTML = htmlRiwayat(); muatRiwayat(); }
  else if (t.id === 'dtgl') { S.adm.tgl = t.value; S.adm.dash = null; admRender(); muatDash(); }
  else if (t.id === 'ldari') S.adm.logF.dari = t.value;
  else if (t.id === 'lsampai') S.adm.logF.sampai = t.value;
  else if (t.id === 'rdari') S.adm.rekapF.dari = t.value;
  else if (t.id === 'rsampai') S.adm.rekapF.sampai = t.value;
  else if (t.id === 'rjab') { S.adm.rekapF.jab = t.value; admRender(); }
  else if (t.id === 'rkat') { S.adm.rekapF.kat = t.value; admRender(); }
  else if (t.id === 'udari') S.adm.uf.dari = t.value;
  else if (t.id === 'usampai') S.adm.uf.sampai = t.value;
  else if (t.id === 'ucari') { const g = (S.adm.guru || []).find(x => x.nama.toLowerCase() === t.value.trim().toLowerCase()); S.adm.uf.id = g ? g.id : ''; S.adm.uf.nama = g ? g.nama : t.value; if (g) muatUser(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pin') { const b = $('[data-act="login"]'); if (b) b.click(); } if (e.key === 'Enter' && e.target.id === 'lcari') muatLog(); });
window.addEventListener('resize', () => { clearTimeout(fitNames.t); fitNames.t = setTimeout(fitNames, 150); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.view === 'main') segarkan(); });

/* ======================================================================
   MULAI
   ====================================================================== */
async function start() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  S.chosen = jget('last', null);
  if (!S.token) { S.view = 'login'; render(); muatGuruList(); return; }
  if (S.user && S.cfg) { S.view = 'main'; render(); }       // tampil cepat dari cache
  try {
    const r = await api('me'); terapkanSesi(r, false);
    S.view = 'main'; render();
  } catch (e) {
    if (e.code === 'AUTH') return;                          // keluarLokal sudah menangani
    if (!S.user || !S.cfg) { S.view = 'login'; render(); muatGuruList(); toast(e.message, 5000); }
    else toast('Mode offline: ' + e.message, 4000);
  }
}
start();
})();
