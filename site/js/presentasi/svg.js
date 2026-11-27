// Gambar SVG untuk materi presentasi: ikon, diagram konsep, dan komik cerita. Semua dibuat dari data JSON, jadi isi bab
// tidak perlu berkas gambar. Fungsi di sini murni (menghasilkan teks SVG) supaya bisa diperiksa dengan node.
//
// Kesepakatan: elemen yang muncul bertahap diberi atribut data-l="n" (urutan muncul). Butir yang punya keterangan diberi
// data-ket supaya penayang bisa menampilkannya saat diklik.

export const WARNA = ['#0b7f7c', '#1d4ed8', '#b45309', '#7c3aed', '#be123c', '#15803d', '#0369a1', '#a16207'];
const TINTA = '#0b1b1c';
const REDUP = '#4b5d5e';
const GARIS = '#c9dad8';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const muda = (hex, a = 0.13) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (k) => Math.round(255 - (255 - ((n >> k) & 255)) * a);
  return `#${[c(16), c(8), c(0)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

// ---------- teks ----------
const LEBAR_HURUF = 0.55; // perkiraan lebar rata-rata huruf terhadap ukuran huruf
// Huruf besar jauh lebih lebar daripada huruf kecil (mis. nama tabel yang ditulis kapital).
const lebarTeks = (s, u) => [...s].reduce((a, c) => a + (c >= 'A' && c <= 'Z' ? 0.7 : LEBAR_HURUF), 0) * u;

export function bungkus(teks, lebar, ukuran) {
  const maks = Math.max(4, Math.floor(lebar / (ukuran * LEBAR_HURUF)));
  const baris = [];
  for (const paragraf of String(teks ?? '').split('\n')) {
    let kini = '';
    for (const kata of paragraf.split(/\s+/).filter(Boolean)) {
      if (!kini) kini = kata;
      else if (`${kini} ${kata}`.length <= maks) kini += ` ${kata}`;
      else { baris.push(kini); kini = kata; }
    }
    if (kini) baris.push(kini);
  }
  return baris;
}

// Memilih ukuran huruf terbesar (dari besar ke kecil) yang muat dalam lebar dan tinggi yang tersedia.
export function muatTeks(teks, lebar, tinggi, besar, kecil, jarak = 1.25) {
  for (let u = besar; u >= kecil; u -= 1) {
    const b = bungkus(teks, lebar, u);
    const panjang = Math.max(0, ...b.map((x) => lebarTeks(x, u)));
    if (b.length * u * jarak <= tinggi && panjang <= lebar * 1.04) return { ukuran: u, baris: b, tinggi: b.length * u * jarak };
  }
  const b = bungkus(teks, lebar, kecil);
  return { ukuran: kecil, baris: b, tinggi: b.length * kecil * jarak };
}

// x, y = pojok kiri atas blok teks (anchor 'middle': x = tengah).
export function teksSvg(x, y, baris, ukuran, { warna = TINTA, tebal = 400, anchor = 'start', jarak = 1.25 } = {}) {
  return `<text font-size="${ukuran}" font-weight="${tebal}" fill="${warna}" text-anchor="${anchor}">${baris.map((b, i) => `<tspan x="${x}" y="${Math.round(y + ukuran * 0.9 + i * ukuran * jarak)}">${esc(b)}</tspan>`).join('')}</text>`;
}

// ---------- ikon (kisi 24x24, garis) ----------
const IKON = {
  orang: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-4 4-6 8-6s8 2 8 6',
  tim: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2 20c0-4 3-5.5 7-5.5s7 1.500 7 5.500M16 4.500a3.200 3.200 0 0 1 0 6.200M18 14.800c2.500.600 4 2.200 4 5.200',
  data: 'M4 6c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3M4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3',
  komputer: 'M3 4h18v12H3zM8 21h8M12 16v5',
  awan: 'M7 19h11a4 4 0 0 0 .500-8A6 6 0 0 0 7 9.500 4.800 4.800 0 0 0 7 19',
  gembok: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v3',
  uang: 'M2 6h20v12H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 12h.01M18 12h.01',
  grafik: 'M4 3v18h17M8 17v-5M12 17V8M16 17v-8M20 17V5',
  truk: 'M2 6h12v10H2zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01',
  toko: 'M3 9l2-5h14l2 5M3 9v2a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9M5 13v8h14v-8M10 21v-5h4v5',
  roda: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  dokumen: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
  jaringan: 'M12 3v5M5 16v-3h14v3M12 8v5M9 3h6v5H9zM2 16h6v5H2zM16 16h6v5h-6z',
  ponsel: 'M7 2h10v20H7zM11 18h2',
  perisai: 'M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5',
  ide: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 11c.700.600 1 1.200 1 2h5c0-.800.300-1.400 1-2A6 6 0 0 0 12 3',
  centang: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M7.500 12.500l3 3 6-6.500',
  awas: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  kotak: 'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9',
  kalender: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',
  mata: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 12h.01',
  pesan: 'M3 4h18v13H9l-5 4v-4H3zM8 9h8M8 13h5',
  timbang: 'M12 3v18M6 21h12M4 7h16M4 7l-2.500 6a3 3 0 0 0 5 0zM20 7l-2.500 6a3 3 0 0 0 5 0z',
  server: 'M3 4h18v7H3zM3 13h18v7H3zM7 7.500h.01M7 16.500h.01M11 7.500h6M11 16.500h6',
  aplikasi: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',
  bumi: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M2 12h20M12 2c3 3 3 17 0 20-3-3-3-17 0-20',
  robot: 'M5 8h14v11H5zM12 8V4M12 4h.01M9 13h.01M15 13h.01M9 16h6M2 12v4M22 12v4',
  jam: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 6v6l4 2',
  putar: 'M20 12a8 8 0 1 1-2.500-5.800M20 4v5h-5',
  cari: 'M10.500 18a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15M16 16l5 5',
  tangan: 'M8 12V5a1.500 1.500 0 0 1 3 0v6M11 10V4a1.500 1.500 0 0 1 3 0v7M14 10V6a1.500 1.500 0 0 1 3 0v8c0 4-2.500 7-6 7s-5-2-7-6l-1-3a1.500 1.500 0 0 1 2.500-1.500L8 14',
  buku: 'M4 4h7a2 2 0 0 1 1 2v15a2 2 0 0 0-1-1.500H4zM20 4h-7a2 2 0 0 0-1 2v15a2 2 0 0 1 1-1.500h7z',
};
export const NAMA_IKON = Object.keys(IKON);

export const ikonSvg = (nama, x, y, ukuran, warna) => `<g transform="translate(${x} ${y}) scale(${ukuran / 24})" fill="none" stroke="${warna}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${IKON[nama] || IKON.kotak}"/></g>`;

// ---------- balok diagram ----------
// butir = { j: judul, k: keterangan, ikon }. susun: 'tegak' (ikon di atas) atau 'datar' (ikon di kiri).
function balok(x, y, w, h, b, warna, { l = 0, susun, isi = false } = {}) {
  const datar = susun ? susun === 'datar' : w > h * 1.5;
  const p = Math.max(8, Math.min(16, w * 0.05));
  let out = `<g class="d-butir" ${l ? `data-l="${l}"` : ''} data-ket="${esc(b.k ? `${b.j}: ${b.k}` : b.j)}" tabindex="0">`;
  out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${isi ? warna : muda(warna)}" stroke="${warna}" stroke-width="2"/>`;
  const wTeks = isi ? '#ffffff' : TINTA;
  const wKet = isi ? '#ffffff' : REDUP;
  const uk = b.ikon ? Math.min(44, datar ? h * 0.55 : h * 0.24) : 0;
  if (datar && b.k && h < 66) {
    // Baris tipis: judul di kiri, keterangan di kanannya, supaya huruf tetap terbaca.
    if (uk) out += ikonSvg(b.ikon, x + p, y + (h - uk) / 2, uk, isi ? '#ffffff' : warna);
    const x1 = x + p + (uk ? uk + p : 0);
    const lj = (x + w - p - x1) * 0.4;
    const t = muatTeks(b.j, lj, h - 8, Math.min(22, h * 0.42), 12, 1.15);
    const k = muatTeks(b.k, x + w - p - x1 - lj - 10, h - 8, Math.min(19, t.ukuran), 12, 1.15);
    out += teksSvg(x1, y + (h - t.tinggi) / 2, t.baris, t.ukuran, { warna: wTeks, tebal: 700, jarak: 1.15 });
    out += teksSvg(x1 + lj + 10, y + (h - k.tinggi) / 2, k.baris, k.ukuran, { warna: wKet, jarak: 1.15 });
  } else if (datar) {
    const geser = uk ? uk + p : 0;
    if (uk) out += ikonSvg(b.ikon, x + p, y + (h - uk) / 2, uk, isi ? '#ffffff' : warna);
    const lw = w - p * 2 - geser;
    const t = muatTeks(b.j, lw, b.k ? h * 0.5 : h - p, Math.min(24, h * 0.36), 12);
    const k = b.k ? muatTeks(b.k, lw, h - t.tinggi - p, Math.min(18, t.ukuran - 2), 11, 1.22) : null;
    const total = t.tinggi + (k ? k.tinggi + 2 : 0);
    const ty = y + (h - total) / 2;
    out += teksSvg(x + p + geser, ty, t.baris, t.ukuran, { warna: wTeks, tebal: 700 });
    if (k) out += teksSvg(x + p + geser, ty + t.tinggi + 2, k.baris, k.ukuran, { warna: wKet, jarak: 1.22 });
  } else {
    const lw = w - p * 2;
    const t = muatTeks(b.j, lw, b.k ? h * 0.34 : h - uk - p * 2, 23, 12);
    const sisa = h - (uk ? uk + p : 0) - t.tinggi - p * 2;
    const k = b.k && sisa > 14 ? muatTeks(b.k, lw, sisa, 17, 11, 1.22) : null;
    const total = (uk ? uk + 8 : 0) + t.tinggi + (k ? k.tinggi + 4 : 0);
    let ty = y + Math.max(p / 2, (h - total) / 2);
    if (uk) { out += ikonSvg(b.ikon, x + (w - uk) / 2, ty, uk, isi ? '#ffffff' : warna); ty += uk + 8; }
    out += teksSvg(x + w / 2, ty, t.baris, t.ukuran, { warna: wTeks, tebal: 700, anchor: 'middle' });
    if (k) out += teksSvg(x + w / 2, ty + t.tinggi + 4, k.baris, k.ukuran, { warna: wKet, anchor: 'middle', jarak: 1.22 });
  }
  return `${out}</g>`;
}

