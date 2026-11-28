// Menyusun HTML tiap jenis slide dari data bab (data/kuliah/<mk>/presentasi/bab-NN.json). Fungsi murni.
import { esc, diagramSvg, butirDiagram, panelSvg, ikonSvg, WARNA } from './svg.js';
import { LAB, htmlLab } from './lab.js';

const butirDaftar = (d) => `<ul class="pr-teks-setara">${butirDiagram(d).map((b) => `<li><strong>${esc(b.j)}</strong>${b.k ? `: ${esc(b.k)}` : ''}</li>`).join('')}</ul>`;
// Bidang gambar dengan pita keterangan: klik satu bagian diagram untuk membaca keterangannya.
const gambar = (d, w, h, judul) => `<figure class="pr-gambar">${diagramSvg(d, w, h, judul)}<figcaption class="pr-ket" aria-live="polite" hidden></figcaption>${butirDaftar(d)}</figure>`;
const kepala = (s, alt) => `<h2>${esc(s.judul || alt)}</h2>`;
const tabel = (s) => `<div class="pr-tabel"><table><thead><tr>${s.kepala.map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${s.baris.map((b, i) => `<tr data-l="${i + 1}">${b.map((c, j) => (j ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;

// Tanda minggu menurut RPS, dari kolom "rps" di materi.json: {"minggu": [11], "sifat": "utama" | "pendukung" | "pengayaan"}.
export function labelRps(m) {
  const r = m && m.rps;
  if (!r) return '';
  if (r.sifat === 'pengayaan') return 'Pengayaan (di luar jadwal mingguan RPS)';
  const mg = r.minggu.join(' dan ');
  return r.sifat === 'pendukung' ? `Pendukung Minggu ${mg} (RPS)` : `Minggu ${mg} (RPS)`;
}

export const JENIS_SLIDE = {
  sampul: (s, k) => `<div class="pr-sampul"><div><p class="pr-label">${esc(k.mataKuliah)} · Bab ${k.bab}</p>${k.jadwal ? `<p class="pr-minggu">Disampaikan: ${esc(k.jadwal)}</p>` : ''}<h1>${esc(s.judul)}</h1><p class="pr-sub">${esc(s.subjudul || '')}</p><p class="pr-petunjuk">Tekan → atau spasi untuk lanjut · F untuk layar penuh</p></div>
    <svg viewBox="0 0 360 360" aria-hidden="true">${(s.ikon || ['data', 'orang', 'komputer', 'ide']).slice(0, 4).map((n, i) => `<g><rect x="${(i % 2) * 180 + 10}" y="${Math.floor(i / 2) * 180 + 10}" width="160" height="160" rx="30" fill="${WARNA[i]}"/>${ikonSvg(n, (i % 2) * 180 + 45, Math.floor(i / 2) * 180 + 45, 90, '#ffffff')}</g>`).join('')}</svg></div>`,
  komik: (s) => `${kepala(s, 'Cerita')}<div class="pr-komik n${s.panel.length}">${s.panel.map((p, i) => `<figure data-l="${i + 1}">${panelSvg(p, i + 1, s.panel.length === 4 ? 700 : 560)}<figcaption><b>${i + 1}</b> ${esc(p.ket || '')}</figcaption></figure>`).join('')}</div>`,
  tujuan: (s) => `${kepala(s, 'Setelah bab ini kamu bisa')}<ol class="pr-kartu-nomor">${s.butir.map((b, i) => `<li data-l="${i + 1}"><b>${i + 1}</b><span>${esc(b)}</span></li>`).join('')}</ol>`,
  konsep: (s) => `${kepala(s)}<p class="pr-kunci">${esc(s.kunci)}</p><div class="pr-dua"><div class="pr-sisi">
      <div class="pr-kotak"><h3>Bahasa sederhana</h3><p>${esc(s.sederhana)}</p></div>
      <div class="pr-kotak dua"><h3>Kenapa penting</h3><p>${esc(s.penting)}</p></div></div>
    ${gambar(s.gambar, 680, 430, s.judul)}</div>`,
  gambar: (s) => `${kepala(s)}${s.kunci ? `<p class="pr-kunci">${esc(s.kunci)}</p>` : ''}${gambar(s.gambar, 1180, s.kunci ? 440 : 500, s.judul)}${s.catatan ? `<p class="pr-catatan">${esc(s.catatan)}</p>` : ''}`,
  tabel: (s) => `${kepala(s)}${s.kunci ? `<p class="pr-kunci">${esc(s.kunci)}</p>` : ''}${tabel(s)}${s.catatan ? `<p class="pr-catatan">${esc(s.catatan)}</p>` : ''}`,
  contoh: (s) => `${kepala(s, 'Contoh terpakai')}<p class="pr-kunci">${esc(s.situasi)}</p><ol class="pr-langkah">${s.langkah.map(([j, isi], i) => `<li data-l="${i + 1}"><b>${i + 1}</b><div><strong>${esc(j)}</strong><span>${esc(isi)}</span></div></li>`).join('')}</ol>${s.hasil ? `<p class="pr-hasil" data-l="${s.langkah.length + 1}">${esc(s.hasil)}</p>` : ''}`,
  kuis: (s) => `${kepala(s, 'Coba jawab')}<p class="pr-tanya">${esc(s.tanya)}</p><p class="pr-catatan">${s.benar.length > 1 ? `Pilih ${s.benar.length} jawaban.` : 'Pilih satu jawaban.'}</p><div class="pr-opsi" data-kuis="${s.benar.join(',')}">${s.opsi.map((o, i) => `<button type="button" data-opsi="${i}" aria-pressed="false"><b>${'ABCDEF'[i]}</b><span>${esc(o)}</span></button>`).join('')}</div><div class="pr-aksi"><button type="button" class="pr-btn" data-buka>Lihat jawaban</button></div><p class="pr-jelas" hidden><strong>Jawaban: ${s.benar.map((i) => 'ABCDEF'[i]).join(', ')}.</strong> ${esc(s.jelaskan)}</p>`,
  pilah: (s) => `${kepala(s, 'Pilah bersama')}<p class="pr-tanya">${esc(s.tanya)}</p><p class="pr-catatan">Ketuk satu kartu, lalu ketuk kotaknya.</p><div class="pr-pilah"><div class="pr-kolam">${s.kartu.map(([t, w], i) => `<button type="button" data-kartu="${i}" data-wadah="${w}">${esc(t)}</button>`).join('')}</div><div class="pr-wadah">${s.wadah.map((w, i) => `<div data-slot="${i}" role="button" tabindex="0"><h3>${esc(w)}</h3><div></div></div>`).join('')}</div></div><div class="pr-aksi"><button type="button" class="pr-btn" data-susun>Lihat susunan yang benar</button><button type="button" class="pr-btn polos" data-ulang>Ulangi</button></div>
    <ul class="pr-teks-setara cetak">${s.wadah.map((w, i) => `<li><strong>${esc(w)}</strong>: ${s.kartu.filter((x) => x[1] === i).map((x) => esc(x[0])).join('; ')}</li>`).join('')}</ul>`,
  aturan: (s) => `${kepala(s, 'Cara memutuskan')}<ol class="pr-aturan">${s.butir.map((b, i) => `<li data-l="${i + 1}"><b>${i + 1}</b><span>${esc(b)}</span></li>`).join('')}</ol>`,
  salah: (s) => `${kepala(s, 'Kesalahan umum')}<p class="pr-catatan">Ketuk kartu untuk melihat perbaikannya.</p><div class="pr-salah">${s.pasangan.map(([a, b], i) => `<button type="button" data-balik aria-expanded="false" data-l="${i + 1}"><span class="x">✕ ${esc(a)}</span><span class="v">✓ ${esc(b)}</span></button>`).join('')}</div>`,
  diskusi: (s) => `${kepala(s, 'Diskusi kelas')}<ol class="pr-kartu-nomor">${s.tanya.map((t, i) => `<li data-l="${i + 1}"><b>${i + 1}</b><span>${esc(t)}</span></li>`).join('')}</ol><div class="pr-aksi"><button type="button" class="pr-btn" data-waktu="${(s.menit || 5) * 60}">Mulai waktu diskusi ${s.menit || 5} menit</button></div>`,
  rangkuman: (s) => `${kepala(s, 'Yang dibawa pulang')}<ul class="pr-rangkum">${s.butir.map((b, i) => `<li data-l="${i + 1}">${ikonSvgKecil(i)}<span>${esc(b)}</span></li>`).join('')}</ul>`,
  lab: (s) => `<p class="lab-label">Simulasi · klik untuk mencoba</p>${kepala(s)}<p class="lab-tugas"><b>Tugasmu</b><span>${esc(s.tugas)}</span></p>${htmlLab(s.lab)}<ul class="lab-cetak">${LAB[s.lab].cetak.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`,
  sumber: (s, k) => s.luarBuku
    ? `<h2>Sumber belajar</h2><div class="pr-sumber"><p><strong>Materi tambahan ${esc(k.jadwal || '')}.</strong> Topik ini ada di RPS tetapi tidak dibahas di buku ajar mata kuliah.</p><p>Bacaan yang disarankan:</p><ul class="pr-rujukan">${(s.rujukan || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>${k.sumber?.url ? `<p><a class="pr-btn" href="${esc(k.sumber.url)}" target="_blank" rel="noopener">Buka buku ajar (bab terkait)</a></p>` : ''}<p class="pr-catatan">Disusun dengan bantuan AI dari pengetahuan umum bidang sistem informasi, bukan kutipan dari bacaan di atas. Tokoh, usaha, dan angka dalam contoh bersifat rekaan untuk belajar. Ikuti arahan dosen bila ada perbedaan.</p></div>`
    : `<h2>Sumber belajar</h2><div class="pr-sumber"><p>Materi ini diringkas dari <strong>${esc(k.sumber?.judul || 'buku ajar')}</strong>, Bab ${k.bab}${s.bagian ? `: ${esc(s.bagian)}` : ''}.</p>${k.sumber?.url ? `<p><a class="pr-btn" href="${esc(k.sumber.url)}" target="_blank" rel="noopener">Buka buku ajar (Google Docs)</a></p><p class="pr-url">${esc(k.sumber.url)}</p>` : ''}${s.rujukan?.length ? `<p>Slide bertanda <strong>Tambahan</strong> tidak ada di buku ajar. Bacaan untuk memeriksanya:</p><ul class="pr-rujukan">${s.rujukan.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}<p>Sebelum kelas: kerjakan soal Bab ${k.bab}. Saat atau sesudah kelas: kerjakan lembar kerjanya di situs latihan.</p><p class="pr-catatan">Ringkasan, gambar, dan cerita disusun dengan bantuan AI dari isi buku ajar. Tokoh dan usaha dalam cerita bersifat rekaan untuk belajar. Bila berbeda dengan buku, ikuti buku dan tanyakan kepada dosen.</p></div>`,
};

function ikonSvgKecil(i) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ikonSvg('centang', 0, 0, 24, WARNA[i % WARNA.length])}</svg>`;
}

export function htmlSlide(s, konteks) {
  const f = JENIS_SLIDE[s.jenis];
  if (!f) throw new Error(`jenis slide tidak dikenal: ${s.jenis}`);
  // Slide di luar buku ajar diberi tanda supaya peserta tahu sumbernya berbeda.
  const tanda = s.tambahan ? `<span class="pr-tambahan">Tambahan di luar buku: ${esc(s.tambahan)}</span>` : '';
  return tanda + f(s, konteks);
}

export const judulSlide = (s) => s.judul || { sampul: 'Sampul', komik: 'Cerita', tujuan: 'Tujuan', contoh: 'Contoh terpakai', kuis: 'Coba jawab', pilah: 'Pilah bersama', aturan: 'Cara memutuskan', salah: 'Kesalahan umum', diskusi: 'Diskusi kelas', rangkuman: 'Rangkuman', sumber: 'Sumber belajar' }[s.jenis] || s.jenis;
