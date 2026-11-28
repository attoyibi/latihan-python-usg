// Halaman "Hasil pengerjaan" peserta (#k/<mk>/ujian/<id>/hasil). Isinya salinan yang disusun dan disetujui dosen; server
// hanya memberikannya bila sudah diterbitkan untuk akun ini (migrasi 0014). Tampilan yang sama dipakai dosen untuk pratinjau.
import * as server from './server.js';
import { KONSISTENSI_LABEL } from './logic/nilai.js';
import { html, show, numbered } from './ui.js';

const waktu = (iso) => (iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const warna = (skor) => (skor >= 70 ? 'ok' : skor >= 50 ? 'warn' : 'bad');
const KONS_WARNA = { konsisten: 'ok', sebagian: 'warn', tidak_konsisten: 'bad', tidak_jelas: '' };

export function htmlHasil(t) {
  return html`
    <div class="grid g4 uj-skor">
      ${t.pakai === 's1'
        ? html`<div class="card stat"><div class="v num">${t.nilai}</div><div class="l">Nilai kamu (skala 100) · dari Tahap 1</div></div>
          <div class="card stat"><div class="v num">${t.teori ?? '–'}</div><div class="l">Teori</div></div>
          <div class="card stat"><div class="v num">${t.praktik ?? '–'}</div><div class="l">Praktik</div></div>
          ${t.s2 === null ? '' : html`<div class="card stat"><div class="v num">${t.s2}</div><div class="l">Tahap 2 · pemahaman (tidak mengubah nilai)</div></div>`}`
        : html`<div class="card stat"><div class="v num">${t.nilai}</div><div class="l">Nilai akhir (skala 100)${t.ditetapkan ? ' · ditetapkan dosen' : ''}</div></div>
          <div class="card stat"><div class="v num">${t.s1 ?? '–'}</div><div class="l">Tahap 1 · teori dan praktik</div></div>
          ${t.pakai && t.s2 === null ? '' : html`<div class="card stat"><div class="v num">${t.s2 ?? '–'}</div><div class="l">Tahap 2 · pemahaman</div></div>`}`}
    </div>
    ${t.pesan ? html`<section class="card uj-pesan-nilai"><h2>Catatan untukmu</h2><p class="uj-teks">${t.pesan}</p></section>` : ''}
    <section class="card">
      <h2>Mengapa nilainya segitu</h2>
      <ul>${(t.alasan || []).map((a) => html`<li>${a}</li>`)}</ul>
      ${t.ringkasan ? html`<p class="uj-teks">${t.ringkasan}</p>` : ''}
      ${t.catatan_dosen ? html`<div class="callout ok"><strong>Catatan dosen.</strong> <span class="uj-teks">${t.catatan_dosen}</span></div>` : ''}
    </section>
    ${t.tanda?.length ? html`<section class="card"><h2>Catatan pelaksanaan ujian</h2><ul>${t.tanda.map((x) => html`<li>${x}</li>`)}</ul><p class="small muted">Catatan ini informasi tentang jalannya ujian dan tidak otomatis mengubah nilai.</p></section>` : ''}
    ${t.butir?.length ? html`<h2>Nilai per soal</h2>` : ''}
    ${(t.butir || []).map((b) => html`
      <section class="card">
        <div class="task-head"><h3 style="margin:0">${b.judul}</h3><span class="badge ${warna(b.skor)}">${b.skor} / 100</span></div>
        ${b.tes ? html`<p class="small muted">Tes otomatis yang lulus: ${b.tes}</p>` : ''}
        ${b.alasan ? html`<p class="uj-teks">${b.alasan}</p>` : ''}
        <details><summary class="small">Lihat soal</summary><p class="small uj-teks">${b.soal}</p></details>
        <details><summary class="small">Lihat jawabanku</summary>${!String(b.jawaban).trim() ? html`<p class="small muted">(kosong)</p>` : b.jenis === 'praktik' ? html`<pre class="block">${numbered(b.jawaban.replace(/\n+$/, ''))}</pre>` : html`<div class="quote">${b.jawaban}</div>`}</details>
      </section>`)}
    ${t.tahap2?.butir?.length || t.tahap2?.alasan ? html`
      <h2>Tahap 2: apakah kamu memahami jawabanmu</h2>
      ${t.tahap2.alasan ? html`<section class="card"><p class="uj-teks" style="margin:0">${t.tahap2.alasan}</p></section>` : ''}
      ${(t.tahap2.butir || []).map((x) => html`
        <section class="card">
          <div class="task-head"><strong>${x.pertanyaan}</strong>${KONSISTENSI_LABEL[x.konsistensi] ? html`<span class="badge ${KONS_WARNA[x.konsistensi]}">${KONSISTENSI_LABEL[x.konsistensi]}</span>` : ''}</div>
          ${x.konteks ? html`<p class="small muted mono">${x.konteks}</p>` : ''}
          <div class="quote">${x.jawaban || '(tidak dijawab)'}</div>
          ${x.alasan ? html`<p class="uj-teks" style="margin-top:8px">${x.alasan}</p>` : ''}
        </section>`)}` : ''}
    <p class="small muted">Ada nilai atau alasan yang ingin ditanyakan? Sampaikan kepada dosen pengampu.</p>`;
}

export async function renderHasil(main, kuliah, ujianId) {
  const root = document.createElement('div');
  root.className = 'uj uj-hasil';
  main.replaceChildren(root);
  const kembali = html`<div class="row"><a class="btn" href="#k/${kuliah.id}">Kembali ke ${kuliah.nama}</a><a class="btn btn-ghost" href="#k/${kuliah.id}/ujian/${ujianId}">Halaman ujian</a></div>`;
  show(root, html`<section class="card"><p class="muted">Memuat hasil…</p></section>`);
  let r;
  try {
    r = await server.hasilSaya(kuliah.id, ujianId);
  } catch (e) {
    show(root, html`<section class="card"><h2>Hasil belum bisa dibuka</h2><p>${e.jenis === 'belum-siap' ? 'Fitur hasil ujian belum disiapkan di server. Beri tahu pengajarmu.' : e.jenis === 'jaringan' ? 'Tidak bisa terhubung ke server. Periksa koneksi lalu muat ulang halaman.' : e.message}</p>${kembali}</section>`);
    return;
  }
  if (!r) {
    show(root, html`<section class="card"><h2>Hasil belum diterbitkan</h2><p>Hasil pengerjaanmu akan muncul di sini dan di pemberitahuan setelah dosen menerbitkannya.</p>${kembali}</section>`);
    return;
  }
  show(root, html`
    <div class="exam-focus">
      <div class="page-head"><h1>Hasil pengerjaan</h1><p>${r.hasil.judul}${r.disetujui_pada ? ` · diperbarui ${waktu(r.disetujui_pada)}` : ''}</p></div>
      ${htmlHasil(r.hasil)}
      ${kembali}
    </div>`);
  window.scrollTo(0, 0);
  window.dispatchEvent(new Event('hasil-dibaca'));
}