const panah = (x1, y1, x2, y2, warna = REDUP, l = 0) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const u = (d) => `${(x2 - 12 * Math.cos(a + d)).toFixed(1)},${(y2 - 12 * Math.sin(a + d)).toFixed(1)}`;
  return `<g ${l ? `data-l="${l}"` : ''}><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${warna}" stroke-width="3" stroke-linecap="round"/><polygon points="${x2},${y2} ${u(0.5)} ${u(-0.5)}" fill="${warna}"/></g>`;
};
const warnaKe = (i, d) => (d.satuWarna ? d.satuWarna : WARNA[i % WARNA.length]);

// ---------- bagan: flowchart, DFD, dan UML ----------
// Koordinat (x, y = titik tengah) memakai bidang d.ukuran = [lebar, tinggi], lalu diperbesar atau diperkecil sesuai slide.
const BENTUK = {
  mulai: { w: 170, h: 50, c: '#15803d' }, // terminator
  io: { w: 230, h: 62, c: '#0369a1' }, // masukan atau keluaran (jajar genjang)
  proses: { w: 230, h: 62, c: '#0b7f7c' },
  keputusan: { w: 210, h: 100, c: '#b45309' },
  entitas: { w: 180, h: 70, c: '#1d4ed8' }, // entitas luar DFD
  bulat: { w: 140, h: 140, c: '#0b7f7c' }, // proses DFD
  simpan: { w: 230, h: 56, c: '#7c3aed' }, // simpanan data DFD
  aktor: { w: 120, h: 112, c: '#0b1b1c' },
  kasus: { w: 250, h: 66, c: '#0b7f7c' }, // use case
  kelas: { w: 240, h: 0, c: '#1d4ed8' },
};
export const NAMA_BENTUK = Object.keys(BENTUK);

