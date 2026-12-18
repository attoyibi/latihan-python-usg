// Aturan remidi dan susulan (murni, tanpa DOM). Diuji tools/uji_ujian/remidi.test.mjs.
const ada = (x) => x !== null && x !== undefined && x !== '';

// Nilai akhir satu peserta. utsNilai dan ulangNilai = nilai yang dibagikan (null bila belum ada).
//   ditetapkan dosen -> selalu dipakai
//   susulan          -> nilai susulan apa adanya
//   remidi           -> nilai remidi (dibatasi batas lulus bila "batasi"), tidak pernah lebih rendah dari nilai UTS
export function nilaiAkhir({ jenis, utsNilai, ulangNilai, batas, batasi = true, tetap }) {
  if (ada(tetap)) return Number(tetap);
  const uts = ada(utsNilai) ? Number(utsNilai) : null;
  if (!ada(ulangNilai)) return uts;
  let n = Number(ulangNilai);
  if (jenis === 'susulan') return n;
  if (batasi && ada(batas)) n = Math.min(n, Number(batas));
  return uts === null ? n : Math.max(uts, n);
}

// Saran untuk satu peserta: 'remidi' (di bawah batas), 'susulan' (belum ikut), 'belum-dinilai', atau '' (lulus).
export function saranUlang({ ikut, utsNilai, batas }) {
  if (!ikut) return 'susulan';
  if (!ada(utsNilai)) return 'belum-dinilai';
  return ada(batas) && Number(utsNilai) < Number(batas) ? 'remidi' : '';
}
