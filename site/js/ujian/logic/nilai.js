// Penilaian ujian: berkas yang dinilai (oleh AI atau dosen), penggabungan nilai AI dengan koreksi dosen, rumus nilai akhir,
// dan salinan yang boleh dilihat peserta. Fungsi murni (tanpa DOM, tanpa server) supaya bisa diuji.
//
// Tiga lapis data per peserta (tabel ujian_nilai):
//   ai     = hasil penilaian yang diunggah (tidak pernah ditimpa oleh koreksi dosen)
//   dosen  = hanya yang diubah dosen; bila ada, mengalahkan ai
//   tampil = salinan untuk peserta, disusun susunTampil(); TIDAK memuat catatan internal, tanda keaslian, atau kunci
import { computeGrade } from './grade.js';
import { salinan } from './open.js';
import { passCount, runTests } from './tests.js';

export const FORMAT_BERKAS = 'latihan-penilaian-v1';
export const FORMAT_HASIL = 'latihan-hasil-v1';
export const KONSISTENSI_LABEL = { konsisten: 'Sejalan', sebagian: 'Sebagian sejalan', tidak_konsisten: 'Tidak sejalan', tidak_jelas: 'Tidak bisa dinilai' };

const angka = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const skorSah = (x) => angka(x) !== null && x >= 0 && x <= 100;
const rata = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const bulat = (x) => (x === null ? null : Math.round(x));
const potong = (s, n) => { const t = String(s ?? ''); return t.length > n ? `${t.slice(0, n)}… (dipotong)` : t; };
// Nilai koreksi dosen dipakai bila diisi (teks kosong sah: artinya dosen sengaja mengosongkan).
const pilih = (d, a) => (d === undefined || d === null ? a : d);

// Soal yang dinilai, sesuai urutan Tahap 1.
export function daftarButir(exam) {
  return exam.config.tahap1Order.map((id) => {
    const q = exam.theory.find((x) => x.id === id);
    if (q) return { id, jenis: 'teori', judul: q.title, soal: q.prompt.join(' ') };
    const t = exam.tasks.find((x) => x.id === id);
    return t ? { id, jenis: 'praktik', judul: t.title, soal: t.statement.join(' ') } : null;
  }).filter(Boolean);
}

// Salinan jawaban satu sesi. Tahap 1 selalu diambil dari SNAPSHOT yang dikunci server, bukan dari keadaan yang masih bisa
// diubah browser peserta; Tahap 2 dari keadaan (terkunci setelah peserta menekan selesai).
export function salinanSesi(sesi, exam) {
  const demo = sesi.keadaan?.demo || {};
  const snap = sesi.snapshot || {};
  const keadaan = { demo: { ...demo, stage1: { submitted: { ...snap, hash: sesi.hash || '' } } } };
  return salinan({ keadaan, exam, peserta: { id: sesi.user_id }, ujian: exam.title });
}

// ---------- berkas untuk dinilai ----------
// Menjalankan ulang tes (contoh + tersembunyi) pada kode yang terkunci. run(code, input) -> {stdout, error, timeout}.
export async function ujiKode(kode, tugas, run) {
  const tes = [...tugas.visible, ...(tugas.hidden || [])];
  if (!String(kode || '').trim()) return { lulus: 0, total: tes.length, gagal: [], kosong: true };
  const hasil = await runTests(kode, tes, run);
  const gagal = hasil.filter((r) => r.status !== 'pass').slice(0, 4).map((r) => ({
    status: r.status, masukan: r.test.input, diharapkan: potong(r.test.expected, 400), keluaran: potong(r.actual, 400), galat: potong(r.error, 300),
  }));
  return { lulus: passCount(hasil), total: hasil.length, gagal, kosong: false };
}