export function ukuranSimpul(s) {
  const b = BENTUK[s.bentuk] || BENTUK.proses;
  const w = s.w || b.w;
  const h = s.bentuk === 'kelas' ? 38 + ((s.atribut || []).length * 22 + 10) + ((s.operasi || []).length * 22 + 10) : s.h || b.h;
  return { w, h, warna: s.warna || b.c };
}

function tepi(s, ke) {
  const { w, h } = ukuranSimpul(s);
  const dx = ke[0] - s.x || 1e-6;
  const dy = ke[1] - s.y || 1e-6;
  let t;
  if (s.bentuk === 'kasus' || s.bentuk === 'bulat') t = 1 / Math.hypot(dx / (w / 2), dy / (h / 2));
  else if (s.bentuk === 'keputusan') t = 1 / (Math.abs(dx) / (w / 2) + Math.abs(dy) / (h / 2));
  else t = Math.min(w / 2 / Math.abs(dx), h / 2 / Math.abs(dy));
  return [s.x + dx * t, s.y + dy * t];
}

function simpulBagan(s) {
  const { w, h, warna } = ukuranSimpul(s);
  const x = s.x - w / 2;
  const y = s.y - h / 2;
  const gaya = `class="bentuk" fill="${muda(warna, 0.12)}" stroke="${warna}" stroke-width="2.5"`;
  const tengah = (teks, lw, th, cy, o = {}) => {
    const t = muatTeks(teks, lw, th, o.besar || 20, 12, 1.2);
    return teksSvg(s.x, cy - t.tinggi / 2, t.baris, t.ukuran, { anchor: 'middle', tebal: o.tebal || 600, jarak: 1.2 });
  };
  let isi = '';
  if (s.bentuk === 'mulai') isi = `<rect ${gaya} x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>${tengah(s.j, w - 24, h - 6, s.y)}`;
  else if (s.bentuk === 'io') isi = `<polygon ${gaya} points="${x + 26},${y} ${x + w},${y} ${x + w - 26},${y + h} ${x},${y + h}"/>${tengah(s.j, w - 60, h - 8, s.y)}`;
  else if (s.bentuk === 'keputusan') isi = `<polygon ${gaya} points="${s.x},${y} ${x + w},${s.y} ${s.x},${y + h} ${x},${s.y}"/>${tengah(s.j, w * 0.62, h * 0.56, s.y, { besar: 18 })}`;
  else if (s.bentuk === 'entitas') isi = `<rect ${gaya} x="${x}" y="${y}" width="${w}" height="${h}" style="stroke-width:4"/>${tengah(s.j, w - 16, h - 10, s.y, { tebal: 800 })}`;
  else if (s.bentuk === 'bulat') isi = `<ellipse ${gaya} cx="${s.x}" cy="${s.y}" rx="${w / 2}" ry="${h / 2}"/>${s.nomor ? `${teksSvg(s.x, y + 12, [String(s.nomor)], 16, { anchor: 'middle', tebal: 800, warna })}<line x1="${x + w * 0.14}" x2="${x + w * 0.86}" y1="${y + 38}" y2="${y + 38}" stroke="${warna}" stroke-width="2"/>` : ''}${tengah(s.j, w * 0.76, h * 0.46, s.y + (s.nomor ? 14 : 0), { besar: 19 })}`;
  else if (s.bentuk === 'simpan') isi = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${muda(warna, 0.1)}"/><path class="bentuk" d="M${x + w} ${y}H${x}V${y + h}H${x + w}M${x + 48} ${y}V${y + h}" fill="none" stroke="${warna}" stroke-width="2.5"/>${teksSvg(x + 24, s.y - 10, [String(s.nomor || 'D')], 16, { anchor: 'middle', tebal: 800, warna })}${(() => { const t = muatTeks(s.j, w - 66, h - 8, 19, 12, 1.2); return teksSvg(x + 48 + (w - 48) / 2, s.y - t.tinggi / 2, t.baris, t.ukuran, { anchor: 'middle', tebal: 600, jarak: 1.2 }); })()}`;
  else if (s.bentuk === 'aktor') isi = `<g class="bentuk" fill="none" stroke="${warna}" stroke-width="3" stroke-linecap="round"><circle cx="${s.x}" cy="${y + 14}" r="11"/><path d="M${s.x} ${y + 25}v28M${s.x - 22} ${y + 36}h44M${s.x} ${y + 53}l-18 22M${s.x} ${y + 53}l18 22"/></g>${tengah(s.j, w, 32, y + h - 16, { besar: 18, tebal: 700 })}`;
  else if (s.bentuk === 'kasus') isi = `<ellipse ${gaya} cx="${s.x}" cy="${s.y}" rx="${w / 2}" ry="${h / 2}"/>${tengah(s.j, w * 0.78, h * 0.8, s.y, { besar: 18 })}`;
  else if (s.bentuk === 'kelas') {
    const a = s.atribut || [];
    const o = s.operasi || [];
    const yA = y + 38;
    const yO = yA + a.length * 22 + 10;
    isi = `<rect class="bentuk" x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff" stroke="${warna}" stroke-width="2.5"/><rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="36" fill="${muda(warna, 0.2)}"/><path d="M${x} ${yA}h${w}M${x} ${yO}h${w}" stroke="${warna}" stroke-width="2"/>${tengah(s.j, w - 14, 32, y + 19, { besar: 19, tebal: 800 })}${a.map((t, i) => teksSvg(x + 12, yA + 5 + i * 22, [t], muatTeks(t, w - 20, 22, 16, 12).ukuran)).join('')}${o.map((t, i) => teksSvg(x + 12, yO + 5 + i * 22, [t], muatTeks(t, w - 20, 22, 16, 12).ukuran)).join('')}`;
  } else isi = `<rect ${gaya} x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>${tengah(s.j, w - 18, h - 8, s.y)}`;
  // Kotak tak terlihat sebagai bidang klik dan batas teks.
  return `<g class="d-butir" ${s.l ? `data-l="${s.l}"` : ''} data-ket="${esc(s.k ? `${s.j}: ${s.k}` : s.j)}" tabindex="0"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent" stroke="none"/>${isi}</g>`;
}

