// Memeriksa kasus lembar kerja (data/kuliah/<mk>/kasus) dan isian tabel.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { kolomUntuk, KOLOM, tabelKeTeks, teksKeTabel } from "../site/js/laporan.js";
import { JENIS_BUKTI } from "../site/js/kasus.js";
import { panjangIsi, BARIS_MAKS } from "../site/js/tabel.js";
import { panelSvg, diagramSvg, LATAR, NAMA_IKON } from "../site/js/presentasi/svg.js";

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
    cek(`${w}: tiap pertanyaan berupa tabel lengkap dengan contoh dan petunjuk`, kol.every((x) => teks(x.label) && teks(x.petunjuk) && x.min > 0 && daftar(x.langkah) && teks(x.klu) && daftar(x.kolom, 2) && daftar(x.ket, 2) && x.ket.length === x.kolom.length
      && x.contohBaris.length >= 1 && x.contohBaris.every((r) => r.length === x.kolom.length && r.every(teks))
      && (x.tetap ? daftar(x.tetap, 2) && new Set(x.tetap).size === x.tetap.length && x.tetap.length <= BARIS_MAKS : x.baris >= 1 && x.baris <= BARIS_MAKS)));
    cek(`${w}: kasus bergambar (komik, angka, diagram bisa digambar)`, d.komik.length === 3 && d.komik.every((p) => LATAR[p.latar] && p.balon.every(([i, t]) => p.tokoh[i] && t.length <= 90) && !panelSvg(p, 1, 420).includes("undefined")) && d.angka.length >= 3 && d.angka.every((a) => NAMA_IKON.includes(a.ikon) && teks(a.nilai) && teks(a.label))
      && [d.gambar.diagram, ...d.bukti.filter((b) => b.gambar).map((b) => b.gambar)].every((g) => !/undefined|NaN/.test(diagramSvg(g, 780, 300)) && (g.butir || []).every((x) => !x.ikon || NAMA_IKON.includes(x.ikon))));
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

const kt = { kolom: ["A", "B"], tetap: ["Satu", "Dua"], min: 3 };
const st = tabelKeTeks([["Satu", ""], ["Dua", "isi"]], true);
cek("label tetap: baris kosong tidak disimpan dan label tidak dihitung", st === "Dua ¦ isi" && panjangIsi(kt, st) === 3);
const bt = teksKeTabel(st, 2, 2, kt.tetap);
cek("label tetap: isian kembali ke baris yang benar", bt[0][1] === "" && bt[1][1] === "isi");
cek("jawaban lama berupa teks bebas tidak hilang", teksKeTabel("teks lama", 2, 2, kt.tetap)[0][1] === "teks lama" && teksKeTabel("teks lama", 3, 2)[0][0] === "teks lama");

console.log(gagal ? `\n${gagal} uji gagal.` : "\nSemua uji kasus lulus.");
process.exit(gagal ? 1 : 0);
