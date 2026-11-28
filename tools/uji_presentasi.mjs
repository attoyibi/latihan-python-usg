#!/usr/bin/env node
// Memeriksa materi presentasi semua mata kuliah yang memakai "presentasi": true.
// Jalankan:  node tools/uji_presentasi.mjs
// Contoh berkas untuk uji cetak: node tools/uji_presentasi.mjs --cetak <mk> <bab> <berkas.html>
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { htmlSlide, JENIS_SLIDE, labelRps } from "../site/js/presentasi/slide.js";
import { LAB } from "../site/js/presentasi/lab.js";
import { JENIS_DIAGRAM, NAMA_IKON, NAMA_BENTUK, LATAR, ukuranSimpul } from "../site/js/presentasi/svg.js";

const situs = join(dirname(fileURLToPath(import.meta.url)), "..", "site");
const baca = (...p) => JSON.parse(readFileSync(join(situs, ...p), "utf8"));
const nn = (b) => String(b).padStart(2, "0");

if (process.argv[2] === "--cetak") {
  const [mk, bab, keluar] = process.argv.slice(3);
  const k = baca("data", "matakuliah.json").find((x) => x.id === mk);
  const d = baca("data", "kuliah", mk, "presentasi", `bab-${nn(bab)}.json`);
  const css = readFileSync(join(situs, "css", "presentasi.css"), "utf8");
  const jadwal = labelRps(baca("data", "kuliah", mk, "materi.json").find((x) => x.bab === Number(bab)));
  const isi = d.slide.map((s, i) => `<article class="pr-slide jenis-${s.jenis}"><div class="pr-isi">${htmlSlide(s, { mataKuliah: k.nama, bab: Number(bab), sumber: k.sumber, jadwal })}</div><footer><span>${k.nama} · Bab ${bab} · ${jadwal}</span><span>${i + 1} / ${d.slide.length}</span></footer></article>`).join("");
  writeFileSync(keluar, `<!doctype html><html lang="id"><head><meta charset="utf-8"><style>:root{--line:#dbe6e5}body{margin:0;font-family:"Segoe UI",sans-serif}${css}</style></head><body class="pr-cetak"><div class="layout"><div class="pr pr-baca pr-offline"><div class="pr-panggung"><div class="pr-skala">${isi.replace(/<div class="pr-aksi">.*?<\/div>/g, "").replace(/ hidden>/g, ">")}</div></div></div></div></body></html>`);
  console.log("ditulis", keluar);
  process.exit(0);
}

let gagal = 0;
const salah = (w, pesan) => { gagal++; console.log(`GAGAL ${w}: ${pesan}`); };
const teks = (v) => typeof v === "string" && v.trim().length > 0;
const daftarTeks = (v, min = 1) => Array.isArray(v) && v.length >= min && v.every(teks);

