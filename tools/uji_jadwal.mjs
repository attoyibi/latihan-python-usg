// Memeriksa jadwal mingguan: penentuan minggu berjalan, pembagian bab, dan berkas jadwal.json.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { susunMinggu, mingguBerjalan, mingguDisiapkan, kelompokBab, rentang } from "../site/js/jadwal.js";

const situs = join(dirname(fileURLToPath(import.meta.url)), "..", "site");
const baca = (...p) => JSON.parse(readFileSync(join(situs, ...p), "utf8"));
let gagal = 0;
const cek = (nama, ok) => {
  if (!ok) gagal += 1;
  console.log((ok ? "OK    " : "GAGAL ") + nama);
};

const mk = baca("data", "matakuliah.json").filter((x) => x.mingguan);
cek("ada mata kuliah berjadwal", mk.length > 0);
for (const k of mk) {
  const jadwal = baca("data", "kuliah", k.id, "jadwal.json");
  const materi = baca("data", "kuliah", k.id, "materi.json");
  const d = susunMinggu(jadwal, materi);
  cek(`${k.id}: minggu bernomor urut dan bertopik`, d.every((w, i) => w.minggu === i + 1 && w.topik));
  cek(`${k.id}: tanggal mulai hari Senin dan minggu tidak tumpang tindih`, new Date(jadwal.mulai + "T00:00:00Z").getUTCDay() === 1 && d.every((w, i) => w.akhir >= w.awal && (!i || w.awal === d[i - 1].akhir + 1)));
  const semua = kelompokBab(d, materi).flatMap((x) => x.bab.map((m) => m.bab)).sort((a, b) => a - b);
  cek(`${k.id}: tiap bab muncul tepat sekali di daftar samping`, JSON.stringify(semua) === JSON.stringify(materi.map((m) => m.bab).sort((a, b) => a - b)));
}

const jadwal = baca("data", "kuliah", "konsep-sistem-informasi", "jadwal.json");
const materi = baca("data", "kuliah", "konsep-sistem-informasi", "materi.json");
const d = susunMinggu(jadwal, materi);
const pada = (y, m, h, jam = 10) => {
  const x = mingguBerjalan(d, new Date(y, m - 1, h, jam));
  return x.status + " " + d[x.indeks].minggu;
};
cek("25 Sep 2026 = minggu 1", pada(2026, 9, 25) === "berjalan 1");
cek("13 Nov 2026 = minggu 8 (UTS)", pada(2026, 11, 13) === "berjalan 8");
cek("28 Nov 2026 = minggu 10", pada(2026, 11, 28) === "berjalan 10");
cek("Minggu malam masih minggu lama, Senin dini hari minggu baru", pada(2026, 11, 29, 23) === "berjalan 10" && pada(2026, 11, 30, 0) === "berjalan 11");
cek("sebelum mulai dan sesudah selesai", pada(2026, 9, 1) === "sebelum 1" && pada(2027, 3, 1) === "selesai 16");
cek("minggu 11 sampai 15 membuka bab 15, 16, 10, 9, 14", [11, 12, 13, 14, 15].map((n) => d[n - 1].utama.map((m) => m.bab).join()).join(" ") === "15 16 10 9 14");
cek("minggu 4 memakai bacaan pendukung", d[3].hanyaPendukung && d[3].utama.map((m) => m.bab).join() === "3");
cek("yang disiapkan di minggu 10 adalah minggu 11; sebelum ujian tidak ada", mingguDisiapkan(d, 9).minggu === 11 && mingguDisiapkan(d, 14) === null && mingguDisiapkan(d, 6) === null);
cek("rentang tanggal terbaca", rentang(d[10]) === "30 Nov – 6 Des 2026");
const geser = susunMinggu({ mulai: "2026-09-21", minggu: [{ minggu: 1 }, { minggu: 2, mulai: "2026-10-05" }, { minggu: 3 }] }, []);
cek("minggu yang digeser memundurkan minggu sesudahnya", geser[0].akhir === geser[1].awal - 1 && geser[2].awal === geser[1].awal + 7);

console.log(gagal ? `\n${gagal} uji gagal.` : "\nSemua uji jadwal lulus.");
process.exit(gagal ? 1 : 0);
