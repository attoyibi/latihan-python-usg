import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FORMAT_BERKAS, FORMAT_HASIL, daftarButir, salinanSesi, ujiKode, entriPeserta, susunBerkas, periksaHasil, hitung, susunTampil, ringkasKelas, statusTerbit,
  opsiBagi, nilaiBagi, daftarTanda, pesanOtomatis,
} from '../../site/js/ujian/logic/nilai.js';

const publik = (f) => JSON.parse(readFileSync(new URL(`../../site/data/kuliah/algoritma-python/ujian/uts/${f}.json`, import.meta.url), 'utf8'));
const e = publik('exam');
const exam = { ...e, language: 'python', tasks: publik('tasks').tasks.filter((t) => e.config.activeTasks.includes(t.id)), theory: publik('theory').questions };

const sesi = {
  user_id: 'u1', kelas: 'SI-2025-A', terlambat: false, selesai_pada: '2026-11-20T03:00:00Z', hash: 'a'.repeat(64),
  snapshot: { code: { T2: 'print(1)\n', T3: '' }, theory: { Q1: 'jawaban terkunci satu', Q2: 'jawaban terkunci dua' }, ai: { level: 'none' }, tempelDiblokir: 2 },
  keadaan: { demo: {
    fokus: { n: 3, detik: 40 },
    stage1: { submitted: { code: { T2: 'KODE DIUBAH SESUDAH KUNCI' }, theory: { Q1: 'TEORI DIUBAH SESUDAH KUNCI' } } },
    stage2: { attempts: [{ n: 1, finishedAt: 1, items: [{ id: 'u1:probe:1', type: 'probe', questionId: 'Q1', text: 'Apa beda flowchart dan pseudocode?' }], answers: { 'u1:probe:1': { text: 'gambar dan teks', latencySec: 20 } } }] },
  } },
};
const AI = {
  butir: { Q1: { skor: 80, alasan: 'a1' }, T2: { skor: 100, alasan: 'a2', tes: '8/8' }, Q2: { skor: 60, alasan: 'a3' }, T3: { skor: 40, alasan: 'a4', tes: '3/8' } },
  tahap2: { skor: 70, alasan: 's2 ai', butir: { 'u1:probe:1': { konsistensi: 'konsisten', alasan: 'cocok' } } },
  ringkasan: 'ringkasan ai', catatan_internal: 'RAHASIA-INTERNAL',
};

test('daftarButir mengikuti urutan Tahap 1', () => {
  assert.deepEqual(daftarButir(exam).map((b) => [b.id, b.jenis]), [['Q1', 'teori'], ['T2', 'praktik'], ['Q2', 'teori'], ['T3', 'praktik']]);
});

test('salinan penilaian memakai snapshot terkunci, bukan keadaan yang bisa diubah browser', () => {
  const s = salinanSesi(sesi, exam);
  assert.equal(s.teori.find((q) => q.id === 'Q1').jawaban, 'jawaban terkunci satu');
  assert.equal(s.praktik.find((p) => p.id === 'T2').kode, 'print(1)\n');
  assert.equal(s.s2[0].jawabanS1, 'jawaban terkunci satu');
  assert.ok(!JSON.stringify(s).includes('DIUBAH SESUDAH KUNCI'));
});

test('ujiKode: menghitung lulus, mencatat yang gagal, kode kosong nol', async () => {
  const tugas = { visible: [{ input: ['1'], expected: '1' }], hidden: [{ input: ['2'], expected: '2' }] };
  const run = async (_c, input) => ({ stdout: input[0] === '1' ? '1\n' : 'salah\n', error: null, timeout: false });
  const r = await ujiKode('x', tugas, run);
  assert.equal(r.lulus, 1);
  assert.equal(r.total, 2);
  assert.equal(r.gagal[0].diharapkan, '2');
  assert.deepEqual(await ujiKode('  \n', tugas, run), { lulus: 0, total: 2, gagal: [], kosong: true });
});

