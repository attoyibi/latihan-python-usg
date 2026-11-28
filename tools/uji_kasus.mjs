// Memeriksa kasus lembar kerja (data/kuliah/<mk>/kasus) dan isian tabel.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { kolomUntuk, KOLOM, tabelKeTeks, teksKeTabel } from "../site/js/laporan.js";
import { JENIS_BUKTI } from "../site/js/kasus.js";

const situs = join(dirname(fileURLToPath(import.meta.url)), "..", "site");
const baca = (...p) => JSON.parse(readFileSync(join(situs, ...p), "utf8"));
let gagal = 0;
const cek = (nama, ok) => {
  if (!ok) gagal += 1;
  console.log((ok ? "OK    " : "GAGAL ") + nama);
};
const teks = (x) => typeof x === "string" && x.trim().length > 0;
const daftar = (x, n = 1) => Array.isArray(x) && x.length >= n && x.every(teks);

let jumlah = 0;
for (const k of baca("data", "matakuliah.json")) {
  let materi;
  try { materi = baca("data", "kuliah", k.id, "materi.json"); } catch { continue; }
  for (const m of materi.filter((x) => x.kasus)) {
    jumlah += 1;
    const w = `${k.id} bab ${m.bab}`;
    const d = baca("data", "kuliah", k.id, "kasus", `bab-${String(m.bab).padStart(2, "0")}.json`);
    cek(`${w}: cerita, tugas, dan yang dinilai`, d.bab === m.bab && teks(d.judul) && daftar(d.cerita) && teks(d.tugas) && daftar(d.dinilai, 2));
    cek(`${w}: minimal tiga bukti yang sah`, d.bukti.length >= 3 && d.bukti.every((b) => teks(b.judul) && JENIS_BUKTI.includes(b.jenis) && (
      b.jenis === "pesan" ? b.pesan.length && b.pesan.every((p) => daftar(p, 2)) :
      b.jenis === "tabel" ? daftar(b.kepala, 2) && b.baris.every((r) => r.length === b.kepala.length && r.every(teks)) :
      b.jenis === "layar" ? teks(b.kepala) && daftar(b.isi) : daftar(b.isi))));
    const kol = kolomUntuk(m);
    cek(`${w}: lembar kerja hanya pertanyaan kasus, tanpa id ganda`, kol === m.lembar && new Set(kol.map((x) => x.id)).size === kol.length);
    cek(`${w}: tiap pertanyaan lengkap`, kol.every((x) => teks(x.label) && teks(x.petunjuk) && x.min > 0 && daftar(x.langkah) && teks(x.contoh) && (!x.kolom || (daftar(x.kolom, 2) && x.baris >= 2 && x.baris <= 8))));
  }
}
cek("ada bab berkasus", jumlah > 0);
cek("bab tanpa kasus tetap memakai kolom umum", kolomUntuk({ bab: 1 }) === KOLOM && kolomUntuk({ lembar: [{ id: "x", min: 1 }] }).length === 5);

const isi = [["Terima", "Kasir", ""], ["", "", ""], ["baris\nbaru ¦ x", "b", "c"]];
const s = tabelKeTeks(isi);
cek("tabel: baris kosong dibuang, pemisah dan baris baru dibersihkan", s === "Terima ¦ Kasir ¦ \nbaris baru   x ¦ b ¦ c");
const balik = teksKeTabel(s, 3, 4);
cek("tabel: dibaca kembali sama dan dilengkapi sampai jumlah minimal", balik.length === 4 && balik[0][0] === "Terima" && balik[0][1] === "Kasir" && balik[0][2] === "" && balik[1][2] === "c" && balik[3].every((x) => x === ""));
cek("tabel: kosong menjadi teks kosong", tabelKeTeks([["", ""], [" ", ""]]) === "" && teksKeTabel("", 2, 2).length === 2);

console.log(gagal ? `\n${gagal} uji gagal.` : "\nSemua uji kasus lulus.");
process.exit(gagal ? 1 : 0);
