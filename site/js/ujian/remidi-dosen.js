// Bagian "Remidi & Susulan" di tab Ujian instruktur (migrasi 0017_ujian_remidi.sql). Dosen mengisi batas lulus, sistem
// mencentang yang di bawah batas, dosen memeriksa lalu membuka remidi atau susulan dengan batas waktunya.
import * as server from './server.js';
import { hitung, nilaiBagi } from './logic/nilai.js';
import { nilaiAkhir, saranUlang } from './logic/remidi.js';
import { toCsv } from './logic/csv.js';
import { html, show, $, $$, ask, download } from './ui.js';

const fmt = (iso) => new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const keInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

// Urutan tabel: yang perlu tindakan dulu.
const URUT = { remidi: 0, 'belum-dinilai': 1, susulan: 2, '': 3 };

// asal/ulang = entri index.json; exam* = definisi ujian lengkap; sesi = semua sesi mata kuliah; profil = daftar profil.
export async function pasangRemidi(wadah, { kuliah, asal, ulang, examAsal, examUlang, sesi, profil }) {
  const mk = kuliah.id;
  let atur, daftar, nilaiAsal, nilaiUlang;
  let semua = false; // tampilkan juga yang lulus

  async function muat() {
    const peta = (rows) => new Map(rows.map((r) => [r.user_id, r]));
    const [a, d, n1, n2] = await Promise.all([server.bacaAtur(mk, asal.id), server.bacaRemidi(mk, asal.id), server.bacaNilai(mk, asal.id), server.bacaNilai(mk, ulang.id)]);
    atur = a; daftar = peta(d); nilaiAsal = peta(n1); nilaiUlang = peta(n2);
  }

  const nilaiDari = (exam, n) => {
    if (!n || !exam) return { nilai: null, draf: false };
    const v = nilaiBagi(hitung(exam, n.ai, n.dosen), n.dosen);
    return { nilai: v, draf: v !== null && n.status !== 'disetujui' };
  };

  function baris() {
    const ikut = new Set(sesi.filter((s) => s.ujian_id === asal.id).map((s) => s.user_id));
    const sudahUlang = new Set(sesi.filter((s) => s.ujian_id === ulang.id).map((s) => s.user_id));
    // Calon susulan: hanya peserta dari kelas yang memang mengikuti ujian ini.
    const kelas = new Set(sesi.filter((s) => s.ujian_id === asal.id).map((s) => s.kelas));
    return profil.filter((p) => p.peran !== 'instruktur' && (ikut.has(p.id) || daftar.has(p.id) || kelas.has(p.kelas))).map((p) => {
      const d = daftar.get(p.id) || null;
      const u = nilaiDari(examAsal, nilaiAsal.get(p.id));
      const r = nilaiDari(examUlang, nilaiUlang.get(p.id));
      const jenis = d?.jenis || (ikut.has(p.id) ? 'remidi' : 'susulan');
      const saran = saranUlang({ ikut: ikut.has(p.id), utsNilai: u.nilai, batas: atur?.batas_lulus });
      const akhir = nilaiAkhir({ jenis, utsNilai: u.nilai, ulangNilai: r.nilai, batas: atur?.batas_lulus, batasi: atur ? atur.batasi : true, tetap: d?.nilai_akhir });
      return { p, d, jenis, saran, uts: u, ulang: r, sudah: sudahUlang.has(p.id), akhir };
    }).sort((a, b) => URUT[a.saran] - URUT[b.saran] || (a.p.kelas || '').localeCompare(b.p.kelas || '') || (a.p.nama || '').localeCompare(b.p.nama || ''));
  }

  const KET = { remidi: ['warn', 'Di bawah batas'], susulan: ['bad', 'Belum ikut'], 'belum-dinilai': ['', 'Belum dinilai'], '': ['ok', 'Lulus'] };

  function statusBuka(b) {
    if (!b.d) return html`<span class="muted small">belum dibuka</span>`;
    const t = Date.now();
    const s = b.sudah ? ['ok', 'sudah mengerjakan'] : t < Date.parse(b.d.buka) ? ['warn', `buka ${fmt(b.d.buka)}`] : t < Date.parse(b.d.tutup) ? ['ok', `dibuka s.d. ${fmt(b.d.tutup)}`] : ['', 'ditutup, belum dikerjakan'];
    return html`<span class="badge">${b.d.jenis}</span> <span class="badge ${s[0]}">${s[1]}</span>`;
  }

  function gambar(pesan) {
    const rows = baris();
    const tampil = rows.filter((b) => semua || b.d || b.saran !== '');
    const jumlah = (s) => rows.filter((b) => b.saran === s).length;
    const sekarang = new Date();
    const besok = new Date(sekarang.getTime() + 3 * 86400000);
    show(wadah, html`
      <h3>Remidi &amp; Susulan</h3>
      <p class="small muted">Hanya peserta yang Anda buka di sini yang bisa mengerjakan <strong>${ulang.judul}</strong>. Nilai remidi diperiksa di tab Penilaian (pilih ${ulang.judul}). Yang dibandingkan adalah nilai yang dibagikan ke peserta. <a href="#k/${mk}/ujian/${ulang.id}">Coba ujiannya</a></p>
      <form class="uj-form" data-atur-lulus>
        <label class="field"><span>Batas lulus (0–100)</span><input type="number" name="batas" min="0" max="100" step="1" required value="${atur?.batas_lulus ?? ''}" placeholder="mis. 60"></label>
        <label class="field uj-cek"><input type="checkbox" name="batasi" ${atur && !atur.batasi ? '' : 'checked'}> <span>Nilai remidi paling tinggi sebesar batas lulus</span></label>
        <div class="field"><button class="btn" type="submit">Simpan aturan</button></div>
      </form>
      ${atur ? html`<p class="small">${jumlah('remidi')} di bawah batas · ${jumlah('susulan')} belum ikut · ${jumlah('belum-dinilai')} belum dinilai</p>` : html`<p class="callout warn small">Isi batas lulus dulu supaya peserta yang perlu remidi tercentang otomatis.</p>`}
      <label class="small"><input type="checkbox" data-semua ${semua ? 'checked' : ''}> Tampilkan juga yang lulus</label>
      ${tampil.length ? html`<div class="tablewrap"><table><thead><tr><th><input type="checkbox" data-pilih-semua aria-label="Pilih semua"></th><th>Peserta</th><th>${asal.jenis}</th><th>Keterangan</th><th>Remidi/susulan</th><th>Nilai ulang</th><th>Nilai akhir</th><th></th></tr></thead><tbody>
        ${tampil.map((b) => { const [c, l] = KET[b.saran]; return html`<tr>
          <td><input type="checkbox" data-pilih="${b.p.id}" aria-label="Pilih ${b.p.nama}" ${!b.d && b.saran === 'remidi' ? 'checked' : ''}></td>
          <td>${b.p.nama}<div class="small muted">${b.p.nim} · ${b.p.kelas}</div></td>
          <td>${b.uts.nilai ?? '–'}${b.uts.draf ? html` <span class="badge">draf</span>` : ''}</td>
          <td><span class="badge ${c}">${l}</span></td>
          <td>${statusBuka(b)}</td>
          <td>${b.ulang.nilai ?? '–'}${b.ulang.draf ? html` <span class="badge">draf</span>` : ''}</td>
          <td><strong>${b.akhir ?? '–'}</strong>${b.d?.nilai_akhir !== null && b.d?.nilai_akhir !== undefined ? html` <span class="badge info">manual</span>` : ''}${b.d?.catatan ? html`<div class="small muted">${b.d.catatan}</div>` : ''}</td>
          <td>${b.d ? html`<button class="btn btn-sm btn-ghost" type="button" data-ubah="${b.p.id}">Ubah nilai</button>` : ''}</td></tr>`; })}
      </tbody></table></div>` : html`<p class="small muted">Tidak ada peserta yang perlu remidi atau susulan.</p>`}
      <form class="uj-form" data-buka>
        <label class="field"><span>Buka</span><input type="datetime-local" name="buka" value="${keInput(sekarang)}" required></label>
        <label class="field"><span>Tutup</span><input type="datetime-local" name="tutup" value="${keInput(besok)}" required></label>
        <div class="field"><button class="btn btn-primary" type="submit">Buka untuk yang dicentang</button></div>
        <div class="field"><button class="btn btn-ghost" type="button" data-batalkan>Batalkan yang dicentang</button></div>
      </form>
      <div class="row"><button class="btn btn-sm" type="button" data-csv-akhir>Unduh nilai akhir (CSV)</button></div>
      <div data-pesan-remidi>${pesan ? html`<p class="callout ${pesan[0]}" role="status">${pesan[1]}</p>` : ''}</div>`);
    pasang(rows);
  }

  const lapor = (jenis, teks) => show($('[data-pesan-remidi]', wadah), html`<p class="callout ${jenis}" role="alert">${teks}</p>`);
  const jalankan = async (fn, teks) => {
    try { await fn(); await muat(); gambar(['ok', teks]); } catch (e) { lapor('bad', e.message); }
  };

  function dialogNilai(b) {
    const dlg = document.createElement('dialog');
    dlg.className = 'uj-dlg';
    dlg.innerHTML = html`<form class="dialog-body uj"><strong>Nilai akhir ${b.p.nama}</strong>
      <label class="field"><span>Tetapkan sendiri (kosong = ikut aturan)</span><input type="number" name="nilai" min="0" max="100" step="1" value="${b.d.nilai_akhir ?? ''}"></label>
      <label class="field"><span>Catatan (hanya dosen)</span><textarea name="catatan" rows="3" maxlength="500">${b.d.catatan || ''}</textarea></label>
      <div class="row"><button class="btn btn-primary" type="submit">Simpan</button><button class="btn btn-ghost" type="button" data-batal>Batal</button></div></form>`.s;
    dlg.querySelector('[data-batal]').addEventListener('click', () => dlg.close());
    dlg.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const nilai = String(f.get('nilai')).trim();
      dlg.close();
      jalankan(() => server.simpanRemidi([{ matakuliah_id: mk, ujian_id: asal.id, user_id: b.p.id, jenis: b.d.jenis, buka: b.d.buka, tutup: b.d.tutup, nilai_akhir: nilai === '' ? null : Number(nilai), catatan: String(f.get('catatan')).trim() || null }]), `Nilai akhir ${b.p.nama} disimpan.`);
    });
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  function pasang(rows) {
    const cari = (id) => rows.find((b) => b.p.id === id);
    const dipilih = () => $$('[data-pilih]', wadah).filter((el) => el.checked).map((el) => cari(el.dataset.pilih));
    $('[data-semua]', wadah).addEventListener('change', (e) => { semua = e.target.checked; gambar(); });
    $('[data-pilih-semua]', wadah)?.addEventListener('change', (e) => { $$('[data-pilih]', wadah).forEach((el) => { el.checked = e.target.checked; }); });
    $$('[data-ubah]', wadah).forEach((el) => el.addEventListener('click', () => dialogNilai(cari(el.dataset.ubah))));
    $('[data-atur-lulus]', wadah).addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      jalankan(() => server.simpanAtur({ matakuliah_id: mk, ujian_id: asal.id, batas_lulus: Number(f.get('batas')), batasi: f.get('batasi') === 'on' }), 'Aturan disimpan.');
    });
    $('[data-buka]', wadah).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const buka = new Date(f.get('buka')), tutup = new Date(f.get('tutup'));
      if (!(tutup > buka)) { lapor('bad', 'Waktu tutup harus setelah waktu buka.'); return; }
      const pilih = dipilih();
      if (!pilih.length) { lapor('warn', 'Centang peserta dulu.'); return; }
      const susulan = pilih.filter((b) => b.jenis === 'susulan').length;
      if (!(await ask(`Buka ${ulang.judul} untuk ${pilih.length} peserta (${pilih.length - susulan} remidi, ${susulan} susulan), ${fmt(buka)} sampai ${fmt(tutup)}?`, 'Buka'))) return;
      jalankan(() => server.simpanRemidi(pilih.map((b) => ({ matakuliah_id: mk, ujian_id: asal.id, user_id: b.p.id, jenis: b.jenis, buka: buka.toISOString(), tutup: tutup.toISOString(), nilai_akhir: b.d?.nilai_akhir ?? null, catatan: b.d?.catatan ?? null }))), `Dibuka untuk ${pilih.length} peserta.`);
    });
    $('[data-batalkan]', wadah).addEventListener('click', async () => {
      const pilih = dipilih().filter((b) => b.d);
      if (!pilih.length) { lapor('warn', 'Centang peserta yang sudah dibuka dulu.'); return; }
      if (!(await ask(`Batalkan untuk ${pilih.length} peserta? Mereka tidak bisa memulai lagi. Jawaban yang sudah dikerjakan tidak dihapus; nilai manual dan catatannya hilang.`, 'Batalkan'))) return;
      jalankan(async () => { for (const b of pilih) await server.hapusRemidi(mk, asal.id, b.p.id); }, `${pilih.length} peserta dibatalkan.`);
    });
    $('[data-csv-akhir]', wadah).addEventListener('click', () => {
      download(`nilai-akhir-${mk}-${asal.id}.csv`, toCsv(rows, [
        { label: 'nama', get: (b) => b.p.nama }, { label: 'nim', get: (b) => b.p.nim }, { label: 'kelas', get: (b) => b.p.kelas },
        { label: asal.id, get: (b) => b.uts.nilai ?? '' }, { label: 'jenis', get: (b) => b.d?.jenis || '' }, { label: 'nilai_ulang', get: (b) => b.ulang.nilai ?? '' },
        { label: 'nilai_akhir', get: (b) => b.akhir ?? '' }, { label: 'catatan', get: (b) => b.d?.catatan || '' },
      ]), 'text/csv');
    });
  }

  show(wadah, html`<p class="small muted">Memuat remidi dan susulan…</p>`);
  try { await muat(); } catch (e) {
    show(wadah, html`<h3>Remidi &amp; Susulan</h3><p class="callout warn small">${e.jenis === 'belum-siap' || /ujian_atur|ujian_remidi/.test(e.message) ? 'Belum siap di server: jalankan supabase/migrations/0017_ujian_remidi.sql.' : e.message}</p>`);
    return;
  }
  gambar();
}
