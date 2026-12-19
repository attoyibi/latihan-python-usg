// Fitur Ujian (UTS/UAS) di situs latihan: pintu masuk dari app.js.
//   kartuUjian(kuliah)                 -> kartu di halaman mata kuliah (daftar ujian, status per akun)
//   renderUjian(main, kuliah, ujianId, peserta) -> layar ujian; tahap ditentukan dari keadaan, bukan dari alamat
// Satu kali jalan: Mulai -> Tahap 1 -> Tahap 2 (otomatis) -> Hasil. Peserta tidak bisa melompat antar tahap.
// Diadaptasi dari prototype double-check-exam; logika murni di ./logic disalin utuh dan diuji tools/uji_ujian.
import { setBahasa } from './bahasa.js';
import { muatIndeks, pakaiUjian, examStage, simpanSekarang, getExam } from './data.js';
import { isOpen } from './logic/open.js';
import * as store from './store.js';
import * as server from './server.js';
import { initCodeTools, syncScrollLock } from './codetools.js';
import { pasangPenjagaFokus } from './fokus.js';
import { html, show } from './ui.js';
import * as start from './screens/start.js';
import * as stage1 from './screens/stage1.js';
import * as stage2 from './screens/stage2.js';
import * as result from './screens/result.js';
import * as selesai from './screens/selesai.js';

const LAYAR = { belum: start, stage1, stage2, selesai: result };
const LABEL = { belum: 'Belum dimulai', stage1: 'Tahap 1 berjalan', stage2: 'Tahap 2 berjalan', selesai: 'Selesai' };

let cleanups = [];
const bersihkan = () => { cleanups.forEach((fn) => { try { fn(); } catch { /* abaikan */ } }); cleanups = []; };

// Dipanggil app.js setiap pindah halaman, supaya hitung mundur dan penjaga tempel tidak tertinggal.
let lepasFokus = () => {};
export function tinggalkan() { bersihkan(); lepasFokus(); lepasFokus = () => {}; syncScrollLock(); }

// Status ujian akun ini tanpa memuat definisinya (dibaca langsung dari penyimpanan lokal).
function statusLokal(userId, mk, ujianId) {
  try {
    const d = (JSON.parse(localStorage.getItem(`ujian:${userId || 'lokal'}:${mk}:${ujianId}`)) || {}).demo || {};
    if (!d.exam) return 'belum';
    if (!d.stage1?.submitted) return 'stage1';
    const atts = d.stage2?.attempts || [];
    return !atts.length || atts.some((a) => !a.finishedAt) ? 'stage2' : 'selesai';
  } catch { return 'belum'; }
}

export function kartuUjian(kuliah, userId) {
  const el = document.createElement('section');
  el.className = 'card uj-kartu';
  el.hidden = true;
  muatIndeks(kuliah.id, kuliah.ujian === true).then((daftar) => {
    if (!daftar.length) return;
    show(el, html`<h2>Ujian</h2>
      <p class="muted">${kuliah.jenis === 'teks' ? 'Ujian berjalan satu kali duduk: soal esai dari studi kasus, dikerjakan dengan batas waktu. Nilai diperiksa dosen.' : html`Ujian berjalan satu kali duduk: Tahap 1 (koding dan teori) lalu Tahap 2 (pertanyaan tentang kodemu sendiri), nilai keluar otomatis. Coba <strong>simulasi</strong> dulu supaya terbiasa dengan setiap tahap; soalnya lebih mudah dan nilainya tidak dihitung.`}</p>
      <div class="uj-daftar">${daftar.filter((u) => !u.remidiDari).map((u) => {
        const st = statusLokal(userId, kuliah.id, u.id);
        return html`<a class="uj-item" href="#k/${kuliah.id}/ujian/${u.id}"><span><strong>${u.judul}</strong><br><span class="muted small">Bab ${u.babDari}–${u.babSampai}</span></span><span class="uj-lencana">${u.latihan ? html`<span class="badge info">Simulasi · boleh diulang</span>` : ''}<span class="badge ${st === 'selesai' ? 'ok' : st === 'belum' ? '' : 'warn'}">${LABEL[st]}</span></span></a>`;
      })}</div>`);
    el.hidden = false;
    // Remidi atau susulan hanya tampil bagi peserta yang dibuka dosen: satu tombol di bawah ujian asalnya.
    server.remidiSaya(kuliah.id).then((milik) => {
      for (const r of milik || []) {
        const ulang = daftar.find((u) => u.remidiDari === r.ujian_id);
        const item = el.querySelector(`a.uj-item[href="#k/${kuliah.id}/ujian/${r.ujian_id}"]`);
        if (!ulang || !item) continue;
        const st = statusLokal(userId, kuliah.id, ulang.id);
        const kini = Date.parse(r.sekarang);
        const tgl = (iso) => new Date(iso).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        const nama = r.jenis === 'susulan' ? 'Susulan' : 'Remidi';
        const buka = kini >= Date.parse(r.buka) && kini < Date.parse(r.tutup);
        const teks = st === 'selesai' ? `${nama} sudah dikerjakan`
          : st !== 'belum' ? `Lanjutkan ${r.jenis}`
          : kini < Date.parse(r.buka) ? `${nama} dibuka ${tgl(r.buka)}`
          : buka ? `Kerjakan ${r.jenis} · sampai ${tgl(r.tutup)}`
          : `${nama} sudah ditutup`;
        const aktif = st === 'stage1' || st === 'stage2' || (st === 'belum' && buka);
        item.after(Object.assign(document.createElement('a'), { className: `btn btn-sm uj-lihat-hasil${aktif ? ' btn-primary' : ''}`, href: `#k/${kuliah.id}/ujian/${ulang.id}`, textContent: teks }));
      }
    }).catch(() => {});
    // Hasil yang sudah diterbitkan dosen: tombol di bawah ujiannya. Gagal (mis. server belum siap) = tanpa tombol.
    server.hasilDaftar().then((hasil) => {
      for (const x of (hasil || []).filter((h) => h.matakuliah_id === kuliah.id)) {
        // Hasil remidi/susulan menempel pada ujian asalnya.
        const asal = daftar.find((u) => u.id === x.ujian_id)?.remidiDari;
        const item = el.querySelector(`a.uj-item[href="#k/${kuliah.id}/ujian/${asal || x.ujian_id}"]`);
        if (!item) continue;
        const a = Object.assign(document.createElement('a'), { className: 'btn btn-primary btn-sm uj-lihat-hasil', href: `#k/${kuliah.id}/ujian/${x.ujian_id}/hasil`, textContent: asal ? 'Lihat hasil remidi/susulan' : 'Lihat hasil pengerjaan' });
        item.after(a);
        if (asal) continue;
        // Status di perangkat ini bisa "Belum dimulai" (ujian dikerjakan di perangkat lain): hasil terbit berarti selesai.
        const lencana = item.querySelector('.uj-lencana .badge:last-child');
        if (lencana) Object.assign(lencana, { className: 'badge ok', textContent: LABEL.selesai });
      }
    }).catch(() => {});
  });
  return el;
}