function garisBagan(g, peta) {
  const a = peta[g.dari];
  const b = peta[g.ke];
  const lewat = g.lewat || [];
  const titik = [tepi(a, lewat[0] || [b.x, b.y]), ...lewat, tepi(b, lewat[lewat.length - 1] || [a.x, a.y])];
  const n = titik.length;
  const l = g.l ? `data-l="${g.l}"` : '';
  let out = `<g ${l}><polyline points="${titik.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${REDUP}" stroke-width="2.5" ${g.putus ? 'stroke-dasharray="9 7"' : ''}/>`;
  const sudut = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  if (g.panah !== false) {
    const t = sudut(titik[n - 2], titik[n - 1]);
    const [px, py] = titik[n - 1];
    const u = (d) => `${(px - 13 * Math.cos(t + d)).toFixed(1)},${(py - 13 * Math.sin(t + d)).toFixed(1)}`;
    out += `<polygon points="${px.toFixed(1)},${py.toFixed(1)} ${u(0.45)} ${u(-0.45)}" fill="${REDUP}"/>`;
  }
  if (g.ujung === 'komposisi') {
    const t = sudut(titik[0], titik[1]);
    const [px, py] = titik[0];
    const q = (jauh, sisi) => `${(px + jauh * Math.cos(t) - sisi * Math.sin(t)).toFixed(1)},${(py + jauh * Math.sin(t) + sisi * Math.cos(t)).toFixed(1)}`;
    out += `<polygon points="${q(0, 0)} ${q(12, 8)} ${q(24, 0)} ${q(12, -8)}" fill="${TINTA}"/>`;
  }
  // Angka multiplisitas di dekat ujung garis.
  for (const [teks, p, q] of [[g.a, titik[0], titik[1]], [g.b, titik[n - 1], titik[n - 2]]]) {
    if (!teks) continue;
    const t = sudut(p, q);
    out += teksSvg(p[0] + 30 * Math.cos(t) - 16 * Math.sin(t), p[1] + 30 * Math.sin(t) + 16 * Math.cos(t) - 10, [teks], 17, { anchor: 'middle', tebal: 700 });
  }
  if (g.label) {
    let terpanjang = 0;
    for (let i = 1; i < n - 1; i++) if (Math.hypot(titik[i + 1][0] - titik[i][0], titik[i + 1][1] - titik[i][1]) > Math.hypot(titik[terpanjang + 1][0] - titik[terpanjang][0], titik[terpanjang + 1][1] - titik[terpanjang][1])) terpanjang = i;
    const [mx, my] = g.lt || [(titik[terpanjang][0] + titik[terpanjang + 1][0]) / 2, (titik[terpanjang][1] + titik[terpanjang + 1][1]) / 2];
    const t = bungkus(g.label, g.lw || 160, 15);
    const lw = Math.max(...t.map((s) => lebarTeks(s, 15))) + 12;
    out += `<rect x="${mx - lw / 2}" y="${my - (t.length * 18) / 2 - 3}" width="${lw}" height="${t.length * 18 + 6}" rx="6" fill="#ffffff" opacity="0.95"/>${teksSvg(mx, my - (t.length * 18) / 2, t, 15, { anchor: 'middle', jarak: 1.2 })}`;
  }
  return `${out}</g>`;
}

