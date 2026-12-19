// Tab "Penilaian" di dashboard instruktur (migrasi 0014_penilaian.sql): menyusun berkas untuk dinilai AI, mengunggah
// hasilnya, memeriksa dan mengoreksi nilai serta alasannya, menyetujui, dan menerbitkan per kelas atau per peserta.
// Hasil tidak terlihat peserta sebelum DISETUJUI dan DITERBITKAN; aturan itu ditegakkan database, bukan halaman ini.
import * as server from './server.js';
import { muatIndeks } from './data.js';
import { setBahasa } from './bahasa.js';
import { getRunner } from './runner.js';
import { toCsv } from './logic/csv.js';
import {
  KONSISTENSI_LABEL, daftarButir, salinanSesi, ujiKode, entriPeserta, susunBerkas, periksaHasil, hitung, susunTampil, ringkasKelas, statusTerbit,
  PILIHAN_BAGI, opsiBagi, nilaiBagi, daftarTanda, pesanOtomatis,
} from './logic/nilai.js';
import { htmlHasil } from './hasil.js';
import { html, show, $, $$, ask, download, numbered } from './ui.js';

const STATUS = { belum: ['', 'Belum dinilai'], draf: ['warn', 'Draf'], disetujui: ['ok', 'Disetujui'] };
const TANPA_KELAS = '(tanpa kelas)';
const ingat = { ujian: '', kelas: '', status: '', cari: '', dosen: false, catatan: true };