// Spanduk di atas halaman ujian bila hasilnya sudah terbit untuk akun ini.
function spandukHasil(wadah, mk, ujianId) {
  server.hasilDaftar().then((hasil) => {
    if (!wadah.isConnected || !(hasil || []).some((h) => h.matakuliah_id === mk && h.ujian_id === ujianId)) return;
    show(wadah, html`<div class="uj-hasil-spanduk" role="status"><strong>Hasil pengerjaanmu sudah terbit.</strong><a class="btn btn-primary btn-sm" href="#k/${mk}/ujian/${ujianId}/hasil">Lihat hasil pengerjaan</a></div>`);
  }).catch(() => {});
}

// peserta = { id, nama, nim, kelas, peran }
export async function renderUjian(main, kuliah, ujianId, peserta) {
  bersihkan();
  setBahasa(kuliah.bahasa);
  initCodeTools();
  const daftar = await muatIndeks(kuliah.id, kuliah.ujian === true);
  const meta = daftar.find((u) => u.id === ujianId);
  const root = document.createElement('div');
  root.className = 'uj';
  const spanduk = document.createElement('div');
  spanduk.className = 'uj';
  main.replaceChildren(spanduk, root);
  if (meta) spandukHasil(spanduk, kuliah.id, ujianId);
  if (!meta) {
    show(root, html`<section class="card"><h2>Ujian tidak ditemukan</h2><p>Ujian ini belum dibuka untuk mata kuliah ${kuliah.nama}.</p><a class="btn btn-primary" href="#k/${kuliah.id}">Kembali ke mata kuliah</a></section>`);
    return;
  }
  try {
    await pakaiUjian(kuliah.id, ujianId, peserta, meta);
  } catch (e) {
    const pesan = e.jenis === 'belum-siap'
      ? 'Fitur ujian belum disiapkan di server (migrasi 0010_ujian.sql belum dijalankan). Beri tahu pengajarmu.'
      : e.jenis === 'jaringan' ? 'Tidak bisa terhubung ke server. Periksa koneksi lalu muat ulang halaman.' : `${e.message}. Muat ulang halaman.`;
    show(root, html`<section class="card"><h2>Ujian belum bisa dibuka</h2><p>${pesan}</p><a class="btn btn-primary" href="#k/${kuliah.id}">Kembali ke mata kuliah</a></section>`);
    return;
  }
  // Pindah tab atau jendela selama Tahap 1 dan 2 dicatat (jumlah dan lama) untuk dilihat dosen.
  lepasFokus();
  lepasFokus = pasangPenjagaFokus(() => ['stage1', 'stage2'].includes(examStage()));
  let tahap = null;
  const ctx = {
    onLeave: (fn) => cleanups.push(fn),
    rerender: () => {
      bersihkan();
      const t = examStage();
      // Tahap 2 terbuka tidak punya nilai untuk peserta: layar akhirnya hanya konfirmasi dan PDF.
      (t === 'selesai' && isOpen(getExam()) ? selesai : LAYAR[t]).render(root, ctx);
      syncScrollLock();
      if (t !== tahap) {
        // Pindah tahap (terutama selesai): kirim segera, jangan menunggu jeda simpan otomatis.
        if (tahap !== null) simpanSekarang().catch(() => {});
        tahap = t;
        window.scrollTo(0, 0);
      }
    },
  };
  ctx.rerender();
}

// Tab "Ujian" di dashboard instruktur (jadwal, akomodasi, rekap nilai): lihat dosen.js.
export { renderTabDosen } from './dosen.js';
// Tab "Penilaian" instruktur dan halaman hasil peserta (migrasi 0014).
export { renderTabNilai } from './penilaian-dosen.js';
export { renderHasil } from './hasil.js';

// Hanya untuk uji lokal (server_uji): menghapus keadaan ujian akun ini di browser.
export function hapusLokal() { store.reset(); }