function bagan(d) {
  const peta = Object.fromEntries(d.simpul.map((s) => [s.id, s]));
  const batas = (d.batas || []).map((b) => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="14" fill="none" stroke="${REDUP}" stroke-width="2" stroke-dasharray="4 6"/>${teksSvg(b.x + b.w / 2, b.y + 8, [b.j], 18, { anchor: 'middle', tebal: 800, warna: REDUP })}`).join('');
  return batas + (d.garis || []).map((g) => garisBagan(g, peta)).join('') + d.simpul.map(simpulBagan).join('');
}

// ---------- jenis diagram ----------
const JENIS = {
  bagan,
  // Proses berurutan; lebih dari 4 butir pada bidang sempit dibuat dua baris atau ke bawah.
  alur(d, w, h) {
    const n = d.butir.length;
    const tegak = w / n < 150;
    if (tegak) {
      const g = n > 4 ? 18 : 26;
      const th = (h - g * (n - 1)) / n;
      return d.butir.map((b, i) => (i ? panah(w / 2, i * (th + g) - g + 3, w / 2, i * (th + g) - 3, REDUP, i + 1) : '') + balok(w * 0.04, i * (th + g), w * 0.92, th, b, warnaKe(i, d), { l: i + 1, susun: 'datar' })).join('');
    }
    const g = 34;
    const bw = (w - g * (n - 1)) / n;
    const bh = Math.min(h, 300);
    const y = (h - bh) / 2;
    return d.butir.map((b, i) => (i ? panah(i * (bw + g) - g + 3, h / 2, i * (bw + g) - 3, h / 2, REDUP, i + 1) : '') + balok(i * (bw + g), y, bw, bh, b, warnaKe(i, d), { l: i + 1, susun: 'tegak' })).join('');
  },
  // Anak tangga naik dari kiri ke kanan.
  tangga(d, w, h) {
    const n = d.butir.length;
    const g = 10;
    const bw = (w - g * (n - 1)) / n;
    const naik = Math.min(h * 0.17, (h * 0.5) / Math.max(1, n - 1));
    return d.butir.map((b, i) => {
      const bh = h - naik * (n - 1 - i);
      return balok(i * (bw + g), h - bh, bw, bh, b, warnaKe(i, d), { l: i + 1, susun: 'tegak' });
    }).join('') + (d.sumbu ? teksSvg(0, 0, [d.sumbu], 16, { warna: REDUP }) : '');
  },
  siklus(d, w, h) {
    const n = d.butir.length;
    const bw = Math.min(250, w * 0.33);
    const bh = Math.min(118, h / (n > 4 ? 3.9 : 3.3));
    const rx = (w - bw) / 2 - 2;
    const ry = (h - bh) / 2 - 2;
    const pos = d.butir.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [w / 2 + rx * Math.cos(a), h / 2 + ry * Math.sin(a), a]; });
    let out = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${rx}" ry="${ry}" fill="none" stroke="${GARIS}" stroke-width="3" stroke-dasharray="7 9"/>`;
    for (let i = 0; i < n; i++) {
      const m = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n;
      const px = w / 2 + rx * Math.cos(m);
      const py = h / 2 + ry * Math.sin(m);
      const tx = -rx * Math.sin(m);
      const ty = ry * Math.cos(m);
      const p = Math.hypot(tx, ty);
      out += panah(px - (tx / p) * 8, py - (ty / p) * 8, px + (tx / p) * 8, py + (ty / p) * 8, REDUP, i + 1);
    }
    if (d.pusat) { const t = muatTeks(d.pusat, w * 0.24, h * 0.24, 26, 13); out += teksSvg(w / 2, h / 2 - t.tinggi / 2, t.baris, t.ukuran, { anchor: 'middle', tebal: 800 }); }
    return out + d.butir.map((b, i) => balok(pos[i][0] - bw / 2, pos[i][1] - bh / 2, bw, bh, b, warnaKe(i, d), { l: i + 1, susun: 'datar' })).join('');
  },
  // Lapisan dari atas ke bawah.
  lapisan(d, w, h) {
    const n = d.butir.length;
    const g = 12;
    const bh = (h - g * (n - 1)) / n;
    return d.butir.map((b, i) => balok(0, i * (bh + g), w, bh, b, warnaKe(i, d), { l: d.dariBawah ? n - i : i + 1, susun: 'datar' })).join('');
  },
  // Butir pertama = puncak.
  piramida(d, w, h) {
    const n = d.butir.length;
    const g = 8;
    const bh = (h - g * (n - 1)) / n;
    return d.butir.map((b, i) => {
      const bw = w * (0.5 + (0.5 * i) / Math.max(1, n - 1));
      return balok((w - bw) / 2, i * (bh + g), bw, bh, b, warnaKe(i, d), { l: n - i, susun: 'datar' });
    }).join('');
  },
  // Pusat di tengah, butir mengelilingi.
  hub(d, w, h) {
    const n = d.butir.length;
    const bw = Math.min(250, w * (n > 4 ? 0.32 : 0.34));
    const bh = Math.min(122, h / (n > 4 ? 4.1 : 3.1));
    const rx = (w - bw) / 2 - 2;
    const ry = (h - bh) / 2 - 2;
    // Empat butir ditaruh di empat sudut supaya lingkaran pusat tidak tertutup.
    const sudut = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const pos = d.butir.map((_, i) => {
      if (n === 4) return [w / 2 + rx * sudut[i][0], h / 2 + ry * sudut[i][1]];
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [w / 2 + rx * Math.cos(a), h / 2 + ry * Math.sin(a)];
    });
    let out = pos.map(([x, y], i) => `<line data-l="${i + 1}" x1="${w / 2}" y1="${h / 2}" x2="${x}" y2="${y}" stroke="${GARIS}" stroke-width="4"/>`).join('');
    const r = Math.min(n > 4 ? 72 : 96, w * 0.15, h * 0.22);
    const t = muatTeks(d.pusat || '', r * 1.6, r * 1.2, 24, 12);
    out += `<circle cx="${w / 2}" cy="${h / 2}" r="${r}" fill="${TINTA}"/>${teksSvg(w / 2, h / 2 - t.tinggi / 2, t.baris, t.ukuran, { warna: '#ffffff', tebal: 800, anchor: 'middle' })}`;
    return out + d.butir.map((b, i) => balok(pos[i][0] - bw / 2, pos[i][1] - bh / 2, bw, bh, b, warnaKe(i, d), { l: i + 1, susun: 'datar' })).join('');
  },
  // 2 sampai 3 kolom berisi daftar butir pendek.
  banding(d, w, h) {
    const n = d.kolom.length;
    const g = 20;
    const bw = (w - g * (n - 1)) / n;
    return d.kolom.map((k, i) => {
      const x = i * (bw + g);
      const warna = k.warna === 'baik' ? '#15803d' : k.warna === 'buruk' ? '#be123c' : warnaKe(i, d);
      const kepala = muatTeks(k.j, bw - 24, 56, 24, 13);
      const rh = (h - 78) / k.butir.length;
      return `<g data-l="${i + 1}"><rect x="${x}" y="0" width="${bw}" height="${h}" rx="16" fill="${muda(warna, 0.08)}" stroke="${warna}" stroke-width="2"/><rect x="${x}" y="0" width="${bw}" height="66" rx="16" fill="${warna}"/>${teksSvg(x + bw / 2, 33 - kepala.tinggi / 2, kepala.baris, kepala.ukuran, { warna: '#ffffff', tebal: 800, anchor: 'middle' })}${k.butir.map((s, j) => {
        const t = muatTeks(s, bw - 46, rh - 6, 21, 12, 1.22);
        const y = 74 + j * rh + (rh - t.tinggi) / 2;
        return `<circle cx="${x + 20}" cy="${y + t.ukuran * 0.6}" r="5" fill="${warna}"/>${teksSvg(x + 34, y, t.baris, t.ukuran, { jarak: 1.22 })}`;
      }).join('')}</g>`;
    }).join('');
  },
  // 2x2. kotak: [kiri atas, kanan atas, kiri bawah, kanan bawah]
  matriks(d, w, h) {
    const m = 44;
    const g = 10;
    const bw = (w - m - g) / 2;
    const bh = (h - m - g) / 2;
    const out = d.kotak.map((b, i) => balok(m + (i % 2) * (bw + g), Math.floor(i / 2) * (bh + g), bw, bh, b, b.warna || WARNA[[2, 0, 4, 1][i]], { l: i + 1, susun: 'tegak' })).join('');
    const sx = muatTeks(d.sumbu.x, w - m, 30, 19, 12);
    const sy = muatTeks(d.sumbu.y, h - m, 30, 19, 12);
    return `${out}${teksSvg(m + (w - m) / 2, h - 28, sx.baris, sx.ukuran, { anchor: 'middle', tebal: 700, warna: REDUP })}<g transform="translate(6 ${(h - m) / 2}) rotate(-90)">${teksSvg(0, 0, sy.baris, sy.ukuran, { anchor: 'middle', tebal: 700, warna: REDUP })}</g>`;
  },
  // Rantai nilai: panah chevron + kegiatan penopang di atasnya.
  rantai(d, w, h) {
    const n = d.butir.length;
    const penopang = d.penopang || [];
    const ph = penopang.length ? Math.min(52, (h * 0.45) / penopang.length) : 0;
    const atas = penopang.length * (ph + 8);
    let out = penopang.map((p, i) => balok(0, i * (ph + 8), w, ph, typeof p === 'string' ? { j: p } : p, '#475569', { l: 1, susun: 'datar' })).join('');
    const bw = w / n;
    const y = atas + 10;
    const bh = Math.min(h - y - (d.ujung ? 34 : 0), 230);
    out += d.butir.map((b, i) => {
      const x = i * bw;
      const c = warnaKe(i, d);
      const t = muatTeks(b.j, bw - 44, bh * 0.4, 21, 11);
      const k = b.k ? muatTeks(b.k, bw - 44, bh - t.tinggi - 18, 16, 10, 1.2) : null;
      const ty = y + (bh - t.tinggi - (k ? k.tinggi + 4 : 0)) / 2;
      return `<g class="d-butir" data-l="${i + 2}" data-ket="${esc(b.k ? `${b.j}: ${b.k}` : b.j)}" tabindex="0"><path d="M${x} ${y}h${bw - 18}l16 ${bh / 2}-16 ${bh / 2}h-${bw - 18}l16-${bh / 2}z" fill="${muda(c, 0.18)}" stroke="${c}" stroke-width="2"/>${teksSvg(x + bw / 2 + 4, ty, t.baris, t.ukuran, { anchor: 'middle', tebal: 700 })}${k ? teksSvg(x + bw / 2 + 4, ty + t.tinggi + 4, k.baris, k.ukuran, { anchor: 'middle', warna: REDUP, jarak: 1.2 }) : ''}</g>`;
    }).join('');
    return out + (d.ujung ? teksSvg(w, y + bh + 8, [d.ujung], 18, { anchor: 'end', tebal: 800 }) : '');
  },
  // Diagram batang mendatar. data: [{j, n, label}]
  batang(d, w, h) {
    const maks = Math.max(...d.data.map((x) => x.n));
    const rh = h / d.data.length;
    const kiri = w * 0.3;
    return d.data.map((x, i) => {
      const lb = Math.max(6, ((w - kiri - 120) * x.n) / maks);
      const y = i * rh;
      const t = muatTeks(x.j, kiri - 12, rh - 8, 21, 12);
      return `<g class="d-butir" data-l="${i + 1}" data-ket="${esc(`${x.j}: ${x.label ?? x.n}`)}" tabindex="0">${teksSvg(0, y + (rh - t.tinggi) / 2, t.baris, t.ukuran, { tebal: 600 })}<rect x="${kiri}" y="${y + rh * 0.2}" width="${lb}" height="${rh * 0.6}" rx="8" fill="${x.warna || warnaKe(i, d)}"/>${teksSvg(kiri + lb + 10, y + rh / 2 - 11, [String(x.label ?? x.n)], 19, { tebal: 800 })}</g>`;
    }).join('');
  },
  // Simpul pada kisi (x, y dalam 0..100) dengan garis berlabel: [dari, ke, label, panah?]
  relasi(d, w, h) {
    const bw = Math.min(d.lebar || 220, w * 0.3);
    const bh = d.tinggi || 100;
    const pos = Object.fromEntries(d.simpul.map((s) => [s.id, [(s.x / 100) * (w - bw) + bw / 2, (s.y / 100) * (h - bh) + bh / 2]]));
    let out = (d.garis || []).map(([a, b, label, arah], i) => {
      const [x1, y1] = pos[a];
      const [x2, y2] = pos[b];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const potong = Math.min((bw / 2 + 4) / Math.abs(dx || 1e-6), (bh / 2 + 4) / Math.abs(dy || 1e-6));
      const p = [x1 + dx * potong, y1 + dy * potong, x2 - dx * potong, y2 - dy * potong];
      const l = i + 1;
      let g = arah === false ? `<line data-l="${l}" x1="${p[0]}" y1="${p[1]}" x2="${p[2]}" y2="${p[3]}" stroke="${REDUP}" stroke-width="3"/>` : panah(p[0], p[1], p[2], p[3], REDUP, l);
      if (label) {
        const t = bungkus(label, 150, 15);
        const mx = (p[0] + p[2]) / 2;
        const my = (p[1] + p[3]) / 2;
        const lw = Math.max(...t.map((s) => s.length)) * 15 * LEBAR_HURUF + 12;
        g += `<g data-l="${l}"><rect x="${mx - lw / 2}" y="${my - (t.length * 19) / 2 - 3}" width="${lw}" height="${t.length * 19 + 6}" rx="7" fill="#ffffff" stroke="${GARIS}"/>${teksSvg(mx, my - (t.length * 19) / 2, t, 15, { anchor: 'middle', warna: TINTA })}</g>`;
      }
      return g;
    }).join('');
    out += d.simpul.map((s, i) => balok(pos[s.id][0] - bw / 2, pos[s.id][1] - bh / 2, bw, bh, s, s.warna || warnaKe(i, d), { susun: s.susun || 'datar' })).join('');
    return out;
  },
};
export const JENIS_DIAGRAM = Object.keys(JENIS);