test('berkas penilaian: tanpa nama dan NIM, memuat tanda dan jawaban Tahap 2', () => {
  const entri = entriPeserta({ ...sesi, nama: 'Nama Rahasia', nim: '123' }, exam, { T2: { lulus: 1, total: 8 } });
  const b = susunBerkas({ mk: 'algoritma-python', ujian: 'uts', exam, peserta: [entri], dibuat: '2026-11-26T00:00:00Z' });
  assert.equal(b.format, FORMAT_BERKAS);
  assert.ok(!/Nama Rahasia|"nim"|"nama"/.test(JSON.stringify(b)));
  assert.equal(b.peserta[0].tanda.keluar_tab, 3);
  assert.equal(b.peserta[0].tahap2[0].jawaban, 'gambar dan teks');
  assert.equal(b.peserta[0].praktik.T2.tes.lulus, 1);
});

test('hasil unggahan: format, ujian, peserta, dan skor diperiksa', () => {
  const opsi = { mk: 'algoritma-python', ujian: 'uts', exam, sah: new Set(['u1', 'u2', 'u3']) };
  assert.match(periksaHasil({ format: 'lain' }, opsi).galat[0], /format/);
  assert.match(periksaHasil({ format: FORMAT_HASIL, matakuliah: 'pbo-java', ujian: 'uts' }, opsi).galat[0], /pbo-java/);
  const berkas = { format: FORMAT_HASIL, matakuliah: 'algoritma-python', ujian: 'uts', analisis_kelas: 'rata-rata baik', peserta: [
    { id: 'u1', ...AI },
    { id: 'tak-dikenal', ...AI },
    { id: 'u2', butir: { ...AI.butir, T3: { skor: 120 } } },
    { id: 'u3', butir: AI.butir, tahap2: { skor: -1 } },
    { id: 'u1', ...AI },
  ] };
  const r = periksaHasil(berkas, opsi);
  assert.deepEqual(r.baris.map((x) => x.id), ['u1']);
  assert.equal(r.galat.length, 4);
  assert.equal(r.kelas.teks, 'rata-rata baik');
  assert.equal(r.baris[0].ai.catatan_internal, 'RAHASIA-INTERNAL');
});

test('rumus: teori dan praktik seimbang, selisih kecil Tahap 2 tidak memotong', () => {
  const h = hitung(exam, AI);
  assert.equal(h.teori, 70);
  assert.equal(h.praktik, 70);
  assert.equal(h.s1, 70);
  assert.equal(h.nilai, 70);
  assert.match(h.alasanNilai.join(' '), /sejalan/);
});

test('rumus: Tahap 2 jauh lebih rendah memotong paling banyak 40 poin; lebih tinggi tidak menambah', () => {
  const rendah = hitung(exam, { ...AI, tahap2: { skor: 0 } });
  assert.equal(rendah.nilai, 30);
  assert.match(rendah.alasanNilai.join(' '), /dikurangi 40 poin/);
  assert.equal(hitung(exam, { ...AI, tahap2: { skor: 100 } }).nilai, 70);
  const tanpa = hitung(exam, { ...AI, tahap2: { skor: null } });
  assert.equal(tanpa.nilai, 70);
});

test('koreksi dosen mengalahkan AI tanpa menghapus nilai AI', () => {
  const dosen = { butir: { Q1: { skor: 100, alasan: 'menurut saya lengkap' } }, tahap2: { skor: 90 } };
  const h = hitung(exam, AI, dosen);
  const q1 = h.butir.find((b) => b.id === 'Q1');
  assert.equal(q1.skor, 100);
  assert.equal(q1.skorAI, 80);
  assert.equal(q1.alasan, 'menurut saya lengkap');
  assert.ok(q1.diubah);
  assert.equal(h.s1, 75);
  assert.equal(h.tahap2.alasan, 's2 ai');
  const tetap = hitung(exam, AI, { nilai: 88, alasan_nilai: 'tambahan keaktifan' });
  assert.equal(tetap.nilai, 88);
  assert.equal(tetap.rumus, 70);
  assert.deepEqual(tetap.alasanNilai, ['tambahan keaktifan']);
});