async function ambilJson(path) {
  const r = await fetch(path, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  return r.json();
}

export async function renderTabNilai({ main, kepala, kuliah }) {
  const isi = document.createElement('div');
  isi.className = 'uj uj-nilai';
  main.replaceChildren(kepala, isi);
  show(isi, html`<section class="card"><p class="muted">Memuat data penilaian…</p></section>`);

  let daftar;
  try { daftar = await muatIndeks(kuliah.id, kuliah.ujian === true); } catch { daftar = []; }
  if (!daftar.length) { show(isi, html`<section class="card"><p class="muted">Belum ada ujian untuk mata kuliah ini.</p></section>`); return; }
  if (!daftar.some((u) => u.id === ingat.ujian)) ingat.ujian = (daftar.find((u) => !u.latihan) || daftar[0]).id;

  let exam = null;
  let d = null; // { sesi, nilai: Map, terbit: [], kelas, profil: Map }
  let buka = null; // id peserta yang sedang diperiksa
  let pesanTunda = null;
  const dipilih = new Set(); // peserta yang dicentang untuk tindakan massal

  const kunciBaris = () => ({ matakuliah_id: kuliah.id, ujian_id: ingat.ujian });

  async function muat() {
    const dir = `data/kuliah/${kuliah.id}/ujian/${ingat.ujian}`;
    const [e, tasks, theory] = await Promise.all(['exam', 'tasks', 'theory'].map((f) => ambilJson(`${dir}/${f}.json`)));
    const teori = e.soalDiServer ? (await server.soal(kuliah.id, ingat.ujian)).questions : theory.questions;
    exam = { ...e, language: kuliah.bahasa || 'python', tasks: tasks.tasks.filter((t) => e.config.activeTasks.includes(t.id)), theory: teori };
    const [sesi, nilai, terbit, kelas, profil] = await Promise.all([
      server.bacaSesiNilai(kuliah.id, ingat.ujian), server.bacaNilai(kuliah.id, ingat.ujian), server.bacaTerbit(kuliah.id, ingat.ujian),
      server.bacaAnalisisKelas(kuliah.id, ingat.ujian), server.bacaProfil(),
    ]);
    d = { sesi, nilai: new Map(nilai.map((n) => [n.user_id, n])), terbit, kelas, profil: new Map(profil.map((p) => [p.id, p])) };
  }

  // Satu baris per peserta yang sudah mengumpulkan Tahap 1.
  function semuaBaris() {
    return d.sesi.filter((s) => s.terkunci_pada).map((s) => {
      const p = d.profil.get(s.user_id) || {};
      const n = d.nilai.get(s.user_id) || null;
      const h = hitung(exam, n?.ai, n?.dosen);
      const status = !n || h.nilai === null ? 'belum' : n.status;
      const t = statusTerbit(d.terbit, s.user_id, s.kelas);
      const sal = salinanSesi(s, exam);
      const tanda = daftarTanda(s, sal, h).map((x) => x.dosen);
      return {
        uid: s.user_id, nama: p.nama || '(profil tidak terbaca)', nim: p.nim || '', peran: p.peran || 'peserta', kelas: s.kelas || TANPA_KELAS, sesi: s, n, hitung: h, status,
        terbit: t, terlihat: status === 'disetujui' && t.boleh && !!n?.tampil, dibaca: !!n?.dibaca_pada, tanda, sal,
        opsi: opsiBagi(n?.dosen), dibagi: status === 'belum' ? null : nilaiBagi(h, n?.dosen),
      };
    }).filter((b) => ingat.dosen || b.peran !== 'instruktur').sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama));
  }
  const saring = (rows) => rows.filter((b) => (!ingat.kelas || b.kelas === ingat.kelas) && (!ingat.status || b.status === ingat.status)
    && (!ingat.cari || `${b.nama} ${b.nim}`.toLowerCase().includes(ingat.cari.toLowerCase())));

  const barisSimpan = (b, ubahan) => {
    const n = b.n || {};
    const ai = ubahan.ai ?? n.ai ?? {};
    const dosen = ubahan.dosen ?? n.dosen ?? {};
    const tampil = susunTampil({ exam, sesi: b.sesi, ai, dosen, disusun: new Date().toISOString() });
    const status = ubahan.status ?? n.status ?? 'draf';
    return { user_id: b.uid, ...kunciBaris(), ai, dosen, tampil, status: tampil ? status : 'draf' };
  };
  const kirimNilai = async (rows) => { for (let i = 0; i < rows.length; i += 20) await server.simpanNilai(rows.slice(i, i + 20)); };

  const pesan = (jenis, teks) => { const el = $('[data-pesan]', isi); if (el) show(el, html`<div class="callout ${jenis}" role="${jenis === 'bad' ? 'alert' : 'status'}">${teks}</div>`); };

  async function kerjakan(tombol, fn) {
    if (tombol) tombol.disabled = true;
    try { await fn(); } catch (e) {
      pesan('bad', e.jenis === 'belum-siap' ? 'Server belum siap: jalankan supabase/migrations/0014_penilaian.sql di Supabase SQL Editor, lalu muat ulang.' : e.message);
    }
    if (tombol && tombol.isConnected) tombol.disabled = false;
  }
  async function segarkan(teks) { await muat(); pesanTunda = teks || null; gambar(); }

  // ---------- berkas untuk dinilai ----------
  async function unduhBerkas() {
    const rows = semuaBaris();
    if (!rows.length) { pesan('warn', 'Belum ada peserta yang mengumpulkan Tahap 1 pada ujian ini.'); return; }
    pesan('', 'Mengambil kunci ujian dan menyiapkan penjalan…');
    const kunci = await server.kunciDosen(kuliah.id, ingat.ujian);
    if (!kunci) throw new Error('Kunci ujian ini belum dipasang di server (kunci/ujian_kunci.sql).');
    const lengkap = {
      ...exam,
      tasks: exam.tasks.map((t) => ({ ...t, ...(kunci.tasks || {})[t.id] })),
      theory: exam.theory.map((q) => ({ ...q, ...(kunci.theory || {})[q.id] })),
    };
    setBahasa(kuliah.bahasa);
    const runner = getRunner();
    if (lengkap.tasks.length) await runner.whenReady();
    const peserta = [];
    for (const [i, b] of rows.entries()) {
      pesan('', `Menjalankan ulang tes: peserta ${i + 1} dari ${rows.length}. Biarkan halaman ini terbuka.`);
      const tes = {};
      for (const t of lengkap.tasks) tes[t.id] = await ujiKode(b.sesi.snapshot?.code?.[t.id], t, (c, masukan) => runner.run(c, masukan));
      peserta.push(entriPeserta(b.sesi, lengkap, tes));
    }
    const berkas = susunBerkas({ mk: kuliah.id, ujian: ingat.ujian, exam: lengkap, peserta, dibuat: new Date().toISOString() });
    download(`penilaian-${kuliah.id}-${ingat.ujian}.json`, JSON.stringify(berkas, null, 1), 'application/json');
    pesan('ok', `Berkas ${peserta.length} peserta terunduh (tanpa nama dan NIM). Berkas ini memuat kunci jawaban: simpan di folder kunci/penilaian/ dan jangan dibagikan.`);
  }

  async function unggah(berkas) {
    let obj;
    try { obj = JSON.parse(await berkas.text()); } catch { throw new Error('Berkas bukan JSON yang bisa dibaca.'); }
    const rows = semuaBaris();
    const peta = new Map(rows.map((b) => [b.uid, b]));
    const r = periksaHasil(obj, { mk: kuliah.id, ujian: ingat.ujian, exam, sah: new Set(peta.keys()) });
    if (!r.baris.length) throw new Error(r.galat.join(' ') || 'Tidak ada peserta di berkas ini.');
    const turun = r.baris.filter((x) => peta.get(x.id).status === 'disetujui').length;
    const tanya = `Isi penilaian AI untuk ${r.baris.length} peserta? Semuanya masuk sebagai DRAF (tidak terlihat peserta sampai Anda setujui).${turun ? ` ${turun} peserta yang sudah disetujui kembali menjadi draf.` : ''} Koreksi Anda yang sudah ada tetap dipakai.${r.galat.length ? ` ${r.galat.length} entri dilewati: ${r.galat.slice(0, 3).join(' ')}` : ''}`;
    if (!(await ask(tanya, 'Isi sebagai draf'))) return;
    await kirimNilai(r.baris.map((x) => barisSimpan(peta.get(x.id), { ai: x.ai, status: 'draf' })));
    if (r.kelas) await server.simpanAnalisisKelas(kuliah.id, ingat.ujian, { teks: r.kelas.teks, diimpor: new Date().toISOString() });
    await segarkan(['ok', `${r.baris.length} peserta terisi sebagai draf. Periksa, koreksi bila perlu, lalu setujui dan terbitkan.`]);
  }

  // Menyetujui dan menyegarkan salinan peserta (supaya pilihan terbaru yang tampil). Baris yang sudah sama tidak ditulis ulang.
  const sidik = (t) => JSON.stringify(t ? { ...t, disusun: null } : null);
  async function setujuiBanyak(rows, tanya) {
    if (tanya && !(await ask(tanya, 'Setujui'))) return false;
    const kirim = rows.filter((b) => b.status !== 'belum')
      .map((b) => ({ b, baris: barisSimpan(b, { status: 'disetujui' }) }))
      .filter((x) => x.b.status !== 'disetujui' || sidik(x.baris.tampil) !== sidik(x.b.n?.tampil))
      .map((x) => x.baris);
    if (kirim.length) await kirimNilai(kirim);
    return true;
  }

  // ---------- pilihan yang dibagikan, tunda, dan sebar ----------
  const ubahDosen = (b, fn) => {
    const dosen = JSON.parse(JSON.stringify(b.n?.dosen || {}));
    fn(dosen);
    return barisSimpan(b, { dosen });
  };
  const ringkasBagi = (rows) => {
    const s1 = rows.filter((b) => b.opsi.pakai === 's1').length;
    const tanda = rows.filter((b) => b.opsi.tanda).length;
    return `${s1} memakai Tahap 1 murni, ${rows.length - s1} memakai nilai akhir, ${tanda} menyertakan tanda`;
  };

  async function sebarSemua(rows) {
    const bisa = rows.filter((b) => b.status !== 'belum' && b.terbit.sumber !== 'ditahan');
    const tunda = rows.filter((b) => b.terbit.sumber === 'ditahan').length;
    const belum = rows.filter((b) => b.status === 'belum').length;
    if (!bisa.length) { pesan('warn', 'Belum ada nilai yang bisa disebarkan.'); return; }
    if (!(await ask(`Sebarkan hasil ke semua kelas? ${bisa.length} peserta akan bisa melihat hasilnya (${ringkasBagi(bisa)}). Draf ikut disetujui, termasuk yang belum Anda periksa.${tunda ? ` ${tunda} peserta ditunda dan tidak melihat.` : ''}${belum ? ` ${belum} belum dinilai.` : ''}`, 'Sebarkan'))) return;
    await setujuiBanyak(bisa);
    for (const k of new Set(bisa.map((b) => b.kelas))) {
      if (k !== TANPA_KELAS) await server.simpanTerbit({ ...kunciBaris(), jenis: 'kelas', sasaran: k, terbit: true });
    }
    for (const b of bisa.filter((x) => x.kelas === TANPA_KELAS)) await server.simpanTerbit({ ...kunciBaris(), jenis: 'peserta', sasaran: b.uid, terbit: true });
    await segarkan(['ok', `Hasil disebarkan ke ${bisa.length} peserta.${tunda ? ` ${tunda} masih ditunda.` : ''}`]);
  }

  async function tunda(rows) {
    if (!rows.length) { pesan('warn', 'Centang peserta yang ingin ditunda dulu.'); return; }
    const kini = rows.filter((b) => b.terlihat).length;
    if (!(await ask(`Tunda penyebaran untuk ${rows.length} peserta?${kini ? ` ${kini} di antaranya sedang bisa melihat hasil dan akan disembunyikan.` : ''}`, 'Tunda'))) return;
    for (const b of rows) await server.simpanTerbit({ ...kunciBaris(), jenis: 'peserta', sasaran: b.uid, terbit: false });
    dipilih.clear();
    await segarkan(['ok', `${rows.length} peserta ditunda.`]);
  }

  async function lepasTunda(rows) {
    const ditunda = rows.filter((b) => b.terbit.sumber === 'ditahan');
    if (!ditunda.length) { pesan('warn', 'Tidak ada peserta tertunda di antara yang dipilih.'); return; }
    const kelasTerbit = (b) => !!d.terbit.find((t) => t.jenis === 'kelas' && t.sasaran === b.kelas)?.terbit;
    const langsung = ditunda.filter((b) => b.status !== 'belum' && kelasTerbit(b));
    if (!(await ask(`Lepas tunda ${ditunda.length} peserta?${langsung.length ? ` ${langsung.length} langsung bisa melihat hasilnya karena kelasnya sudah disebarkan.` : ' Mereka melihat hasil setelah kelasnya disebarkan.'}`, 'Lepas tunda'))) return;
    await setujuiBanyak(langsung);
    for (const b of ditunda) await server.hapusTerbit(kuliah.id, ingat.ujian, 'peserta', b.uid);
    dipilih.clear();
    await segarkan(['ok', `Tunda dilepas untuk ${ditunda.length} peserta.`]);
  }

  async function terapkanPilihan(rows, ubahan) {
    const sasaran = rows.filter((b) => b.status !== 'belum');
    if (!sasaran.length) { pesan('warn', 'Tidak ada peserta yang bisa diubah.'); return; }
    if (!Object.keys(ubahan).length) { pesan('warn', 'Pilih dulu apa yang ingin diubah.'); return; }
    const terlihat = sasaran.filter((b) => b.terlihat).length;
    const daftarUbah = Object.entries(ubahan).map(([k, v]) => (k === 'pakai' ? `nilai dibagikan: ${PILIHAN_BAGI[v]}` : `${{ perSoal: 'nilai per soal', tahap2: 'rincian Tahap 2', tanda: 'tanda pelaksanaan' }[k]}: ${v ? 'disertakan' : 'tidak disertakan'}`)).join('; ');
    if (!(await ask(`Terapkan ke ${sasaran.length} peserta? ${daftarUbah}. Skor tidak berubah.${terlihat ? ` ${terlihat} peserta sedang melihat hasilnya, jadi perubahan langsung terlihat.` : ''}`, 'Terapkan'))) return;
    await kirimNilai(sasaran.map((b) => ubahDosen(b, (dosen) => {
      for (const [k, v] of Object.entries(ubahan)) {
        if (k === 'pakai') dosen.pakai = v;
        else dosen.bagikan = { ...(dosen.bagikan || {}), [k]: v };
      }
    })));
    await segarkan(['ok', `Pilihan diterapkan ke ${sasaran.length} peserta.`]);
  }

  // Pratinjau persis seperti halaman peserta, memakai pilihan yang sedang berlaku (atau yang sedang diisi). Tidak menyimpan.
  function bukaPratinjau(b, dosen) {
    const t = susunTampil({ exam, sesi: b.sesi, ai: b.n?.ai || {}, dosen });
    if (!t) throw new Error('Isi skor semua soal dulu.');
    const keadaan = b.terlihat ? 'sedang terlihat oleh peserta' : 'belum terlihat oleh peserta';
    const dlg = document.createElement('dialog');
    dlg.className = 'uj-dlg uj-dlg-lebar';
    dlg.innerHTML = html`<div class="dialog-body uj"><div class="row between"><strong>Pratinjau: yang dilihat ${b.nama}</strong><button class="btn btn-sm" type="button">Tutup</button></div><p class="small muted">Hanya pratinjau, tidak ada yang disimpan atau dikirim. Saat ini ${keadaan}.</p>${htmlHasil(t)}</div>`.s;
    dlg.querySelector('button').addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
    dlg.scrollTop = 0;
  }

  function dialogCatatan(b) {
    const otomatis = pesanOtomatis(b.hitung, b.opsi.pakai);
    const dlg = document.createElement('dialog');
    dlg.className = 'uj-dlg uj-dlg-lebar';
    dlg.innerHTML = html`<div class="dialog-body uj"><strong>Catatan untuk ${b.nama} · nilai dibagikan ${b.dibagi}</strong>
      <p class="small muted">Dibaca peserta. Bawaannya disusun otomatis dari nilai per soal; ubah sesukamu.${b.terlihat ? ' Peserta ini sedang melihat hasilnya, jadi perubahan langsung terlihat.' : ''}</p>
      <textarea rows="12" data-teks style="width:100%">${b.n?.dosen?.pesan || otomatis}</textarea>
      <div class="row"><button class="btn btn-primary" type="button" data-ok>Simpan catatan</button><button class="btn" type="button" data-lihat>Pratinjau</button><button class="btn" type="button" data-oto>Pakai catatan otomatis</button><button class="btn btn-ghost" type="button" data-batal>Batal</button></div></div>`.s;
    const teks = dlg.querySelector('[data-teks]');
    dlg.querySelector('[data-oto]').addEventListener('click', () => { teks.value = otomatis; });
    // Pratinjau memakai teks yang sedang diketik, sebelum disimpan.
    dlg.querySelector('[data-lihat]').addEventListener('click', () => kerjakan(null, async () => bukaPratinjau(b, { ...(b.n?.dosen || {}), pesan: teks.value.trim() })));
    dlg.querySelector('[data-batal]').addEventListener('click', () => dlg.close());
    dlg.querySelector('[data-ok]').addEventListener('click', () => {
      const isiCatatan = teks.value.trim();
      dlg.close();
      kerjakan(null, async () => {
        await server.simpanNilai([ubahDosen(b, (dosen) => { if (!isiCatatan || isiCatatan === otomatis.trim()) delete dosen.pesan; else dosen.pesan = isiCatatan; })]);
        await segarkan(['ok', `Catatan ${b.nama} disimpan.`]);
      });
    });
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  function unduhCsv() {
    const butir = daftarButir(exam);
    const kolom = [
      { label: 'nama', get: (b) => b.nama }, { label: 'nim', get: (b) => b.nim }, { label: 'kelas', get: (b) => b.kelas },
      ...butir.map((q) => ({ label: q.id, get: (b) => b.hitung.butir.find((x) => x.id === q.id)?.skor ?? '' })),
      { label: 'tahap1', get: (b) => b.hitung.s1 ?? '' }, { label: 'tahap2', get: (b) => b.hitung.tahap2.skor ?? '' }, { label: 'nilai', get: (b) => b.hitung.nilai ?? '' },
      { label: 'nilai_dibagikan', get: (b) => b.dibagi ?? '' }, { label: 'sumber_nilai', get: (b) => PILIHAN_BAGI[b.opsi.pakai] }, { label: 'tanda_dibagikan', get: (b) => (b.opsi.tanda ? 'ya' : 'tidak') }, { label: 'ditunda', get: (b) => (b.terbit.sumber === 'ditahan' ? 'ya' : 'tidak') },
      { label: 'catatan_peserta', get: (b) => (b.status === 'belum' ? '' : b.n?.dosen?.pesan || pesanOtomatis(b.hitung, b.opsi.pakai)) },
      { label: 'status', get: (b) => STATUS[b.status][1] }, { label: 'terlihat_peserta', get: (b) => (b.terlihat ? 'ya' : 'tidak') }, { label: 'tanda', get: (b) => b.tanda.join('; ') },
    ];
    download(`nilai-${kuliah.id}-${ingat.ujian}.csv`, toCsv(semuaBaris(), kolom), 'text/csv');
  }

  // ---------- tampilan daftar ----------
  function htmlRingkasan(rows) {
    const r = ringkasKelas(rows, exam);
    const belumKumpul = d.sesi.filter((s) => !s.terkunci_pada && (ingat.dosen || d.profil.get(s.user_id)?.peran !== 'instruktur')).length;
    const maks = Math.max(1, ...r.sebaran.map((x) => x.n));
    const perlu = rows.filter((b) => b.tanda.length);
    const stat = (v, l) => html`<div class="card stat"><div class="v num">${v ?? '–'}</div><div class="l">${l}</div></div>`;
    return html`
      <div class="grid g4">
        ${stat(r.peserta, `mengumpulkan Tahap 1${belumKumpul ? ` (${belumKumpul} lagi belum)` : ''}`)}
        ${stat(r.dinilai, `sudah dinilai · ${r.disetujui} disetujui`)}
        ${stat(r.terlihat, 'sudah terlihat oleh peserta')}
        ${stat(r.rata, r.dinilai ? `rata-rata nilai akhir · median ${r.median} · ${r.min}–${r.maks}` : 'rata-rata nilai akhir')}
        ${stat(r.rataBagi, 'rata-rata nilai yang dibagikan')}
      </div>
      ${r.dinilai ? html`<section class="card"><h2>Analisis kelas</h2>
        <div class="grid g2">
          <div><h3>Sebaran nilai</h3>${r.sebaran.map((x) => html`<div class="uj-sebar"><span>${x.label}</span><i style="width:${Math.round((x.n / maks) * 100)}%"></i><b>${x.n}</b></div>`)}</div>
          <div><h3>Rata-rata per soal</h3><div class="tablewrap"><table><tbody>${r.perSoal.map((q) => html`<tr><td>${q.judul}</td><td><strong>${q.rata ?? '–'}</strong></td></tr>`)}</tbody></table></div></div>
        </div>
        ${d.kelas?.teks ? html`<h3>Analisis dari AI</h3><div class="quote">${d.kelas.teks}</div>` : ''}
      </section>` : ''}
      ${perlu.length ? html`<details class="card"><summary><strong>Perlu perhatian</strong> <span class="badge warn">${perlu.length} peserta</span></summary>
        <p class="small muted">Petunjuk untuk diperiksa, bukan bukti kecurangan, dan tidak memotong nilai secara otomatis.</p>
        <ul class="small">${perlu.map((b) => html`<li><button class="btn btn-sm btn-ghost" type="button" data-periksa="${b.uid}">${b.nama}</button> ${b.tanda.join(', ')}</li>`)}</ul></details>` : ''}`;
  }

  function htmlTerbit(rows) {
    const kelas = [...new Set(rows.map((b) => b.kelas))].sort();
    if (!kelas.length) return '';
    return html`<section class="card"><h2>Terbitkan hasil</h2>
      <p class="small muted">Bawaannya tersembunyi. Peserta melihat hasilnya hanya bila nilainya disetujui dan diterbitkan untuk kelasnya (atau untuk dirinya, lewat tombol Periksa). Kelas yang dipakai adalah kelas yang tercatat saat ujian.</p>
      <div class="tablewrap"><table><thead><tr><th>Kelas</th><th>Mengumpulkan</th><th>Dinilai</th><th>Disetujui</th><th>Terlihat</th><th>Aturan kelas</th><th></th></tr></thead><tbody>
      ${kelas.map((k) => {
        const g = rows.filter((b) => b.kelas === k);
        const terbit = !!d.terbit.find((t) => t.jenis === 'kelas' && t.sasaran === k)?.terbit;
        const khusus = g.filter((b) => b.terbit.sumber === 'peserta' || b.terbit.sumber === 'ditahan').length;
        return html`<tr><td>${k}</td><td>${g.length}</td><td>${g.filter((b) => b.status !== 'belum').length}</td><td>${g.filter((b) => b.status === 'disetujui').length}</td><td>${g.filter((b) => b.terlihat).length}</td>
          <td><span class="badge ${terbit ? 'ok' : ''}">${terbit ? 'Terbit' : 'Tersembunyi'}</span>${khusus ? html` <span class="badge info">${khusus} diatur khusus</span>` : ''}</td>
          <td>${k === TANPA_KELAS ? html`<span class="small muted">terbitkan per peserta</span>` : html`<button class="btn btn-sm btn-primary" type="button" data-terbit-kelas="${k}">${terbit ? 'Setujui yang baru dinilai' : 'Setujui dan terbitkan'}</button>${terbit ? html` <button class="btn btn-sm" type="button" data-sembunyi-kelas="${k}">Sembunyikan</button>` : ''}`}</td></tr>`;
      })}</tbody></table></div></section>`;
  }

  // Tiap peserta dua baris: angka dan status, lalu catatan yang akan dibacanya beserta tombol tindakan.
  function htmlTabel(rows) {
    const t = saring(rows);
    const semuaDipilih = t.length > 0 && t.every((x) => dipilih.has(x.uid));
    return t.length ? html`<div class="tablewrap"><table class="uj-peserta"><thead><tr><th><input type="checkbox" data-pilih-semua aria-label="Pilih semua yang tampil" ${semuaDipilih ? 'checked' : ''}></th><th>Peserta</th><th>Tahap 1</th><th>Tahap 2</th><th>Nilai akhir</th><th>Dibagikan</th><th>Status</th><th>Tanda</th></tr></thead>
      ${t.map((b) => { const [c, l] = STATUS[b.status]; const ditunda = b.terbit.sumber === 'ditahan'; const diubah = !!b.n?.dosen?.pesan; const catatan = b.status === 'belum' ? '' : b.n?.dosen?.pesan || pesanOtomatis(b.hitung, b.opsi.pakai); return html`<tbody><tr class="uj-utama"><td rowspan="2"><input type="checkbox" data-pilih="${b.uid}" aria-label="Pilih ${b.nama}" ${dipilih.has(b.uid) ? 'checked' : ''}></td><td><strong>${b.nama}</strong>${b.peran === 'instruktur' ? html` <span class="badge info">dosen</span>` : ''}<span class="uj-identitas">${b.nim} · ${b.kelas}</span></td><td>${b.hitung.s1 ?? '–'}</td><td>${b.hitung.tahap2.skor ?? '–'}</td><td>${b.hitung.nilai ?? '–'}${b.hitung.ditetapkan ? html` <span class="badge info">manual</span>` : ''}</td>
        <td>${b.status === 'belum' ? '–' : html`<strong class="uj-bagi">${b.dibagi ?? '–'}</strong><select data-pakai="${b.uid}" aria-label="Nilai yang dibagikan untuk ${b.nama}">${Object.entries(PILIHAN_BAGI).map(([k, v]) => html`<option value="${k}" ${b.opsi.pakai === k ? 'selected' : ''}>${v}</option>`)}</select>`}</td>
        <td><span class="badge ${c}">${l}</span>${ditunda ? html` <span class="badge warn">ditunda</span>` : ''}<span class="uj-identitas">${b.terlihat ? `terlihat peserta, ${b.dibaca ? 'sudah dibuka' : 'belum dibuka'}` : 'belum terlihat peserta'}</span></td><td class="small">${b.tanda.join(', ')}${b.opsi.tanda && b.tanda.length ? html` <span class="badge info">ikut dibagikan</span>` : ''}</td></tr>
        <tr class="uj-baris-catatan"><td colspan="7">${catatan && ingat.catatan ? html`<div class="uj-catatan"><span class="uj-catatan-judul">Catatan yang dibaca peserta <span class="badge ${diubah ? 'info' : ''}">${diubah ? 'sudah Anda ubah' : 'otomatis'}</span></span><p>${catatan}</p></div>` : ''}
          <div class="uj-aksi">${b.status === 'belum' ? '' : html`<button class="btn btn-sm btn-primary" type="button" data-pratinjau-baris="${b.uid}">Pratinjau</button><button class="btn btn-sm" type="button" data-catatan="${b.uid}">Ubah catatan</button>`}<button class="btn btn-sm" type="button" data-periksa="${b.uid}">Periksa</button><button class="btn btn-sm btn-ghost" type="button" data-tunda="${b.uid}">${ditunda ? 'Lepas tunda' : 'Tunda'}</button></div></td></tr></tbody>`; })}
    </table></div>` : html`<p class="small muted">Tidak ada peserta yang cocok.</p>`;
  }

  function htmlAtur(rows) {
    if (!rows.some((b) => b.status !== 'belum')) return '';
    const sertakan = (nama, label) => html`<label class="field"><span>${label}</span><select name="${nama}"><option value="">(tidak diubah)</option><option value="ya">Sertakan</option><option value="tidak">Jangan sertakan</option></select></label>`;
    return html`<section class="card" data-atur><h2>Atur yang dibagikan</h2>
      <p class="small muted">Sekarang: ${ringkasBagi(rows.filter((b) => b.status !== 'belum'))}. Bawaannya <strong>Tahap 1 murni</strong>, tanpa rincian Tahap 2 dan tanpa tanda. Skor dan nilai akhir tidak berubah.</p>
      <div class="uj-isian">
        <label class="field"><span>Nilai yang dibagikan</span><select name="pakai"><option value="">(tidak diubah)</option>${Object.entries(PILIHAN_BAGI).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select></label>
        ${sertakan('perSoal', 'Nilai dan alasan per soal')}${sertakan('tahap2', 'Rincian Tahap 2')}${sertakan('tanda', 'Tanda pelaksanaan')}
      </div>
      <div class="row"><button class="btn" type="button" data-terapkan="semua">Terapkan ke semua peserta</button><button class="btn" type="button" data-terapkan="dipilih">Terapkan ke yang dicentang (<span data-jumlah>${dipilih.size}</span>)</button></div></section>`;
  }

  function gambarDaftar() {
    const rows = semuaBaris();
    const kelas = [...new Set(rows.map((b) => b.kelas))].sort();
    const u = daftar.find((x) => x.id === ingat.ujian);
    show(isi, html`
      <section class="card">
        <h2>Penilaian</h2>
        <p class="muted">Alurnya: <strong>unduh berkas</strong>, minta AI menilai, <strong>unggah hasilnya</strong>, periksa dan koreksi, lalu <strong>setujui dan terbitkan</strong>. Menilai sendiri tanpa AI juga bisa: tekan Periksa.</p>
        <div class="filters"><label>Ujian <select data-ujian-pilih>${daftar.map((x) => html`<option value="${x.id}" ${x.id === ingat.ujian ? 'selected' : ''}>${x.judul}</option>`)}</select></label>
          <label class="small"><input type="checkbox" data-sesi-dosen ${ingat.dosen ? 'checked' : ''}> Tampilkan sesi uji dosen</label></div>
        ${u?.latihan ? html`<p class="small muted">Ini simulasi (latihan); biasanya tidak perlu dinilai.</p>` : ''}
        <div class="row">
          <button class="btn btn-primary" type="button" data-unduh>1. Unduh berkas untuk dinilai</button>
          <label class="btn">2. Unggah hasil penilaian<input type="file" accept=".json,application/json" data-unggah hidden></label>
          <button class="btn btn-primary" type="button" data-sebar-semua>3. Sebarkan ke semua kelas</button>
          <button class="btn" type="button" data-setujui-semua>Setujui semua draf</button>
          <button class="btn btn-ghost" type="button" data-csv>Unduh nilai (CSV)</button>
          <button class="btn btn-ghost" type="button" data-segar>Muat ulang</button>
        </div>
        <div data-pesan style="margin-top:10px"></div>
      </section>
      ${htmlRingkasan(rows)}
      ${htmlAtur(rows)}
      ${htmlTerbit(rows)}
      <section class="card"><h2>Peserta</h2>
        ${rows.length ? html`<div class="filters">
          <select data-f="kelas" aria-label="Kelas"><option value="">Kelas: semua</option>${kelas.map((k) => html`<option value="${k}" ${ingat.kelas === k ? 'selected' : ''}>${k}</option>`)}</select>
          <select data-f="status" aria-label="Status"><option value="">Status: semua</option>${Object.entries(STATUS).map(([k, [, l]]) => html`<option value="${k}" ${ingat.status === k ? 'selected' : ''}>${l}</option>`)}</select>
          <input type="search" data-f="cari" placeholder="Cari nama atau NIM" value="${ingat.cari}" aria-label="Cari nama atau NIM"></div>
          <div class="row"><button class="btn btn-sm" type="button" data-tunda-pilih>Tunda yang dicentang</button><button class="btn btn-sm" type="button" data-lepas-pilih>Lepas tunda yang dicentang</button><span class="small muted"><span data-jumlah>${dipilih.size}</span> dicentang</span><label class="small"><input type="checkbox" data-lihat-catatan ${ingat.catatan ? 'checked' : ''}> Tampilkan catatan</label></div>
          <div data-tabel>${htmlTabel(rows)}</div>` : html`<p class="muted">Belum ada peserta yang mengumpulkan Tahap 1 pada ujian ini.</p>`}
      </section>`);

    const cari = (uid) => rows.find((b) => b.uid === uid);
    const hitungPilih = () => $$('[data-jumlah]', isi).forEach((el) => { el.textContent = dipilih.size; });
    const periksa = () => {
      $$('[data-periksa]', isi).forEach((b) => { b.onclick = () => { buka = b.dataset.periksa; gambar(); window.scrollTo(0, 0); }; });
      $$('[data-pilih]', isi).forEach((el) => { el.onchange = () => { if (el.checked) dipilih.add(el.dataset.pilih); else dipilih.delete(el.dataset.pilih); hitungPilih(); }; });
      const semua = $('[data-pilih-semua]', isi);
      if (semua) semua.onchange = () => { saring(rows).forEach((b) => (semua.checked ? dipilih.add(b.uid) : dipilih.delete(b.uid))); show($('[data-tabel]', isi), htmlTabel(rows)); periksa(); hitungPilih(); };
      $$('[data-pakai]', isi).forEach((el) => { el.onchange = () => { const b = cari(el.dataset.pakai); const v = el.value; kerjakan(el, async () => {
        if (b.terlihat && !(await ask(`${b.nama} sedang melihat hasilnya. Ganti nilai yang dibagikan menjadi ${PILIHAN_BAGI[v]}?`, 'Ganti'))) { el.value = b.opsi.pakai; return; }
        await server.simpanNilai([ubahDosen(b, (dosen) => { dosen.pakai = v; })]);
        await segarkan(['ok', `${b.nama}: yang dibagikan ${PILIHAN_BAGI[v]}.`]);
      }); }; });
      $$('[data-catatan]', isi).forEach((el) => { el.onclick = () => dialogCatatan(cari(el.dataset.catatan)); });
      $$('[data-pratinjau-baris]', isi).forEach((el) => { el.onclick = () => { const b = cari(el.dataset.pratinjauBaris); kerjakan(el, async () => bukaPratinjau(b, b.n?.dosen || {})); }; });
      $$('[data-tunda]', isi).forEach((el) => { el.onclick = () => { const b = cari(el.dataset.tunda); kerjakan(el, () => (b.terbit.sumber === 'ditahan' ? lepasTunda([b]) : tunda([b]))); }; });
    };
    periksa();
    $('[data-lihat-catatan]', isi)?.addEventListener('change', (e) => { ingat.catatan = e.target.checked; show($('[data-tabel]', isi), htmlTabel(rows)); periksa(); });
    const terpilih = () => rows.filter((b) => dipilih.has(b.uid));
    $('[data-sebar-semua]', isi).addEventListener('click', (e) => kerjakan(e.currentTarget, () => sebarSemua(rows)));
    $('[data-tunda-pilih]', isi)?.addEventListener('click', (e) => kerjakan(e.currentTarget, () => tunda(terpilih())));
    $('[data-lepas-pilih]', isi)?.addEventListener('click', (e) => kerjakan(e.currentTarget, () => lepasTunda(terpilih())));
    $$('[data-terapkan]', isi).forEach((el) => el.addEventListener('click', () => kerjakan(el, () => {
      const kotak = $('[data-atur]', isi);
      const ubahan = {};
      for (const nama of ['pakai', 'perSoal', 'tahap2', 'tanda']) {
        const v = $(`[name=${nama}]`, kotak).value;
        if (v) ubahan[nama] = nama === 'pakai' ? v : v === 'ya';
      }
      return terapkanPilihan(el.dataset.terapkan === 'semua' ? rows : terpilih(), ubahan);
    })));
    $('[data-ujian-pilih]', isi).addEventListener('change', (e) => { ingat.ujian = e.target.value; ingat.kelas = ''; ingat.status = ''; buka = null; kerjakan(null, () => segarkan()); });
    $('[data-sesi-dosen]', isi).addEventListener('change', (e) => { ingat.dosen = e.target.checked; gambar(); });
    $('[data-unduh]', isi).addEventListener('click', (e) => kerjakan(e.currentTarget, unduhBerkas));
    $('[data-unggah]', isi).addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) kerjakan(null, () => unggah(f)); });
    $('[data-segar]', isi).addEventListener('click', (e) => kerjakan(e.currentTarget, () => segarkan()));
    $('[data-csv]', isi).addEventListener('click', unduhCsv);
    $('[data-setujui-semua]', isi).addEventListener('click', (e) => kerjakan(e.currentTarget, async () => {
      const n = rows.filter((b) => b.status === 'draf').length;
      if (!n) { pesan('warn', 'Tidak ada nilai draf.'); return; }
      const tampil = rows.filter((b) => b.status === 'draf' && b.terbit.boleh).length;
      if (!(await setujuiBanyak(rows, `Setujui ${n} nilai draf?${tampil ? ` ${tampil} di antaranya langsung terlihat peserta karena sudah diterbitkan.` : ' Peserta belum melihatnya sampai diterbitkan.'}`))) return;
      await segarkan(['ok', `${n} nilai disetujui.`]);
    }));
    $$('[data-terbit-kelas]', isi).forEach((el) => el.addEventListener('click', () => kerjakan(el, async () => {
      const k = el.dataset.terbitKelas;
      const g = rows.filter((b) => b.kelas === k);
      const draf = g.filter((b) => b.status === 'draf' && b.terbit.sumber !== 'ditahan').length;
      const belum = g.filter((b) => b.status === 'belum').length;
      const akan = g.filter((b) => b.status !== 'belum' && b.terbit.sumber !== 'ditahan').length;
      if (!akan) { pesan('warn', `Belum ada nilai yang bisa diterbitkan di kelas ${k}.`); return; }
      if (!(await ask(`Terbitkan hasil kelas ${k}? ${akan} peserta akan bisa melihat nilainya${draf ? ` (${draf} draf ikut disetujui, termasuk yang belum Anda periksa)` : ''}.${belum ? ` ${belum} peserta belum dinilai dan tidak melihat apa pun.` : ''}`, 'Terbitkan'))) return;
      await setujuiBanyak(g.filter((b) => b.terbit.sumber !== 'ditahan'));
      await server.simpanTerbit({ ...kunciBaris(), jenis: 'kelas', sasaran: k, terbit: true });
      await segarkan(['ok', `Hasil kelas ${k} diterbitkan.`]);
    })));
    $$('[data-sembunyi-kelas]', isi).forEach((el) => el.addEventListener('click', () => kerjakan(el, async () => {
      const k = el.dataset.sembunyiKelas;
      const khusus = rows.filter((b) => b.kelas === k && b.terbit.sumber === 'peserta').length;
      if (!(await ask(`Sembunyikan hasil kelas ${k}?${khusus ? ` ${khusus} peserta yang diterbitkan satu per satu tetap bisa melihat.` : ''}`, 'Sembunyikan'))) return;
      await server.hapusTerbit(kuliah.id, ingat.ujian, 'kelas', k);
      await segarkan(['ok', `Hasil kelas ${k} disembunyikan.`]);
    })));
    $$('[data-f]', isi).forEach((el) => el.addEventListener(el.type === 'search' ? 'input' : 'change', () => { ingat[el.dataset.f] = el.value; show($('[data-tabel]', isi), htmlTabel(rows)); periksa(); }));
  }

  // ---------- periksa satu peserta ----------
  function gambarPeserta() {
    const rows = semuaBaris();
    const urut = saring(rows);
    const b = rows.find((x) => x.uid === buka);
    if (!b) { buka = null; gambarDaftar(); return; }
    const i = urut.findIndex((x) => x.uid === buka);
    const sebelum = i > 0 ? urut[i - 1] : null;
    const sesudah = i >= 0 && i < urut.length - 1 ? urut[i + 1] : null;
    const ai = b.n?.ai || {};
    const dosen = b.n?.dosen || {};
    const h = b.hitung;
    const [c, l] = STATUS[b.status];
    const aturan = b.terbit.sumber === 'peserta' ? 'terbit' : b.terbit.sumber === 'ditahan' ? 'tahan' : 'kelas';
    const kelasTerbit = !!d.terbit.find((t) => t.jenis === 'kelas' && t.sasaran === b.kelas)?.terbit;
    const ada = (x) => x !== undefined && x !== null && x !== '';

    show(isi, html`
      <section class="card">
        <div class="row between"><button class="btn btn-sm" type="button" data-kembali>← Daftar peserta</button>
          <div class="row"><button class="btn btn-sm" type="button" data-pindah="${sebelum?.uid || ''}" ${sebelum ? '' : 'disabled'}>Sebelumnya</button><button class="btn btn-sm" type="button" data-pindah="${sesudah?.uid || ''}" ${sesudah ? '' : 'disabled'}>Berikutnya</button></div></div>
        <h2 style="margin-top:10px">${b.nama} <span class="muted small">${b.nim} · ${b.kelas}</span></h2>
        <p><span class="badge ${c}">${l}</span> <span class="badge ${b.terlihat ? 'ok' : ''}" data-terlihat>${b.terlihat ? 'terlihat oleh peserta' : 'tidak terlihat peserta'}</span> ${b.tanda.map((t) => html`<span class="badge warn">${t}</span> `)}</p>
        <p class="small muted">Keluar tab ${b.sal.keluar}× (${b.sal.keluarDetik} detik) · tempel diblokir ${b.sal.tempelS1}× · pengakuan AI: ${b.sal.ai ? [b.sal.ai.level, b.sal.ai.tools, b.sal.ai.how].filter(Boolean).join(' / ') : 'tidak diisi'}. Bagian ini tidak tampil ke peserta.</p>
        ${ai.catatan_internal ? html`<div class="callout warn"><strong>Catatan internal AI (tidak tampil ke peserta).</strong> <span class="uj-teks">${ai.catatan_internal}</span></div>` : ''}
        ${b.terlihat ? html`<div class="callout warn">Hasil ini sedang terlihat peserta: begitu disimpan, perubahannya langsung terlihat.</div>` : ''}
      </section>
      <form data-form>
      ${h.butir.map((q) => {
        const jawab = (q.jenis === 'teori' ? b.sesi.snapshot?.theory?.[q.id] : b.sesi.snapshot?.code?.[q.id]) || '';
        return html`<section class="card" data-butir="${q.id}">
          <div class="task-head"><h3 style="margin:0">${q.judul}</h3><span class="badge">${q.jenis}</span></div>
          <details><summary class="small">Lihat soal</summary><p class="small uj-teks">${q.soal}</p></details>
          ${!jawab.trim() ? html`<p class="small muted">(jawaban kosong)</p>` : q.jenis === 'praktik' ? html`<pre class="block">${numbered(jawab.replace(/\n+$/, ''))}</pre>` : html`<div class="quote">${jawab}</div>`}
          ${q.tes ? html`<p class="small muted">Tes otomatis yang lulus: ${q.tes}</p>` : ''}
          <div class="uj-isian">
            <label class="field"><span>Skor (0–100)</span><input type="number" min="0" max="100" step="1" name="skor" value="${q.skor ?? ''}"></label>
            <label class="field uj-lebar"><span>Alasan (dibaca peserta)</span><textarea name="alasan" rows="3">${q.alasan}</textarea></label>
          </div>
          ${q.skorAI !== null ? html`<p class="small muted">Dari AI: <strong>${q.skorAI}</strong> · ${q.alasanAI} ${q.diubah ? html`<span class="badge info">Anda ubah</span> <button class="btn btn-sm btn-ghost" type="button" data-pakai-ai>Kembalikan ke AI</button>` : ''}</p>` : ''}
        </section>`;
      })}
      <section class="card" data-tahap2 ${exam.esai ? 'hidden' : ''}>
        <h3 style="margin-top:0">Tahap 2: pemahaman atas jawaban sendiri</h3>
        <div class="uj-isian">
          <label class="field"><span>Skor Tahap 2 (0–100)</span><input type="number" min="0" max="100" step="1" name="s2skor" value="${h.tahap2.skor ?? ''}"></label>
          <label class="field uj-lebar"><span>Komentar Tahap 2 (dibaca peserta)</span><textarea name="s2alasan" rows="2">${h.tahap2.alasan}</textarea></label>
        </div>
        ${h.tahap2.skorAI !== null ? html`<p class="small muted">Dari AI: <strong>${h.tahap2.skorAI}</strong> · ${h.tahap2.alasanAI}</p>` : ''}
        ${b.sal.s2.length ? b.sal.s2.map((x) => {
          const a = ai.tahap2?.butir?.[x.id] || {};
          const dd = dosen.tahap2?.butir?.[x.id] || {};
          const kons = dd.konsistensi ?? a.konsistensi ?? '';
          return html`<div class="card" style="margin:10px 0" data-s2="${x.id}">
            <strong>${x.pertanyaan}</strong>${x.konteks ? html`<div class="small muted mono">${x.konteks}</div>` : ''}
            <div class="small muted" style="margin-top:6px">Jawaban peserta · ${x.detik === '' ? '–' : `${x.detik} detik`}</div><div class="quote">${x.jawaban || '(tidak dijawab)'}</div>
            <div class="uj-isian"><label class="field"><span>Kesejalanan</span><select name="kons"><option value="">(tidak diisi)</option>${Object.entries(KONSISTENSI_LABEL).map(([k, v]) => html`<option value="${k}" ${kons === k ? 'selected' : ''}>${v}</option>`)}</select></label>
              <label class="field uj-lebar"><span>Alasan (dibaca peserta)</span><textarea name="s2butir" rows="2">${dd.alasan ?? a.alasan ?? ''}</textarea></label></div>
          </div>`;
        }) : html`<p class="small muted">Peserta tidak punya jawaban Tahap 2.</p>`}
      </section>
      <section class="card">
        <h3 style="margin-top:0">Nilai akhir</h3>
        <div class="callout" data-hitung aria-live="polite"></div>
        <div class="uj-isian">
          <label class="field"><span>Tetapkan sendiri (kosong = rumus)</span><input type="number" min="0" max="100" step="1" name="nilai" value="${ada(dosen.nilai) ? dosen.nilai : ''}"></label>
          <label class="field uj-lebar"><span>Alasan tambahan nilai akhir (dibaca peserta)</span><textarea name="alasan_nilai" rows="2">${dosen.alasan_nilai || ''}</textarea></label>
        </div>
        <h3>Yang dibagikan ke peserta</h3>
        <div class="uj-isian">
          <label class="field"><span>Nilai yang dibagikan</span><select name="pakai">${Object.entries(PILIHAN_BAGI).map(([k, v]) => html`<option value="${k}" ${opsiBagi(dosen).pakai === k ? 'selected' : ''}>${v}</option>`)}</select></label>
          ${[['perSoal', 'Nilai dan alasan per soal'], ['tahap2', 'Rincian Tahap 2'], ['tanda', 'Tanda pelaksanaan']].map(([k, label]) => html`<label class="small"><input type="checkbox" name="bagi-${k}" ${opsiBagi(dosen)[k] ? 'checked' : ''}> ${label}</label>`)}
        </div>
        <label class="field"><span>Catatan nilai untuk peserta (bisa diubah)</span><textarea name="pesan" rows="9">${dosen.pesan || ''}</textarea></label>
        <div class="row"><button class="btn btn-sm" type="button" data-pesan-otomatis>Pakai catatan otomatis</button></div>
        <label class="field"><span>Catatan tambahan dosen (opsional)</span><textarea name="catatan" rows="2">${dosen.catatan || ''}</textarea></label>
        ${ai.ringkasan ? html`<details><summary class="small">Ringkasan dari AI (rujukan, tidak ditampilkan ke peserta)</summary><p class="small uj-teks">${ai.ringkasan}</p></details>` : ''}
        <label class="field"><span>Siapa yang melihat hasil peserta ini</span><select name="aturan">
          <option value="kelas" ${aturan === 'kelas' ? 'selected' : ''}>Ikut aturan kelas (sekarang ${kelasTerbit ? 'terbit' : 'tersembunyi'})</option>
          <option value="terbit" ${aturan === 'terbit' ? 'selected' : ''}>Terbitkan untuk peserta ini</option>
          <option value="tahan" ${aturan === 'tahan' ? 'selected' : ''}>Tahan (jangan tampilkan, walau kelasnya terbit)</option></select></label>
        <div class="row">
          <button class="btn" type="button" data-simpan="tetap">Simpan</button>
          ${b.status === 'disetujui' ? html`<button class="btn" type="button" data-simpan="draf">Batalkan persetujuan</button>` : html`<button class="btn btn-primary" type="button" data-simpan="disetujui">Simpan dan setujui</button>`}
          <button class="btn btn-ghost" type="button" data-pratinjau>Pratinjau tampilan peserta</button>
        </div>
        <div data-pesan style="margin-top:10px"></div>
      </section>
      </form>`);

    const form = $('[data-form]', isi);
    let kotor = false;
    form.addEventListener('submit', (e) => e.preventDefault());

    // Hanya yang BERBEDA dari AI yang disimpan sebagai koreksi dosen.
    const angkaDari = (el) => (el.value.trim() === '' ? null : Number(el.value));
    function bacaForm() {
      const salah = $$('input[type=number]', form).some((el) => el.value.trim() !== '' && !(Number(el.value) >= 0 && Number(el.value) <= 100));
      if (salah) throw new Error('Skor harus antara 0 dan 100.');
      const baru = { butir: {}, tahap2: { butir: {} } };
      const bandingkan = (target, kunci, nilai, asli) => { if (nilai !== asli) target[kunci] = nilai; };
      for (const sec of $$('[data-butir]', form)) {
        const a = ai.butir?.[sec.dataset.butir] || {};
        const o = {};
        const skor = angkaDari($('[name=skor]', sec));
        if (skor !== null) bandingkan(o, 'skor', skor, a.skor);
        bandingkan(o, 'alasan', $('[name=alasan]', sec).value, a.alasan || '');
        if (Object.keys(o).length) baru.butir[sec.dataset.butir] = o;
      }
      const s2 = angkaDari($('[name=s2skor]', form));
      if (s2 !== null) bandingkan(baru.tahap2, 'skor', s2, ai.tahap2?.skor);
      bandingkan(baru.tahap2, 'alasan', $('[name=s2alasan]', form).value, ai.tahap2?.alasan || '');
      for (const el of $$('[data-s2]', form)) {
        const a = ai.tahap2?.butir?.[el.dataset.s2] || {};
        const o = {};
        bandingkan(o, 'konsistensi', $('[name=kons]', el).value, a.konsistensi || '');
        bandingkan(o, 'alasan', $('[name=s2butir]', el).value, a.alasan || '');
        if (Object.keys(o).length) baru.tahap2.butir[el.dataset.s2] = o;
      }
      const f = (n) => $(`[name=${n}]`, form).value;
      if (angkaDari($('[name=nilai]', form)) !== null) baru.nilai = angkaDari($('[name=nilai]', form));
      if (f('alasan_nilai').trim()) baru.alasan_nilai = f('alasan_nilai').trim();
      if (dosen.ringkasan !== undefined) baru.ringkasan = dosen.ringkasan;
      if (f('catatan').trim()) baru.catatan = f('catatan').trim();
      // Pilihan berbagi: hanya yang berbeda dari bawaan yang disimpan.
      const pakai = f('pakai');
      if (pakai === 'akhir') baru.pakai = pakai;
      const bawaan = opsiBagi({ pakai });
      const bagikan = {};
      for (const k of ['perSoal', 'tahap2', 'tanda']) {
        const v = $(`[name=bagi-${k}]`, form).checked;
        if (v !== bawaan[k]) bagikan[k] = v;
      }
      if (Object.keys(bagikan).length) baru.bagikan = bagikan;
      const catatanNilai = f('pesan').trim();
      if (catatanNilai && catatanNilai !== pesanOtomatis(hitung(exam, ai, baru), pakai).trim()) baru.pesan = catatanNilai;
      return baru;
    }
    // Catatan yang belum diubah dosen mengikuti skor dan pilihan nilai yang sedang diisi.
    const kotakPesan = $('[name=pesan]', form);
    let otomatisKini = pesanOtomatis(h, opsiBagi(dosen).pakai);
    if (!kotakPesan.value) kotakPesan.value = otomatisKini;
    const segarkanPesan = (x) => {
      const baruOtomatis = pesanOtomatis(x, $('[name=pakai]', form).value);
      if (kotakPesan.value.trim() === otomatisKini.trim()) kotakPesan.value = baruOtomatis;
      otomatisKini = baruOtomatis;
    };
    $('[data-pesan-otomatis]', form).addEventListener('click', () => { kotakPesan.value = otomatisKini; kotor = true; });
    function pratinjauHitung() {
      const box = $('[data-hitung]', form);
      try {
        const x = hitung(exam, ai, bacaForm());
        segarkanPesan(x);
        if (x.nilai === null) { show(box, html`Isi skor semua soal untuk melihat nilai akhir.`); return; }
        const sumber = $('[name=pakai]', form).value;
        show(box, html`<strong>Yang dibagikan: ${sumber === 'akhir' ? x.nilai : x.s1 ?? '–'}</strong> (${PILIHAN_BAGI[sumber]}) · <strong>Nilai akhir: ${x.nilai}</strong>${x.ditetapkan ? ` (ditetapkan sendiri; menurut rumus ${x.rumus ?? '–'})` : ''}<ul class="small" style="margin:6px 0 0">${x.alasanNilai.map((a) => html`<li>${a}</li>`)}</ul>`);
      } catch (e) { show(box, html`${e.message}`); }
    }
    pratinjauHitung();
    $('[name=pakai]', form).addEventListener('change', (e) => { $('[name=bagi-tahap2]', form).checked = e.target.value === 'akhir'; });
    form.addEventListener('input', (e) => { if (e.target.name !== 'aturan') { kotor = true; if (e.target.name !== 'pesan') pratinjauHitung(); } });
    form.addEventListener('change', (e) => { if (e.target.name === 'pakai') { kotor = true; pratinjauHitung(); } });

    const boleh = async () => !kotor || ask('Ada perubahan yang belum disimpan. Tinggalkan?', 'Tinggalkan');
    $('[data-kembali]', isi).addEventListener('click', async () => { if (!(await boleh())) return; buka = null; gambar(); });
    $$('[data-pindah]', isi).forEach((el) => el.addEventListener('click', async () => { if (!(await boleh())) return; buka = el.dataset.pindah; gambar(); window.scrollTo(0, 0); }));
    $$('[data-pakai-ai]', form).forEach((el) => el.addEventListener('click', () => {
      const sec = el.closest('[data-butir]');
      const a = ai.butir?.[sec.dataset.butir] || {};
      $('[name=skor]', sec).value = a.skor ?? '';
      $('[name=alasan]', sec).value = a.alasan || '';
      kotor = true;
      pratinjauHitung();
    }));
    $$('[data-simpan]', form).forEach((el) => el.addEventListener('click', () => kerjakan(el, async () => {
      const mode = el.dataset.simpan;
      const baru = bacaForm();
      const row = barisSimpan(b, { dosen: baru, status: mode === 'tetap' ? undefined : mode });
      if (mode === 'disetujui' && !row.tampil) throw new Error('Belum bisa disetujui: isi skor semua soal dulu.');
      if (b.status === 'disetujui' && mode === 'tetap' && !row.tampil && !(await ask('Ada skor yang kosong, jadi persetujuan dibatalkan. Lanjutkan?', 'Simpan sebagai draf'))) return;
      await server.simpanNilai([row]);
      await segarkan(['ok', mode === 'disetujui' ? 'Disimpan dan disetujui.' : mode === 'draf' ? 'Persetujuan dibatalkan; peserta tidak lagi melihat hasil ini.' : 'Disimpan.']);
    })));
    $('[name=aturan]', form).addEventListener('change', (e) => {
      const pilihan = e.target.value;
      kerjakan(e.target, async () => {
        if (pilihan === 'kelas') await server.hapusTerbit(kuliah.id, ingat.ujian, 'peserta', b.uid);
        else await server.simpanTerbit({ ...kunciBaris(), jenis: 'peserta', sasaran: b.uid, terbit: pilihan === 'terbit' });
        // Isi formulir tidak digambar ulang supaya koreksi yang belum disimpan tidak hilang.
        d.terbit = await server.bacaTerbit(kuliah.id, ingat.ujian);
        const kini = semuaBaris().find((x) => x.uid === b.uid);
        const badge = $('[data-terlihat]', isi);
        badge.textContent = kini.terlihat ? 'terlihat oleh peserta' : 'tidak terlihat peserta';
        badge.className = `badge ${kini.terlihat ? 'ok' : ''}`;
        pesan('ok', pilihan === 'terbit' && kini.status !== 'disetujui' ? 'Aturan terbit disimpan. Peserta baru melihatnya setelah nilainya disetujui.' : 'Aturan terbit disimpan.');
      });
    });
    $('[data-pratinjau]', form).addEventListener('click', () => kerjakan(null, async () => bukaPratinjau(b, bacaForm())));
  }

  function gambar() {
    if (buka) gambarPeserta(); else gambarDaftar();
    if (pesanTunda) { pesan(...pesanTunda); pesanTunda = null; }
  }

  try {
    await muat();
  } catch (e) {
    show(isi, html`<section class="card"><h2>Penilaian belum siap di server</h2><p>${e.jenis === 'belum-siap' || /ujian_nilai|ujian_terbit/.test(e.message) ? 'Jalankan supabase/migrations/0014_penilaian.sql di Supabase SQL Editor (sekali), lalu muat ulang halaman.' : e.message}</p></section>`);
    return;
  }
  gambar();
}