export function diagramSvg(d, w, h, judul = '') {
  const f = JENIS[d.jenis];
  if (!f) throw new Error(`jenis diagram tidak dikenal: ${d.jenis}`);
  const [lw, th] = d.ukuran || [w, h];
  return `<svg viewBox="-2 -2 ${lw + 4} ${th + 4}" role="img" aria-label="${esc(judul || 'Diagram')}" preserveAspectRatio="xMidYMid meet">${f(d, lw, th)}</svg>`;
}

// Teks setara diagram (untuk mode baca di layar kecil dan pembaca layar).
export function butirDiagram(d) {
  if (d.jenis === 'banding') return d.kolom.map((k) => ({ j: k.j, k: k.butir.join('; ') }));
  if (d.jenis === 'matriks') return d.kotak;
  if (d.jenis === 'batang') return d.data.map((x) => ({ j: x.j, k: String(x.label ?? x.n) }));
  if (d.jenis === 'rantai') return [...(d.penopang || []).map((p) => (typeof p === 'string' ? { j: p } : p)), ...d.butir];
  if (d.jenis === 'bagan') {
    const nama = Object.fromEntries(d.simpul.map((s) => [s.id, s.j]));
    return [
      ...d.simpul.map((s) => ({ j: s.nomor ? `${s.nomor} ${s.j}` : s.j, k: s.k || [...(s.atribut || []), ...(s.operasi || [])].join(', ') })),
      ...(d.garis || []).map((g) => ({ j: `${nama[g.dari]} → ${nama[g.ke]}`, k: [g.label, g.a && g.b ? `${g.a} ke ${g.b}` : ''].filter(Boolean).join(', ') })),
    ];
  }
  if (d.jenis === 'relasi') {
    const nama = Object.fromEntries(d.simpul.map((s) => [s.id, s.j]));
    return [...d.simpul, ...(d.garis || []).filter((g) => g[2]).map(([a, b, l]) => ({ j: `${nama[a]} → ${nama[b]}`, k: l }))];
  }
  return d.butir;
}