function cekDiagram(w, g) {
  if (!g || !JENIS_DIAGRAM.includes(g.jenis)) return salah(w, `jenis diagram tidak dikenal: ${g && g.jenis}`);
  if (g.jenis === "bagan") {
    if (!Array.isArray(g.ukuran) || !Array.isArray(g.simpul) || g.simpul.length < 2 || g.simpul.length > 16) return salah(w, "bagan butuh ukuran dan 2..16 simpul");
    const id = new Set(g.simpul.map((s) => s.id));
    if (id.size !== g.simpul.length) salah(w, "id simpul bagan harus unik");
    for (const s of g.simpul) {
      if (!NAMA_BENTUK.includes(s.bentuk) || !teks(s.j)) salah(w, `simpul tidak sah: ${s.id}`);
      const u = ukuranSimpul(s);
      if (!(s.x - u.w / 2 >= 0 && s.x + u.w / 2 <= g.ukuran[0] && s.y - u.h / 2 >= 0 && s.y + u.h / 2 <= g.ukuran[1])) salah(w, `simpul ${s.id} keluar bidang (tinggi ${u.h})`);
    }
    for (const x of g.garis || []) if (!id.has(x.dari) || !id.has(x.ke)) salah(w, `garis menunjuk simpul yang tidak ada: ${x.dari}, ${x.ke}`);
    return;
  }
  const butir = g.jenis === "matriks" ? g.kotak : g.jenis === "banding" ? g.kolom : g.jenis === "batang" ? g.data : g.jenis === "relasi" ? g.simpul : g.butir;
  if (!Array.isArray(butir) || butir.length < 2 || butir.some((b) => !teks(b.j))) salah(w, "butir diagram minimal 2 dan berjudul");
  else {
    const batas = { alur: 6, tangga: 5, siklus: 6, lapisan: 7, piramida: 5, hub: 6, banding: 3, matriks: 4, rantai: 6, batang: 8, relasi: 8 }[g.jenis];
    if (butir.length > batas) salah(w, `diagram ${g.jenis} maksimal ${batas} butir`);
    for (const b of butir) {
      if (b.j.length > 40) salah(w, `judul butir terlalu panjang: ${b.j}`);
      if (b.k && b.k.length > 130) salah(w, `keterangan butir terlalu panjang: ${b.k}`);
      if (b.ikon && !NAMA_IKON.includes(b.ikon)) salah(w, `ikon tidak ada: ${b.ikon}`);
    }
  }
  if (g.jenis === "matriks" && (!g.sumbu || !teks(g.sumbu.x) || !teks(g.sumbu.y) || g.kotak.length !== 4)) salah(w, "matriks butuh 4 kotak dan sumbu x, y");
  if (g.jenis === "banding" && g.kolom.some((k) => !daftarTeks(k.butir))) salah(w, "tiap kolom banding butuh butir");
  if (g.jenis === "hub" && !teks(g.pusat)) salah(w, "hub butuh teks pusat");
  if (g.jenis === "relasi") {
    const id = new Set(g.simpul.map((s) => s.id));
    for (const [a, b] of g.garis || []) if (!id.has(a) || !id.has(b)) salah(w, `garis menunjuk simpul yang tidak ada: ${a}, ${b}`);
    if (g.simpul.some((s) => !(s.x >= 0 && s.x <= 100 && s.y >= 0 && s.y <= 100))) salah(w, "x dan y simpul harus 0..100");
  }
}

