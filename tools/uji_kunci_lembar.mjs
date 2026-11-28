// Memeriksa berkas kunci lembar kerja di kunci/ (hanya ada di komputer dosen; di CI dilewati).
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { periksa, baca } from "../site/js/tugas-praktik.js";
import { uraiKunci } from "../site/js/kunci-lembar.js";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");
const json = (...p) => JSON.parse(readFileSync(join(akar, ...p), "utf8"));
let gagal = 0;
const cek = (nama, ok) => {
  if (!ok) gagal += 1;
  console.log((ok ? "OK    " : "GAGAL ") + nama);
};
cek("isi rusak ditolak dengan pesan", !!uraiKunci("bukan json").galat && !!uraiKunci("{}").galat && !!uraiKunci('{"jawaban":{}}').jawaban);
const folder = join(akar, "kunci", "konsep-sistem-informasi");
if (!existsSync(folder)) console.log("..    folder kunci/ tidak ada: pemeriksaan isi kunci dilewati");
else {
  const materi = json("site", "data", "kuliah", "konsep-sistem-informasi", "materi.json");
  for (const f of readdirSync(folder).filter((x) => /^lembar-\d{2}\.json$/.test(x))) {
    const k = json("kunci", "konsep-sistem-informasi", f);
    const m = materi.find((x) => x.bab === k.bab);
    cek(`${f}: setiap pertanyaan punya kunci dan catatan, tanpa kunci lebih`, m.lembar.map((q) => q.id).sort().join() === Object.keys(k.jawaban).sort().join() && Object.values(k.jawaban).every((x) => x.catatan));
    for (const q of m.lembar) {
      const x = k.jawaban[q.id];
      if (!x) continue;
      if (q.jenis) {
        const d = baca(q, JSON.stringify(x.isi));
        const p = periksa(q, d);
        cek(`${f} ${q.id}: susunan kunci utuh dan lolos semua pemeriksaan (${p.filter((y) => !y.ok).map((y) => y.teks).join("; ")})`, p.every((y) => y.ok));
      } else cek(`${f} ${q.id}: baris selebar tabel${q.tetap ? " dan label baris cocok" : ""}`, x.isi.length > 0 && x.isi.every((r) => r.length === q.kolom.length && r.every((s) => typeof s === "string" && s)) && (!q.tetap || x.isi.map((r) => r[0]).join() === q.tetap.join()));
    }
  }
}
console.log(gagal ? `\n${gagal} uji gagal.` : "\nSemua uji kunci lembar lulus.");
process.exit(gagal ? 1 : 0);