// Satu peserta di berkas penilaian. Sengaja TANPA nama dan NIM: yang menilai cukup mengenal id.
export function entriPeserta(sesi, exam, tes) {
  const s = salinanSesi(sesi, exam);
  return {
    id: sesi.user_id,
    kelas: sesi.kelas || '',
    terlambat: !!sesi.terlambat,
    selesai: !!sesi.selesai_pada,
    tanda: { keluar_tab: s.keluar, keluar_detik: s.keluarDetik, tempel_diblokir: s.tempelS1, deklarasi_ai: s.ai || null, contoh_diisi: s.contohDiisi },
    teori: Object.fromEntries(exam.theory.map((q) => [q.id, sesi.snapshot?.theory?.[q.id] || ''])),
    praktik: Object.fromEntries(exam.tasks.map((t) => [t.id, { kode: sesi.snapshot?.code?.[t.id] || '', tes: tes[t.id] || null }])),
    tahap2: s.s2.map((x) => ({ id: x.id, jenis: x.jenis, soal_asal: x.taskId || x.questionId, pertanyaan: x.pertanyaan, konteks: x.konteks, jawaban: x.jawaban, detik: x.detik, tempel: x.tempel })),
  };
}

export function susunBerkas({ mk, ujian, exam, peserta, dibuat }) {
  return {
    format: FORMAT_BERKAS, matakuliah: mk, ujian, judul: exam.title, dibuat,
    aturan: { bobot: exam.config.s1, nilai: exam.config.grade },
    soal: {
      teori: exam.theory.map((q) => ({ id: q.id, judul: q.title, soal: q.prompt, poin_kunci: q.keyPoints || [], butuh: q.need ?? null })),
      praktik: exam.tasks.map((t) => ({ id: t.id, judul: t.title, soal: t.statement })),
    },
    peserta,
  };
}

// ---------- membaca hasil penilaian yang diunggah ----------
// sah: Set id peserta yang punya Tahap 1 terkunci. Entri yang bermasalah dilewati seluruhnya dan dilaporkan.
export function periksaHasil(obj, { mk, ujian, exam, sah }) {
  const galat = [];
  const baris = [];
  if (!obj || obj.format !== FORMAT_HASIL) return { baris, galat: [`Berkas bukan hasil penilaian (format harus "${FORMAT_HASIL}").`], kelas: null };
  if (obj.matakuliah !== mk || obj.ujian !== ujian) return { baris, galat: [`Berkas ini untuk ${obj.matakuliah} / ${obj.ujian}, bukan untuk ujian yang sedang dibuka.`], kelas: null };
  const butir = daftarButir(exam);
  const lihat = new Set();
  for (const [i, p] of (Array.isArray(obj.peserta) ? obj.peserta : []).entries()) {
    const nama = `Entri ${i + 1}`;
    if (!p || !sah.has(p.id)) { galat.push(`${nama}: peserta tidak dikenal atau belum mengumpulkan Tahap 1.`); continue; }
    if (lihat.has(p.id)) { galat.push(`${nama}: peserta tercantum dua kali.`); continue; }
    const kurang = butir.filter((b) => !skorSah(p.butir?.[b.id]?.skor)).map((b) => b.id);
    if (kurang.length) { galat.push(`${nama}: skor 0-100 tidak ada untuk ${kurang.join(', ')}.`); continue; }
    const s2 = p.tahap2?.skor;
    if (s2 !== null && s2 !== undefined && !skorSah(s2)) { galat.push(`${nama}: skor Tahap 2 harus 0-100 atau kosong.`); continue; }
    lihat.add(p.id);
    baris.push({
      id: p.id,
      ai: {
        butir: Object.fromEntries(butir.map((b) => [b.id, { skor: p.butir[b.id].skor, alasan: String(p.butir[b.id].alasan || ''), tes: String(p.butir[b.id].tes || '') }])),
        tahap2: { skor: s2 ?? null, alasan: String(p.tahap2?.alasan || ''), butir: Object.fromEntries(Object.entries(p.tahap2?.butir || {}).map(([k, v]) => [k, { konsistensi: KONSISTENSI_LABEL[v?.konsistensi] ? v.konsistensi : 'tidak_jelas', alasan: String(v?.alasan || '') }])) },
        ringkasan: String(p.ringkasan || ''),
        catatan_internal: String(p.catatan_internal || ''),
      },
    });
  }
  const kelas = obj.analisis_kelas ? { teks: String(obj.analisis_kelas), diimpor: null } : null;
  return { baris, galat, kelas };
}