// ---------- komik ----------
const KULIT = '#f2c39a';
export const LATAR = {
  gudang: (w, h) => `<rect width="${w}" height="${h}" fill="#e8f0f2"/>${[30, 150].map((x) => `<g stroke="#8aa3a8" stroke-width="4" fill="none"><path d="M${x} 70v170M${x + 90} 70v170M${x} 130h90M${x} 190h90"/></g><g fill="#c8975a" stroke="#8a6234"><rect x="${x + 8}" y="96" width="34" height="32"/><rect x="${x + 48}" y="104" width="30" height="24"/><rect x="${x + 14}" y="158" width="52" height="30"/></g>`).join('')}`,
  kantor: (w, h) => `<rect width="${w}" height="${h}" fill="#eef2fb"/><rect x="${w - 150}" y="40" width="110" height="90" fill="#cfe4ff" stroke="#8aa8d8" stroke-width="4"/><path d="M${w - 95} 40v90M${w - 150} 85h110" stroke="#8aa8d8" stroke-width="3"/><rect x="30" y="190" width="150" height="12" fill="#a9794a"/><path d="M45 202v48M165 202v48" stroke="#a9794a" stroke-width="8"/><rect x="70" y="140" width="72" height="46" rx="4" fill="#334155"/><rect x="76" y="146" width="60" height="34" fill="#7dd3fc"/>`,
  toko: (w, h) => `<rect width="${w}" height="${h}" fill="#fdf3e3"/><path d="M0 0h${w}v38c-20 22-40 22-60 0-20 22-40 22-60 0-20 22-40 22-60 0-20 22-40 22-60 0-20 22-40 22-60 0-20 22-40 22-60 0-20 22-40 22-60 0-20 22-40 22-60 0-20 22-40 22-60 0z" fill="#d9544d"/><g fill="#7fb77e"><rect x="28" y="110" width="28" height="40"/><rect x="64" y="122" width="28" height="28"/></g><g fill="#6a9fd8"><circle cx="122" cy="136" r="14"/><circle cx="154" cy="136" r="14"/></g><path d="M18 152h160M18 196h160" stroke="#a9794a" stroke-width="7"/><rect x="40" y="166" width="46" height="30" fill="#e5b567"/><rect x="100" y="170" width="52" height="26" fill="#c98bbd"/>`,
  rapat: (w, h) => `<rect width="${w}" height="${h}" fill="#f1f5f4"/><rect x="${w / 2 - 120}" y="55" width="240" height="105" rx="6" fill="#ffffff" stroke="#64748b" stroke-width="4"/><path d="M${w / 2 - 90} 135l45-30 40 15 55-45 45 20" fill="none" stroke="#0b7f7c" stroke-width="5"/><ellipse cx="${w / 2}" cy="252" rx="${w * 0.42}" ry="24" fill="#a9794a"/>`,
  jalan: (w, h) => `<rect width="${w}" height="${h}" fill="#d9f0ff"/><rect y="210" width="${w}" height="${h - 210}" fill="#8b949e"/><path d="M0 245h${w}" stroke="#fff" stroke-width="5" stroke-dasharray="26 22"/><g transform="translate(40 120)"><rect width="110" height="70" fill="#0b7f7c"/><path d="M110 22h36l24 26v22h-60z" fill="#1fbf75"/><circle cx="32" cy="76" r="15" fill="#1f2937"/><circle cx="140" cy="76" r="15" fill="#1f2937"/></g>`,
  rumah: (w, h) => `<rect width="${w}" height="${h}" fill="#fff4ee"/><rect x="40" y="60" width="90" height="80" fill="#cfe4ff" stroke="#c2855a" stroke-width="5"/><rect x="${w - 190}" y="150" width="150" height="60" rx="18" fill="#7c8fc9"/><rect x="${w - 190}" y="195" width="150" height="35" rx="8" fill="#6478b4"/>`,
  kelas: (w, h) => `<rect width="${w}" height="${h}" fill="#f6f4ea"/><rect x="40" y="45" width="${w * 0.55}" height="110" fill="#1f5f4a" stroke="#8a6234" stroke-width="7"/><path d="M70 80h120M70 105h190M70 128h90" stroke="#e8fff4" stroke-width="4"/>`,
  server: (w, h) => `<rect width="${w}" height="${h}" fill="#e6ebf5"/>${[30, 110, 190].map((x) => `<rect x="${x}" y="60" width="58" height="180" rx="6" fill="#1f2937"/>${[80, 110, 140, 170, 200].map((y) => `<circle cx="${x + 14}" cy="${y}" r="4" fill="#34d399"/><path d="M${x + 24} ${y}h24" stroke="#64748b" stroke-width="5"/>`).join('')}`).join('')}`,
};
const MUKA = {
  senang: '<path d="M-9 6q9 10 18 0" fill="none" stroke="#7a3b1d" stroke-width="3" stroke-linecap="round"/>',
  biasa: '<path d="M-7 9h14" stroke="#7a3b1d" stroke-width="3" stroke-linecap="round"/>',
  cemas: '<path d="M-8 12q8-8 16 0" fill="none" stroke="#7a3b1d" stroke-width="3" stroke-linecap="round"/>',
  bingung: '<path d="M-8 10q4-5 8 0t8 0" fill="none" stroke="#7a3b1d" stroke-width="3" stroke-linecap="round"/>',
  kaget: '<circle cy="10" r="5" fill="#7a3b1d"/>',
};