// Menekan tombol-tombol simulasi (urutan tetap) untuk memastikan tidak ada galat, tampilan rusak, atau jalan buntu.
function ujiLab(w, nama) {
  const L = LAB[nama];
  let acak = 7;
  for (let putaran = 0; putaran < 60; putaran++) {
    const s = L.awal();
    for (let langkah = 0; langkah < 60; langkah++) {
      const html = L.tampil(s);
      if (/undefined|NaN|\[object/.test(html)) return salah(w, `simulasi ${nama} menampilkan undefined, NaN, atau [object]`);
      const tombol = [...html.matchAll(/<button[^>]*data-a="([^"]*)" data-v="([^"]*)"[^>]*>/g)].filter((m) => !m[0].includes(" disabled"));
      if (!tombol.length) return salah(w, `simulasi ${nama} buntu: tidak ada tombol yang bisa ditekan`);
      acak = (acak * 48271) % 2147483647;
      const [, a, v] = tombol[acak % tombol.length];
      try { L.aksi(s, a, v); } catch (e) { return salah(w, `simulasi ${nama} galat pada ${a}=${v}: ${e.message}`); }
    }
  }
}

function cekSlide(w, s) {
  if (!JENIS_SLIDE[s.jenis]) return salah(w, `jenis slide tidak dikenal: ${s.jenis}`);
  if (s.jenis === "lab") {
    if (!LAB[s.lab]) return salah(w, `simulasi tidak dikenal: ${s.lab}`);
    if (!teks(s.judul) || !teks(s.tugas)) salah(w, "simulasi butuh judul dan tugas");
    return ujiLab(w, s.lab);
  }
  const perlu = (k, ok = teks(s[k])) => ok || salah(w, `kolom '${k}' tidak sah`);
  if (["konsep", "gambar", "tabel"].includes(s.jenis)) perlu("judul");
  if (s.jenis === "sampul") { perlu("judul"); (s.ikon || []).forEach((n) => NAMA_IKON.includes(n) || salah(w, `ikon tidak ada: ${n}`)); }
  if (s.jenis === "komik") {
    perlu("panel", Array.isArray(s.panel) && s.panel.length >= 2 && s.panel.length <= 4);
    for (const p of s.panel || []) {
      if (!LATAR[p.latar]) salah(w, `latar tidak dikenal: ${p.latar}`);
      if (!teks(p.ket)) salah(w, "tiap panel butuh keterangan");
      for (const [i, t] of p.balon || []) {
        if (!(p.tokoh || [])[i]) salah(w, `balon menunjuk tokoh ${i} yang tidak ada`);
        if (!teks(t) || t.length > 90) salah(w, `teks balon kosong atau lebih dari 90 huruf: ${t}`);
      }
      if ((p.balon || []).length > 2) salah(w, "maksimal dua balon per panel");
    }
  }
  if (["tujuan", "aturan", "rangkuman"].includes(s.jenis)) perlu("butir", daftarTeks(s.butir, 2) && s.butir.length <= 6);
  if (s.jenis === "konsep") { perlu("kunci"); perlu("sederhana"); perlu("penting"); cekDiagram(w, s.gambar); }
  if (s.jenis === "gambar") cekDiagram(w, s.gambar);
  if (s.jenis === "tabel") perlu("baris", daftarTeks(s.kepala, 2) && Array.isArray(s.baris) && s.baris.length >= 2 && s.baris.length <= 7 && s.baris.every((b) => b.length === s.kepala.length && b.every(teks)));
  if (s.jenis === "contoh") { perlu("situasi"); perlu("langkah", Array.isArray(s.langkah) && s.langkah.length >= 2 && s.langkah.length <= 5 && s.langkah.every((l) => daftarTeks(l, 2))); }
  if (s.jenis === "kuis") {
    perlu("tanya"); perlu("jelaskan");
    perlu("opsi", daftarTeks(s.opsi, 3) && s.opsi.length <= 5);
    perlu("benar", Array.isArray(s.benar) && s.benar.length >= 1 && s.benar.length < (s.opsi || []).length && s.benar.every((i) => Number.isInteger(i) && s.opsi[i] !== undefined));
  }
  if (s.jenis === "pilah") { perlu("tanya"); perlu("wadah", daftarTeks(s.wadah, 2) && s.wadah.length <= 4); perlu("kartu", Array.isArray(s.kartu) && s.kartu.length >= 4 && s.kartu.length <= 8 && s.kartu.every((k) => teks(k[0]) && s.wadah[k[1]] !== undefined)); }
  if (s.jenis === "salah") perlu("pasangan", Array.isArray(s.pasangan) && s.pasangan.length >= 2 && s.pasangan.length <= 6 && s.pasangan.every((p) => daftarTeks(p, 2)));
  if (s.jenis === "diskusi") perlu("tanya", daftarTeks(s.tanya, 1) && s.tanya.length <= 4);
}

for (const k of baca("data", "matakuliah.json").filter((x) => x.presentasi === true)) {
  if (!k.sumber || !/^https:\/\//.test(k.sumber.url || "")) salah(k.id, "mata kuliah presentasi butuh sumber.url (https)");
  const materi = baca("data", "kuliah", k.id, "materi.json");
  for (const m of materi) {
    const w0 = `${k.id}/presentasi/bab-${nn(m.bab)}.json`;
    if (!existsSync(join(situs, "data", "kuliah", k.id, "presentasi", `bab-${nn(m.bab)}.json`))) { salah(w0, "berkas tidak ada"); continue; }
    const d = baca("data", "kuliah", k.id, "presentasi", `bab-${nn(m.bab)}.json`);
    if (d.bab !== m.bab) salah(w0, "kolom bab tidak cocok");
    const r = m.rps;
    if (!r || !["utama", "pendukung", "pengayaan"].includes(r.sifat) || !Array.isArray(r.minggu) || (r.sifat !== "pengayaan" && !r.minggu.length) || r.minggu.some((x) => !(x >= 1 && x <= 16))) salah(w0, "materi.json: kolom rps tidak sah");
    if (!Array.isArray(d.slide) || d.slide.length < 12) { salah(w0, "minimal 12 slide"); continue; }
    d.slide.forEach((s, i) => {
      const w = `${w0} slide ${i + 1}`;
      const sebelum = gagal;
      cekSlide(w, s);
      if (gagal !== sebelum) return;
      try {
        const h = htmlSlide(s, { mataKuliah: k.nama, bab: m.bab, sumber: k.sumber, jadwal: labelRps(m) });
        if (/undefined|NaN|\[object/.test(h)) salah(w, "hasil gambar memuat undefined, NaN, atau [object]");
      } catch (e) {
        salah(w, `gagal digambar: ${e.message}`);
      }
    });
    const ada = new Set(d.slide.map((s) => s.jenis));
    for (const j of ["sampul", "komik", "tujuan", "konsep", "kuis", "rangkuman", "sumber"]) if (!ada.has(j)) salah(w0, `belum ada slide ${j}`);
    console.log(`${gagal ? "..   " : "OK    "}${w0}: ${d.slide.length} slide`);
  }
}
console.log(gagal ? `\n${gagal} masalah.` : "\nSemua materi presentasi sah.");
process.exit(gagal ? 1 : 0);