// ---------- penggabungan dan rumus ----------
export function hitung(exam, ai = {}, dosen = {}) {
  const butir = daftarButir(exam).map((b) => {
    const a = ai?.butir?.[b.id] || {};
    const d = dosen?.butir?.[b.id] || {};
    const skor = angka(pilih(d.skor, a.skor));
    return { ...b, skorAI: angka(a.skor), alasanAI: a.alasan || '', skor, alasan: pilih(d.alasan, a.alasan || ''), tes: a.tes || '', diubah: (angka(d.skor) !== null && d.skor !== a.skor) || (d.alasan !== undefined && d.alasan !== null) };
  });
  const a2 = ai?.tahap2 || {};
  const d2 = dosen?.tahap2 || {};
  const tahap2 = { skorAI: angka(a2.skor), alasanAI: a2.alasan || '', skor: angka(pilih(d2.skor, a2.skor)), alasan: pilih(d2.alasan, a2.alasan || '') };

  const lengkap = butir.length > 0 && butir.every((b) => b.skor !== null);
  const teori = rata(butir.filter((b) => b.jenis === 'teori' && b.skor !== null).map((b) => b.skor));
  const praktik = rata(butir.filter((b) => b.jenis === 'praktik' && b.skor !== null).map((b) => b.skor));
  let s1 = null;
  if (lengkap) {
    const w = exam.config.s1;
    const bagian = [[teori, w.theory], [praktik, w.practice]].filter(([v]) => v !== null);
    s1 = bagian.reduce((s, [v, b]) => s + v * b, 0) / bagian.reduce((s, [, b]) => s + b, 0);
  }

  let rumus = null;
  const alasanRumus = [];
  if (s1 !== null) {
    alasanRumus.push(`Nilai Tahap 1: ${bulat(s1)} dari 100${teori !== null && praktik !== null ? ` (rata-rata teori ${bulat(teori)}, rata-rata praktik ${bulat(praktik)})` : ''}.`);
    if (tahap2.skor === null) {
      rumus = bulat(s1);
      alasanRumus.push('Tahap 2 tidak dipakai untuk mengubah nilai.');
    } else {
      const s2 = tahap2.skor / 100;
      const g = computeGrade({ s1: s1 / 100, s2, lower: s2, upper: s2 }, exam.config);
      rumus = g.value;
      alasanRumus.push(`Pemahaman di Tahap 2: ${bulat(tahap2.skor)} dari 100.`);
      const pt = (x) => Math.round(x * 100);
      if (g.cut > 0) alasanRumus.push(`Pemahaman di Tahap 2 lebih rendah daripada hasil Tahap 1, sehingga nilai dikurangi ${g.cut} poin (selisih sampai ${pt(exam.config.grade.tolerance || 0)} poin diabaikan; pengurangan paling banyak ${pt(exam.config.grade.maxCut)} poin).`);
      else if (tahap2.skor > s1) alasanRumus.push('Tahap 2 lebih tinggi daripada Tahap 1; nilai tidak ditambah dan tidak dikurangi.');
      else alasanRumus.push('Pemahaman di Tahap 2 sejalan dengan hasil Tahap 1, jadi tidak ada pengurangan.');
    }
  }
  const tetap = skorSah(dosen?.nilai) ? Math.round(dosen.nilai) : null;
  const nilai = tetap !== null ? tetap : rumus;
  const alasanNilai = tetap !== null ? [dosen.alasan_nilai || 'Nilai akhir ditetapkan dosen.'] : [...alasanRumus, ...(dosen?.alasan_nilai ? [dosen.alasan_nilai] : [])];
  return { butir, tahap2, lengkap, teori: bulat(teori), praktik: bulat(praktik), s1: bulat(s1), rumus, nilai, ditetapkan: tetap !== null, alasanNilai };
}

