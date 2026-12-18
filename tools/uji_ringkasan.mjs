// Uji hitungan tab Ringkasan: node tools/uji_ringkasan.mjs
import assert from "node:assert/strict";
import { susunRekap } from "../site/js/rekap.js";
import { susunRingkasan, susunSemua } from "../site/js/ringkasan-ui.js";

const materi = [{ bab: 1, judul: "A" }, { bab: 2, judul: "B" }, { bab: 3, judul: "C", jenis: "unggah" }];
const peserta = [{ id: "u1", nama: "Ani", prodi: "TI", rombel: "A" }, { id: "u2", nama: "Budi", prodi: "TI", rombel: "A" }];
const progres = [
  { user_id: "u1", bab: 1, status: "selesai", jalur: "langsung", diperbarui_pada: "2026-01-10T00:00:00Z" },
  { user_id: "u1", bab: 2, status: "sedang", jumlah_kirim: 7, diperbarui_pada: "2026-01-10T00:00:00Z" },
];
const r = susunRingkasan(susunRekap({ peserta, progres, materi }), Date.parse("2026-01-12T00:00:00Z"));
assert.deepEqual(r.sel, { langsung: 1, bantuan: 0, sedang: 1, belum: 2 });
assert.equal(r.total, 4);
assert.equal(r.mulai, 1);
assert.equal(r.aktif7, 1);
assert.deepEqual(r.kelas.map((k) => [k.nama, k.peserta, k.persen]), [["TI A", 2, 25]]);
assert.deepEqual(r.teratas.map((t) => [t.peserta.nama, t.selesai, t.mandiri]), [["Ani", 1, 1]]);
assert.deepEqual(r.sulit.map((b) => b.bab), [2, 1]);
assert.deepEqual(r.tersangkut.map((t) => [t.peserta.nama, t.kirim]), [["Ani", 7]]);
const kosong = susunRingkasan(susunRekap({ peserta: [], progres: [], materi }));
assert.equal(kosong.total, 0);
assert.equal(kosong.kelas.length, 0);
// Gabungan: tiap mata kuliah hanya menghitung pesertanya sendiri.
const kuliah = [{ id: "x", nama: "X", materi }, { id: "y", nama: "Y", materi }];
const semua = susunSemua(
  { peserta, kuliah, progres: [...progres.map((p) => ({ ...p, matakuliah_id: "x" })), { user_id: "u2", matakuliah_id: "y", bab: 1, status: "selesai", jalur: "langsung" }] },
  Date.parse("2026-01-12T00:00:00Z")
);
assert.deepEqual(semua.matakuliah, [{ nama: "X", peserta: 1, persen: 50 }, { nama: "Y", peserta: 1, persen: 50 }]);
assert.deepEqual(semua.sel, { langsung: 2, bantuan: 0, sedang: 1, belum: 1 });
assert.equal(semua.mulai, 2);
assert.equal(semua.aktif7, 1);
assert.deepEqual(semua.teratas.map((t) => [t.peserta.nama, t.selesai]), [["Ani", 1], ["Budi", 1]]);
assert.equal(semua.tersangkut[0].kuliah, "X");
console.log("uji ringkasan: lulus");