test('penilaian manual tanpa AI: belum lengkap tidak menghasilkan nilai', () => {
  assert.equal(hitung(exam, {}, {}).nilai, null);
  assert.equal(hitung(exam, {}, { butir: { Q1: { skor: 50 } } }).nilai, null);
  const semua = { butir: Object.fromEntries(['Q1', 'T2', 'Q2', 'T3'].map((i) => [i, { skor: 50 }])) };
  assert.equal(hitung(exam, {}, semua).nilai, 50);
  assert.equal(susunTampil({ exam, sesi, ai: {}, dosen: {} }), null);
});

test('salinan peserta tidak memuat catatan internal, tanda keaslian, atau kunci', () => {
  const kunci = { ...exam, theory: exam.theory.map((q) => ({ ...q, keyPoints: [{ id: 'K', all: [['KUNCI-TEORI']] }] })), tasks: exam.tasks.map((t) => ({ ...t, hidden: [{ input: ['x'], expected: 'TES-TERSEMBUNYI' }] })) };
  const t = susunTampil({ exam: kunci, sesi, ai: AI, dosen: { catatan: 'semangat', pakai: 'akhir' } });
  const teks = JSON.stringify(t);
  assert.ok(!/RAHASIA-INTERNAL|KUNCI-TEORI|TES-TERSEMBUNYI|keluar|tempel|deklarasi|DIUBAH SESUDAH/.test(teks), teks.slice(0, 200));
  assert.equal(t.nilai, 70);
  assert.equal(t.catatan_dosen, 'semangat');
  assert.equal(t.ringkasan, '');
  assert.ok(t.pesan.length > 80);
  assert.equal(t.butir.length, 4);
  assert.equal(t.butir[0].jawaban, 'jawaban terkunci satu');
  assert.equal(t.tahap2.butir[0].konsistensi, 'konsisten');
});

test('dosen bisa mengganti atau mengosongkan ringkasan dan komentar Tahap 2 dari AI', () => {
  const t = susunTampil({ exam, sesi, ai: AI, dosen: { pakai: 'akhir', ringkasan: '', tahap2: { alasan: 'diganti', butir: { 'u1:probe:1': { konsistensi: 'sebagian', alasan: 'perlu contoh' } } } } });
  assert.equal(t.ringkasan, '');
  assert.equal(t.tahap2.alasan, 'diganti');
  assert.equal(t.tahap2.butir[0].alasan, 'perlu contoh');
  assert.equal(t.tahap2.butir[0].konsistensi, 'sebagian');
});

test('ringkasan kelas: rata-rata, sebaran, dan rata-rata per soal', () => {
  const baris = [
    { hitung: hitung(exam, AI), status: 'disetujui', terlihat: true },
    { hitung: hitung(exam, { ...AI, tahap2: { skor: 0 } }), status: 'draf', terlihat: false },
    { hitung: hitung(exam, {}), status: 'belum', terlihat: false },
  ];
  const r = ringkasKelas(baris, exam);
  assert.deepEqual([r.peserta, r.dinilai, r.disetujui, r.terlihat, r.rata, r.median, r.min, r.maks], [3, 2, 1, 1, 50, 50, 30, 70]);
  assert.deepEqual(r.sebaran.map((x) => x.n), [1, 0, 0, 1, 0]);
  assert.equal(r.perSoal.find((x) => x.id === 'T3').rata, 40);
});

