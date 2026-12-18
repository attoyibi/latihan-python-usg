// Uji hitungan tab Ringkasan: node tools/uji_ringkasan.mjs
import assert from "node:assert/strict";
import { susunRekap } from "../site/js/rekap.js";
import { susunRingkasan } from "../site/js/ringkasan-ui.js";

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
console.log("uji ringkasan: lulus");