// Salinan untuk peserta. Hanya disusun bila nilai lengkap; null bila belum.
export function susunTampil({ exam, sesi, ai, dosen, disusun }) {
  const h = hitung(exam, ai, dosen);
  if (h.nilai === null) return null;
  const s = salinanSesi(sesi, exam);
  const jawaban = (b) => (b.jenis === 'teori' ? sesi.snapshot?.theory?.[b.id] : sesi.snapshot?.code?.[b.id]) || '';
  return {
    versi: 1,
    judul: exam.title,
    disusun: disusun || null,
    nilai: h.nilai,
    ditetapkan: h.ditetapkan,
    s1: h.s1,
    s2: h.tahap2.skor === null ? null : Math.round(h.tahap2.skor),
    alasan: h.alasanNilai,
    ringkasan: String(pilih(dosen?.ringkasan, ai?.ringkasan || '')),
    catatan_dosen: String(dosen?.catatan || ''),
    butir: h.butir.map((b) => ({ id: b.id, jenis: b.jenis, judul: b.judul, soal: potong(b.soal, 4000), jawaban: potong(jawaban(b), 8000), skor: Math.round(b.skor), alasan: String(b.alasan || ''), tes: b.tes })),
    tahap2: {
      alasan: String(h.tahap2.alasan || ''),
      butir: s.s2.map((x) => {
        const a = ai?.tahap2?.butir?.[x.id] || {};
        const d = dosen?.tahap2?.butir?.[x.id] || {};
        return { pertanyaan: x.pertanyaan, konteks: x.konteks, jawaban: potong(x.jawaban, 2000), konsistensi: pilih(d.konsistensi, a.konsistensi || ''), alasan: String(pilih(d.alasan, a.alasan || '')) };
      }),
    },
  };
}

// ---------- ringkasan untuk dosen ----------
// baris: [{ hitung, status ('belum'|'draf'|'disetujui'), terlihat }]
export function ringkasKelas(baris, exam) {
  const dinilai = baris.filter((b) => b.hitung && b.hitung.nilai !== null);
  const nilai = dinilai.map((b) => b.hitung.nilai).sort((a, b) => a - b);
  const tengah = (xs) => (xs.length ? (xs[Math.floor((xs.length - 1) / 2)] + xs[Math.ceil((xs.length - 1) / 2)]) / 2 : null);
  const rentang = [['0–49', 0, 49], ['50–59', 50, 59], ['60–69', 60, 69], ['70–79', 70, 79], ['80–100', 80, 100]];
  return {
    peserta: baris.length,
    dinilai: dinilai.length,
    disetujui: baris.filter((b) => b.status === 'disetujui').length,
    terlihat: baris.filter((b) => b.terlihat).length,
    rata: bulat(rata(nilai)),
    median: bulat(tengah(nilai)),
    min: nilai.length ? nilai[0] : null,
    maks: nilai.length ? nilai[nilai.length - 1] : null,
    sebaran: rentang.map(([label, a, b]) => ({ label, n: nilai.filter((v) => v >= a && v <= b).length })),
    perSoal: daftarButir(exam).map((q) => ({ id: q.id, judul: q.judul, rata: bulat(rata(dinilai.map((b) => b.hitung.butir.find((x) => x.id === q.id)?.skor).filter((v) => v !== null && v !== undefined))) })),
  };
}

// Apakah peserta ini akan melihat hasilnya? Harus sama dengan fungsi ujian_boleh_lihat di database.
export function statusTerbit(terbit, userId, kelasSesi) {
  const orang = terbit.find((t) => t.jenis === 'peserta' && t.sasaran === userId);
  if (orang) return { boleh: !!orang.terbit, sumber: orang.terbit ? 'peserta' : 'ditahan' };
  const kelas = terbit.find((t) => t.jenis === 'kelas' && t.sasaran === kelasSesi);
  return { boleh: !!kelas?.terbit, sumber: kelas?.terbit ? 'kelas' : 'bawaan' };
}