test('status terbit sama dengan aturan database', () => {
  const kelas = { jenis: 'kelas', sasaran: 'SI-2025-A', terbit: true };
  assert.deepEqual(statusTerbit([], 'u1', 'SI-2025-A'), { boleh: false, sumber: 'bawaan' });
  assert.deepEqual(statusTerbit([kelas], 'u1', 'SI-2025-A'), { boleh: true, sumber: 'kelas' });
  assert.equal(statusTerbit([kelas], 'u1', 'SI-2025-B').boleh, false);
  assert.deepEqual(statusTerbit([kelas, { jenis: 'peserta', sasaran: 'u1', terbit: false }], 'u1', 'SI-2025-A'), { boleh: false, sumber: 'ditahan' });
  assert.deepEqual(statusTerbit([{ jenis: 'peserta', sasaran: 'u1', terbit: true }], 'u1', null), { boleh: true, sumber: 'peserta' });
});

test('bawaan: yang dibagikan Tahap 1 murni, tanpa Tahap 2 dan tanpa tanda; nilai akhir tidak berubah', () => {
  const ai = { ...AI, tahap2: { ...AI.tahap2, skor: 0 } };
  const h = hitung(exam, ai);
  assert.equal(h.nilai, 30);
  assert.equal(nilaiBagi(h, {}), 70);
  assert.deepEqual(opsiBagi({}), { pakai: 's1', perSoal: true, tahap2: false, tanda: false });
  const t = susunTampil({ exam, sesi, ai, dosen: {} });
  assert.equal(t.nilai, 70);
  assert.equal(t.s2, null);
  assert.deepEqual(t.tahap2, { alasan: '', butir: [] });
  assert.deepEqual(t.tanda, []);
  assert.ok(!/dikurangi/.test(t.alasan.join(' ') + t.pesan));
  assert.equal(hitung(exam, ai).nilai, 30);
});

test('pilihan nilai akhir, tanda, dan bagian yang disertakan mengikuti dosen', () => {
  const ai = { ...AI, tahap2: { ...AI.tahap2, skor: 0 } };
  const akhir = susunTampil({ exam, sesi, ai, dosen: { pakai: 'akhir' } });
  assert.equal(akhir.nilai, 30);
  assert.equal(akhir.s2, 0);
  assert.match(akhir.alasan.join(' '), /dikurangi 40 poin/);
  const lengkap = susunTampil({ exam, sesi, ai, dosen: { bagikan: { tanda: true, perSoal: false, tahap2: true } } });
  assert.equal(lengkap.nilai, 70);
  assert.deepEqual(lengkap.butir, []);
  assert.equal(lengkap.s2, 0);
  const s = salinanSesi(sesi, exam);
  assert.deepEqual(lengkap.tanda, daftarTanda(sesi, s, hitung(exam, ai)).map((x) => x.peserta));
  assert.ok(lengkap.tanda.length >= 1);
});

test('catatan otomatis menyemangati, menyebut kekuatan dan langkah belajar; catatan dosen mengalahkannya', () => {
  for (const skor of [0, 40, 60, 75, 95]) {
    const semua = { butir: Object.fromEntries(['Q1', 'T2', 'Q2', 'T3'].map((i) => [i, { skor }])), tahap2: { skor: 20 } };
    const teks = pesanOtomatis(hitung(exam, {}, semua), 's1');
    assert.match(teks, new RegExp(`Nilaimu ${skor},`));
    assert.ok(teks.split('\n\n').length >= 3, teks);
    assert.ok(!/curang|gagal total|buruk|jelek|bodoh|menyontek/i.test(teks) && !/\bAI\b/.test(teks), teks);
    assert.ok(!/tanda pemahaman yang baik/.test(teks), 'Tahap 2 rendah tidak dipuji');
    assert.ok(!/Bagian terbaikmu/.test(teks), 'nilai sama rata tidak punya bagian terbaik');
  }
  const t = susunTampil({ exam, sesi, ai: AI, dosen: { pesan: 'Catatan saya sendiri.' } });
  assert.equal(t.pesan, 'Catatan saya sendiri.');
  assert.equal(pesanOtomatis(hitung(exam, {}, {}), 's1'), '');
});

