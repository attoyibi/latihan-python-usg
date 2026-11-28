// Isian lembar kerja berbentuk tabel. Disimpan sebagai teks biasa (satu baris per baris tabel, sel dipisah " ¦ ")
// supaya cocok dengan kolom "jawaban" yang sudah ada. Kolom dengan "tetap" punya label baris yang sudah diisi di kolom pertama.
// Fungsi murni, dipakai halaman peserta, PDF, dan dashboard dosen.
import { lulus } from "./tugas-praktik.js";

export const BARIS_MAKS = 12;

const bersih = (x) => String(x || "").replace(/[\r\n¦]+/g, " ").trim();

/** baris: array sel. Baris yang tidak diisi peserta dibuang (label tetap tidak dihitung sebagai isian). */
export const tabelKeTeks = (baris, tetap) =>
  baris
    .map((r) => r.map(bersih))
    .filter((r) => r.slice(tetap ? 1 : 0).some(Boolean))
    .map((r) => r.join(" ¦ "))
    .join("\n");

const pecah = (teks) =>
  String(teks || "")
    .split("\n")
    .filter((x) => x.trim())
    .map((x) => x.split("¦").map((y) => y.trim()));

const pas = (sel, lebar) => Array.from({ length: lebar }, (_, i) => sel[i] || "");

export function teksKeTabel(teks, lebar, minimal, tetap) {
  const baris = pecah(teks);
  if (tetap) {
    const hasil = tetap.map((label) => pas(baris.find((r) => r[0] === label) || [label], lebar));
    // Isian lama berupa teks bebas tidak dibuang: ditaruh di kolom kedua baris pertama.
    const lain = baris.filter((r) => !tetap.includes(r[0]));
    if (lain.length) hasil[0][1] = [hasil[0][1], ...lain.map((r) => r.filter(Boolean).join(" "))].filter(Boolean).join(" ");
    return hasil;
  }
  const hasil = baris.map((r) => pas(r, lebar));
  while (hasil.length < minimal) hasil.push(Array(lebar).fill(""));
  return hasil;
}

/** Banyak huruf yang benar-benar diisi peserta (tanpa pemisah dan label tetap). */
export function panjangIsi(kolom, teks) {
  // Tugas praktik: "panjang" adalah banyaknya pemeriksaan susunan yang terpenuhi (0 bila belum diisi).
  if (kolom && kolom.jenis) return teks ? lulus(kolom, teks) : 0;
  if (!kolom || !kolom.kolom) return String(teks || "").trim().length;
  return pecah(teks).reduce((a, r) => a + r.slice(kolom.tetap && kolom.tetap.includes(r[0]) ? 1 : 0).join("").length, 0);
}

/** Baris yang terisi, untuk ditampilkan di PDF dan dashboard dosen. */
export const barisTerisi = (kolom, teks) => pecah(teks).map((r) => pas(r, kolom.kolom.length));