function orang(x, y, t) {
  const baju = t.baju || '#0b7f7c';
  const rambut = t.rambut || '#2b2118';
  const gaya = t.gaya === 'hijab'
    ? `<path d="M-30 6c0-52 60-52 60 0 0 22 8 34 8 46h-76c0-12 8-24 8-46z" fill="${rambut}"/><circle cy="2" r="21" fill="${KULIT}"/>`
    : t.gaya === 'panjang'
      ? `<path d="M-27 28c-6-70 60-70 54 0z" fill="${rambut}"/><circle r="23" fill="${KULIT}"/><path d="M-23-6c6-24 40-24 46 0-14-4-30-4-46 0" fill="${rambut}"/>`
      : `<circle r="23" fill="${KULIT}"/><path d="M-23-4c0-32 46-32 46 0-8-10-34-12-46 0" fill="${rambut}"/>`;
  return `<g transform="translate(${x} ${y})"><path d="M-34 96c0-52 14-66 34-66s34 14 34 66z" fill="${baju}"/><g>${gaya}<circle cx="-8" cy="-2" r="2.8" fill="#26160c"/><circle cx="8" cy="-2" r="2.8" fill="#26160c"/>${MUKA[t.muka] || MUKA.biasa}</g></g>`;
}

// panel = { latar, tokoh: [{n, baju, rambut, gaya, muka, x}], balon: [[indeksTokoh, teks]], ket }
export function panelSvg(panel, nomor = 1, w = 560) {
  const h = 340;
  let out = (LATAR[panel.latar] || LATAR.kantor)(w, h);
  const tokoh = (panel.tokoh || []).map((t, i, a) => ({ ...t, px: t.x !== undefined ? (t.x / 100) * w : a.length === 1 ? w * 0.68 : w * (0.32 + (0.5 * i) / (a.length - 1)) }));
  out += tokoh.map((t) => orang(t.px, 232, t) + (t.n ? `<rect x="${t.px - 52}" y="308" width="104" height="24" rx="12" fill="#0b1b1c"/>${teksSvg(t.px, 310, [t.n], 15, { warna: '#ffffff', tebal: 700, anchor: 'middle' })}` : '')).join('');
  const balon = panel.balon || [];
  let bawahKiri = 12;
  let bawahKanan = 12;
  balon.forEach(([i, teks]) => {
    const t = tokoh[i] || tokoh[0];
    const bw = balon.length === 1 ? w * 0.62 : w * 0.47;
    const isi = muatTeks(teks, bw - 24, 140, w > 600 ? 23 : 21, 14, 1.22);
    const bh = isi.tinggi + 18;
    const kiri = t.px < w / 2;
    const x = Math.max(10, Math.min(w - bw - 10, t.px - bw / 2));
    // Dua balon di sisi yang sama ditumpuk, bukan saling menutupi.
    const tumpang = balon.length > 1 && Math.abs((tokoh[balon[0][0]] || t).px - (tokoh[balon[1][0]] || t).px) < bw;
    const y = tumpang ? Math.max(bawahKiri, bawahKanan) : kiri ? bawahKiri : bawahKanan;
    if (kiri) bawahKiri = y + bh + 8; else bawahKanan = y + bh + 8;
    const ekorX = Math.max(x + 24, Math.min(x + bw - 24, t.px));
    out += `<path d="M${ekorX - 11} ${y + bh - 2}L${t.px} ${Math.min(206, y + bh + 20)}L${ekorX + 11} ${y + bh - 2}z" fill="#ffffff" stroke="#0b1b1c" stroke-width="2"/><rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="16" fill="#ffffff" stroke="#0b1b1c" stroke-width="2"/><path d="M${ekorX - 9} ${y + bh - 2.5}h18" stroke="#ffffff" stroke-width="3"/>${teksSvg(x + bw / 2, y + 9, isi.baris, isi.ukuran, { anchor: 'middle', jarak: 1.22 })}`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(`Panel ${nomor}: ${panel.ket || ''}`)}">${out}<rect width="${w}" height="${h}" fill="none" stroke="#0b1b1c" stroke-width="5"/></svg>`;
}
