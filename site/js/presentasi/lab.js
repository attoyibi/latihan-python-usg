// Simulasi yang bisa diklik di dalam slide (jenis "lab"). Pola: satu tugas, pilihan versi atau pengaturan, angka yang
// berubah saat diklik, dan pelajaran sesudah dicoba. Berkas ini sengaja TANPA import: isinya juga disisipkan ke unduhan
// offline. Tiap simulasi: awal() -> keadaan, aksi(keadaan, a, v) -> mengubah keadaan, tampil(keadaan) -> HTML.
// Semua contoh dan angka rekaan, tanpa acak, supaya hasilnya sama di setiap kelas.

const t = (a, v, label, o = {}) => `<button type="button" class="lab-t${o.kelas ? ` ${o.kelas}` : ''}" data-a="${a}" data-v="${v}"${o.aktif === undefined ? '' : ` aria-pressed="${o.aktif}"`}${o.mati ? ' disabled' : ''}>${label}</button>`;
const angka = (daftar) => `<div class="lab-angka" aria-live="polite">${daftar.map(([label, nilai, jenis]) => `<span class="${jenis || ''}"><b>${nilai}</b>${label}</span>`).join('')}</div>`;
const panel = (judul, isi) => `<section class="lab-panel">${judul ? `<h4>${judul}</h4>` : ''}${isi}</section>`;
const pelajaran = (teks) => `<p class="lab-pelajaran"><b>Pelajaran:</b> ${teks}</p>`;
const catatan = (teks) => `<p class="lab-kecil">${teks}</p>`;
const tabel = (kepala, baris) => (baris.length ? `<table class="lab-tabel"><thead><tr>${kepala.map((k) => `<th>${k}</th>`).join('')}</tr></thead><tbody>${baris.map((b) => `<tr>${b.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '');
const dua = (utama, sisi) => `<div class="lab-utama">${utama}</div><div class="lab-sisi">${sisi}</div>`;

// ---------- 1. Observasi pesanan (Bab 15) ----------
const PANGGILAN = [
  ['08.05', 'Toko Maju', '20 sak semen', false], ['08.12', 'Bu Rini', '3 kaleng cat', true], ['08.20', 'Pak Darto', '50 batang besi', false],
  ['08.31', 'CV Karya', '200 genteng', true], ['08.40', 'Toko Subur', '10 sak semen', true], ['08.52', 'Bu Lilis', '2 batang pipa', false],
  ['09.03', 'Pak Hadi', '1 pikap pasir', true], ['09.15', 'UD Jaya', '30 sak semen', false],
];
const VERSI_CATAT = { kertas: 'Kertas lepas', formulir: 'Formulir bernomor' };
const STATUS_CATAT = { tercatat: ['✓', 'tercatat', 'baik'], terlambat: ['◷', 'terlambat', 'awas'], hilang: ['✕', 'hilang', 'buruk'] };
const pesanan = {
  awal: () => ({ versi: 'kertas', hasil: [], tunggu: 0, jalan: {} }),
  aksi(s, a, v) {
    if (a === 'versi' || a === 'ulang') { if (a === 'versi') s.versi = v; s.hasil = []; s.tunggu = 0; return; }
    const p = PANGGILAN[s.hasil.length];
    if (!p) return;
    const sibuk = p[3];
    let status = 'tercatat';
    if (a === 'catat' && sibuk && s.versi === 'kertas') s.tunggu += 1;
    if (a === 'nanti') status = sibuk && s.versi === 'kertas' ? 'hilang' : 'terlambat';
    s.hasil.push(status);
    if (s.hasil.length === PANGGILAN.length) s.jalan[s.versi] = { hilang: s.hasil.filter((x) => x === 'hilang').length, telat: s.hasil.filter((x) => x === 'terlambat').length, tunggu: s.tunggu };
  },
  tampil(s) {
    const i = s.hasil.length;
    const p = PANGGILAN[i];
    const hitung = (x) => s.hasil.filter((y) => y === x).length;
    const utama = `${p ? `<div class="lab-telepon"><p class="lab-jam">☎ Telepon ${i + 1} dari ${PANGGILAN.length} · pukul ${p[0]}</p><p class="lab-besar">${p[1]} memesan <b>${p[2]}</b></p>
        <p class="lab-keadaan ${p[3] ? 'awas' : 'baik'}">${p[3] ? '👥 Admin sedang melayani pembeli di meja' : '🙂 Admin sedang senggang'}</p>
        <div class="lab-baris">${t('catat', '1', 'Catat sekarang', { kelas: 'utama' })}${t('nanti', '1', 'Ingat dulu, catat nanti')}</div></div>`
    : `<div class="lab-telepon"><p class="lab-jam">Pengamatan selesai, pukul 08.05 sampai 09.15</p><p class="lab-besar">“${hitung('hilang')} dari 8 pesanan telepon tidak tercatat dan ${hitung('terlambat')} dicatat terlambat; ${s.tunggu} pembeli di meja harus menunggu.”</p><p>Bandingkan dengan keluhan <i>“pesanan sering hilang”</i>. Kalimat mana yang bisa diperiksa ulang?</p>${t('ulang', '1', 'Ulangi pengamatan')}</div>`}
      <ol class="lab-keping">${PANGGILAN.map((x, k) => { const st = STATUS_CATAT[s.hasil[k]]; return `<li class="${st ? st[2] : ''}"><b>${x[0]}</b>${st ? `${st[0]} ${st[1]}` : '…'}</li>`; }).join('')}</ol>
      ${p ? '' : pelajaran('Observasi terukur mencatat apa yang dihitung, kapan, dan berapa. Angka itu menjadi pembanding untuk sistem baru.')}`;
    const sisi = panel('Cara mencatat', `<div class="lab-baris">${Object.entries(VERSI_CATAT).map(([k, n]) => t('versi', k, n, { aktif: s.versi === k })).join('')}</div>`)
      + angka([['tercatat', hitung('tercatat'), 'baik'], ['terlambat', hitung('terlambat'), 'awas'], ['hilang', hitung('hilang'), 'buruk'], ['menunggu', s.tunggu]])
      + panel('Hasil tiap cara', tabel(['Cara', 'Hilang', 'Telat', 'Menunggu'], Object.entries(s.jalan).map(([k, r]) => [VERSI_CATAT[k], r.hilang, r.telat, r.tunggu])) || catatan('Selesaikan 8 telepon, lalu coba cara yang satunya.'));
    return dua(utama, sisi);
  },
  cetak: ['Amati 8 pesanan telepon dan putuskan kapan mencatatnya.', 'Bandingkan kertas lepas dengan formulir bernomor.', 'Hasil akhirnya berupa pernyataan masalah berangka yang bisa diperiksa.'],
};

// ---------- 2. Rakit flowchart (Bab 15) ----------
const BLOK = {
  mulai: ['Mulai', 'oval'], terima: ['Terima pesanan', 'io'], cek: ['Cek stok', 'proses'], cukup: ['Stok cukup?', 'putus'],
  ya: ['Buat surat jalan', 'proses'], tidak: ['Kabari pelanggan', 'proses'], selesai: ['Selesai', 'oval'],
};
const ACAK = ['ya', 'mulai', 'cukup', 'selesai', 'terima', 'tidak', 'cek'];
const BENTUK = { oval: 'oval: mulai atau selesai', io: 'jajar genjang: masuk atau keluar data', proses: 'persegi: proses', putus: 'belah ketupat: keputusan' };
const bolehBlok = (pasang) => {
  const urut = ['mulai', 'terima', 'cek', 'cukup'];
  const belum = urut.find((x) => !pasang.includes(x));
  if (belum) return [belum];
  const cabang = ['ya', 'tidak'].filter((x) => !pasang.includes(x));
  return cabang.length ? cabang : ['selesai'];
};
const PETUNJUK = { mulai: 'Setiap alur butuh titik awal.', terima: 'Data apa yang pertama kali masuk?', cek: 'Sebelum memutuskan, apa yang harus diperiksa?', cukup: 'Sesudah mengecek, muncul pertanyaan Ya atau Tidak.', ya: 'Lengkapi dua cabang keputusan dulu.', tidak: 'Lengkapi dua cabang keputusan dulu.', selesai: 'Kedua jalur harus berakhir.' };
const flowchart = {
  awal: () => ({ pasang: [], salah: 0, pesan: '', jalur: '' }),
  aksi(s, a, v) {
    if (a === 'ulang') return Object.assign(s, flowchart.awal());
    if (a === 'jalan') { s.jalur = v; return; }
    if (s.pasang.includes(v) || !BLOK[v]) return;
    const boleh = bolehBlok(s.pasang);
    if (boleh.includes(v)) { s.pasang.push(v); s.pesan = `✓ ${BLOK[v][0]} (${BENTUK[BLOK[v][1]]})`; } else { s.salah += 1; s.pesan = `✕ Belum giliran “${BLOK[v][0]}”. ${PETUNJUK[boleh[0]]}`; }
  },
  tampil(s) {
    const lengkap = s.pasang.length === ACAK.length;
    const lintas = s.jalur ? ['mulai', 'terima', 'cek', 'cukup', s.jalur, 'selesai'] : [];
    const kotak = (id) => {
      if (!s.pasang.includes(id)) return '<div class="lab-blok kosong">?</div>';
      const k = lintas.indexOf(id);
      return `<div class="lab-blok ${BLOK[id][1]}${s.jalur ? (k >= 0 ? ' nyala' : ' redup') : ''}"${k >= 0 ? ` style="animation-delay:${(k * 0.6).toFixed(1)}s"` : ''}><span>${BLOK[id][0]}</span></div>`;
    };
    const panah = '<div class="lab-panah" aria-hidden="true">↓</div>';
    const utama = `<div class="lab-alur">${kotak('mulai')}${panah}${kotak('terima')}${panah}${kotak('cek')}${panah}${kotak('cukup')}
      <div class="lab-cabang"><div><small>Ya ↓</small>${kotak('ya')}</div><div><small>Tidak ↓</small>${kotak('tidak')}</div></div>${panah}${kotak('selesai')}</div>`;
    const sisi = angka([['terpasang', `${s.pasang.length}/7`, 'baik'], ['salah pilih', s.salah, s.salah ? 'buruk' : '']])
      + (lengkap
        ? panel('Jalankan alurnya', `<div class="lab-baris">${t('jalan', 'ya', 'Stok cukup', { aktif: s.jalur === 'ya', kelas: 'utama' })}${t('jalan', 'tidak', 'Stok kurang', { aktif: s.jalur === 'tidak' })}</div>`) + pelajaran('Setiap jalur punya akhir dan setiap cabang keputusan diberi label. Telusuri dua jalur sebelum menyatakan gambar selesai.')
        : panel('Klik blok sesuai urutan', `<div class="lab-baris">${ACAK.filter((x) => !s.pasang.includes(x)).map((x) => t('pasang', x, BLOK[x][0])).join('')}</div>`))
      + (s.pesan ? `<p class="lab-pesan" role="status">${s.pesan}</p>` : '') + t('ulang', '1', 'Mulai dari awal');
    return dua(utama, sisi);
  },
  cetak: ['Rakit flowchart pencatatan pesanan: Mulai, Terima pesanan, Cek stok, Stok cukup?, dua cabang, Selesai.', 'Jalankan jalur stok cukup dan stok kurang.'],
};

// ---------- 3. Memilih metode lalu menghadapi perubahan (Bab 16) ----------
const KASUS = {
  perpus: { nama: 'Peminjaman buku', keadaan: 'Aturan pinjam sudah tertulis dan jarang berubah.', ubah: 'Pimpinan mengubah besaran denda.', cocok: 'waterfall' },
  puskesmas: { nama: 'Antrean puskesmas', keadaan: 'Petugas belum sepakat seperti apa alur barunya.', ubah: 'Petugas meminta alur khusus untuk lansia.', cocok: 'prototipe' },
  toko: { nama: 'Toko daring UMKM', keadaan: 'Kebutuhan sering bergeser mengikuti pembeli.', ubah: 'Pemilik meminta cara bayar dan promo baru.', cocok: 'agile' },
};
const METODE = {
  waterfall: { nama: 'Waterfall', bulan: ['Analisis', 'Rancang', 'Bangun', 'Bangun', 'Uji', 'Pakai'], lihat: 5, ulang: 'Dokumen analisis dan rancangan dibuka lagi', beban: 'Besar' },
  prototipe: { nama: 'Prototipe', bulan: ['Contoh layar', 'Coba dan ubah', 'Rancang', 'Bangun', 'Uji', 'Pakai'], lihat: 1, ulang: 'Contoh diubah dulu, lalu rancangan disesuaikan', beban: 'Sedang' },
  agile: { nama: 'Agile', bulan: ['Sprint 1', 'Sprint 2', 'Sprint 3', 'Sprint 4', 'Sprint 5', 'Sprint 6'], lihat: 1, ulang: 'Masuk daftar kerja, dikerjakan sprint berikutnya', beban: 'Kecil' },
};
const ALASAN = {
  perpus: 'Kebutuhan jelas dan stabil, jadi tahapan berurutan dengan dokumen lengkap wajar dipakai. Metode lain bisa jalan, tetapi putaran ulangnya kurang terpakai.',
  puskesmas: 'Kebutuhan masih kabur: contoh yang bisa dicoba membantu petugas sepakat sebelum membangun.',
  toko: 'Kebutuhan terus bergeser: hasil kecil yang sering ditunjukkan membuat perubahan murah, asalkan pemilik bisa rutin memberi masukan.',
};
const metode = {
  awal: () => ({ kasus: 'perpus', pilih: '', bulan: 0, riwayat: [] }),
  aksi(s, a, v) {
    if (a === 'kasus') Object.assign(s, { kasus: v, pilih: '', bulan: 0 });
    if (a === 'pilih') Object.assign(s, { pilih: v, bulan: 0 });
    if (a === 'maju' && s.pilih && s.bulan < 6) {
      s.bulan += 1;
      if (s.bulan === 6) s.riwayat = [...s.riwayat.filter((r) => r[0] !== s.kasus || r[1] !== s.pilih), [s.kasus, s.pilih]].slice(-5);
    }
  },
  tampil(s) {
    const k = KASUS[s.kasus];
    const m = METODE[s.pilih];
    const utama = `<div class="lab-baris">${Object.entries(KASUS).map(([id, x]) => t('kasus', id, x.nama, { aktif: s.kasus === id })).join('')}</div>
      <p class="lab-besar">${k.keadaan}</p>
      <ol class="lab-bulan">${[0, 1, 2, 3, 4, 5].map((i) => `<li class="${i < s.bulan ? 'isi' : ''}${i === 3 && s.bulan >= 4 ? ' ubah' : ''}"><b>Bulan ${i + 1}</b><span>${m && i < s.bulan ? m.bulan[i] : '…'}</span></li>`).join('')}</ol>
      ${m && s.bulan >= 4 ? `<p class="lab-keadaan awas">⚠ Bulan ke-4: ${k.ubah}<br><b>${m.nama}:</b> ${m.ulang}.</p>` : ''}
      ${m && s.bulan >= m.lihat ? `<p class="lab-keadaan baik">👀 Pengguna pertama kali melihat sesuatu pada bulan ke-${m.lihat}.</p>` : m && s.bulan ? '<p class="lab-keadaan">Pengguna belum melihat apa pun.</p>' : ''}
      ${m && s.bulan === 6 ? pelajaran(`${s.pilih === k.cocok ? 'Pilihanmu sesuai keadaan kasus. ' : `Untuk kasus ini ${METODE[k.cocok].nama} biasanya lebih wajar. `}${ALASAN[s.kasus]}`) : ''}`;
    const sisi = panel('1. Pilih metode', `<div class="lab-baris">${Object.entries(METODE).map(([id, x]) => t('pilih', id, x.nama, { aktif: s.pilih === id })).join('')}</div>`)
      + panel('2. Jalankan proyek', t('maju', '1', s.bulan >= 6 ? 'Proyek selesai' : `Maju 1 bulan ▶ (${s.bulan}/6)`, { kelas: 'utama lebar', mati: !m || s.bulan >= 6 }))
      + panel('Perbandingan', tabel(['Kasus', 'Metode', 'Terlihat', 'Beban ubah'], s.riwayat.map(([a, b]) => [KASUS[a].nama, METODE[b].nama, `bln ${METODE[b].lihat}`, METODE[b].beban])) || catatan('Jalankan satu kasus dengan dua metode berbeda.'))
      + catatan('Gambaran rekaan untuk diskusi, bukan jadwal baku.');
    return dua(utama, sisi);
  },
  cetak: ['Pilih kasus dan metode, lalu jalankan proyek bulan demi bulan.', 'Di bulan ke-4 muncul perubahan kebutuhan: bandingkan akibatnya pada waterfall, prototipe, dan agile.'],
};

// ---------- 4. Formulir dan data pribadi (Bab 10) ----------
const ISIAN = [
  ['nama', 'Nama', true, false, 'penipu menyapa dengan namamu agar terasa asli'], ['hp', 'Nomor ponsel', true, false, 'dibanjiri promosi dan pesan menyamar'],
  ['alamat', 'Alamat kirim', true, false, 'orang asing tahu rumahmu'], ['lahir', 'Tanggal lahir', false, false, 'dipakai menebak kata sandi'],
  ['agama', 'Agama', false, false, 'bisa dipakai memilah orang'], ['ktp', 'Foto KTP', false, false, 'identitas dipalsukan'],
  ['jari', 'Sidik jari', false, true, 'tidak bisa diganti seumur hidup'], ['sehat', 'Riwayat kesehatan', false, true, 'stigma dan perlakuan tidak adil'],
];
const privasi = {
  awal: () => ({ minta: ISIAN.map((x) => x[0]), bocor: false, izin: false, promo: false }),
  aksi(s, a, v) {
    if (a === 'isi') { s.minta = s.minta.includes(v) ? s.minta.filter((x) => x !== v) : [...s.minta, v]; s.promo = false; }
    if (a === 'bocor') s.bocor = !s.bocor;
    if (a === 'izin') { s.izin = !s.izin; }
    if (a === 'promo') s.promo = true;
    if (a === 'ulang') Object.assign(s, privasi.awal());
  },
  tampil(s) {
    const ada = ISIAN.filter((x) => s.minta.includes(x[0]));
    const lebih = ada.filter((x) => !x[2]).length;
    const spesifik = ada.filter((x) => x[3]).length;
    const kurang = ISIAN.filter((x) => x[2] && !s.minta.includes(x[0]));
    const bocoran = `<div class="lab-bocor" role="status"><p class="lab-besar">💥 Basis data toko bocor. Yang jatuh ke tangan orang lain:</p>${ada.length ? `<ul>${ada.map((x) => `<li class="${x[2] ? '' : 'lebih'}"><b>${x[1]}</b>${x[4]}</li>`).join('')}</ul><p>${lebih ? `Bingkai merah: ${lebih} data yang sebenarnya tidak perlu dikumpulkan.` : 'Semua yang bocor memang dibutuhkan. Karena itu tetap harus dijaga ketat.'}</p>` : '<p>Tidak ada data yang bisa bocor.</p>'}</div>`;
    const utama = s.bocor ? bocoran : `<div class="lab-hp"><p class="lab-hp-judul">Daftar kartu pelanggan · TB Sumber Jaya</p><p class="lab-kecil">Tujuan: mengantar pesanan dan memberi kabar pengiriman.</p>
        <div class="lab-isian">${ISIAN.map((x) => { const on = s.minta.includes(x[0]); return t('isi', x[0], `<span>${x[1]}${x[3] ? ' <em>spesifik</em>' : ''}</span><b>${on ? 'Diminta' : 'Tidak'}</b>`, { aktif: on }); }).join('')}</div>
        <button type="button" class="lab-t lebar" data-a="izin" data-v="1" aria-pressed="${s.izin}">${s.izin ? '☑' : '☐'} Pelanggan setuju menerima promosi</button></div>`;
    const sisi = angka([['diminta', ada.length], ['berlebihan', lebih, lebih ? 'buruk' : 'baik'], ['spesifik', spesifik, spesifik ? 'buruk' : 'baik']])
      + `<div class="lab-baris">${t('bocor', '1', s.bocor ? 'Kembali ke formulir' : '💥 Simulasikan kebocoran', { aktif: s.bocor, kelas: 'utama' })}${t('promo', '1', '📣 Kirim promosi')}${t('ulang', '1', 'Ulangi')}</div>`
      + (s.promo ? `<p class="lab-keadaan ${s.izin && s.minta.includes('hp') ? 'baik' : 'buruk'}">${!s.minta.includes('hp') ? 'Nomor tidak dikumpulkan, promosi tidak bisa dikirim.' : s.izin ? 'Boleh: pelanggan sudah diberi tahu dan setuju.' : 'Berpindah keperluan: nomor diminta untuk kabar kirim, bukan promosi.'}</p>` : '')
      + (kurang.length ? `<p class="lab-keadaan awas">Pesanan tidak bisa dilayani tanpa: ${kurang.map((x) => x[1]).join(', ')}.</p>` : !lebih ? pelajaran('Minta seperlunya. Data yang tidak pernah dikumpulkan tidak bisa bocor dan tidak bisa disalahgunakan.') : s.bocor ? '' : catatan('Matikan data yang tidak dibutuhkan untuk tujuan di atas, lalu simulasikan kebocoran.'));
    return dua(utama, sisi);
  },
  cetak: ['Formulir toko meminta 8 data; hanya nama, nomor ponsel, dan alamat yang dibutuhkan untuk mengantar pesanan.', 'Coba simulasi kebocoran dan kirim promosi dengan atau tanpa persetujuan.'],
};

// ---------- 5. Serang dan bertahan (Bab 9) ----------
const KENDALI = [['latih', 'Latihan kenali pesan menyamar'], ['dua', 'Verifikasi dua langkah'], ['peran', 'Hak akses menurut peran'], ['cabut', 'Cabut akun tak terpakai'], ['cadang', 'Cadangan 3-2-1 teruji'], ['kunci', 'Kunci layar dan enkripsi laptop']];
const aman = { c: 'aman', i: 'aman', a: 'aman' };
// Tiap serangan: urutan kejadian [teks, tertahan?] dan akibat pada kerahasiaan (c), keutuhan (i), ketersediaan (a).
const SERANGAN = {
  pancing: ['🎣 Pesan menyamar', (p) => {
    const l = [['Pesan “dari bank” meminta kata sandi', false]];
    if (p('latih')) return { l: [...l, ['Staf mengenali tandanya dan melapor', true]], ...aman };
    l.push(['Staf mengisi kata sandi di situs palsu', false]);
    if (p('dua')) return { l: [...l, ['Penyerang tertahan: tidak punya kode kedua', true]], ...aman };
    l.push(['Penyerang berhasil masuk', false]);
    if (p('peran')) return { l: [...l, ['Hanya bisa melihat data bagian staf itu', true]], c: 'bocor sebagian', i: 'aman', a: 'aman' };
    return { l: [...l, ['Semua data dibuka dan diubah', false]], c: 'bocor', i: 'diubah', a: 'aman' };
  }],
  peras: ['🔒 Perangkat pemeras', (p) => {
    const l = [['Lampiran “tagihan” dikirim ke admin', false]];
    if (p('latih')) return { l: [...l, ['Lampiran tidak dibuka dan dilaporkan', true]], ...aman };
    l.push(['Berkas di komputer admin terkunci', false]);
    l.push(p('peran') ? ['Folder bersama lain tidak ikut terkunci', true] : ['Folder bersama ikut terkunci', false]);
    if (p('cadang')) return { l: [...l, ['Berkas dipulihkan dari salinan terpisah', true]], c: 'aman', i: 'aman', a: 'pulih' };
    return { l: [...l, ['Tidak ada salinan yang bisa dipakai', false]], c: 'aman', i: p('peran') ? 'rusak sebagian' : 'rusak', a: 'hilang' };
  }],
  mantan: ['👤 Mantan karyawan masuk', (p) => {
    const l = [['Mantan karyawan mencoba akun lamanya', false]];
    if (p('cabut')) return { l: [...l, ['Akun sudah dinonaktifkan', true]], ...aman };
    l.push(['Akun masih aktif; kode kedua ada di ponselnya', false]);
    if (p('peran')) return { l: [...l, ['Hanya melihat sebatas peran lamanya', true]], c: 'bocor sebagian', i: 'aman', a: 'aman' };
    return { l: [...l, ['Daftar pelanggan disalin dan harga diubah', false]], c: 'bocor', i: 'diubah', a: 'aman' };
  }],
  hilang: ['💻 Laptop hilang', (p) => {
    const l = [['Laptop kantor tertinggal di angkutan', false]];
    const kunci = p('kunci');
    l.push(kunci ? ['Isi laptop tidak bisa dibaca', true] : ['Penemu membuka berkas di dalamnya', false]);
    l.push(p('cadang') ? ['Pekerjaan dipulihkan ke perangkat lain', true] : ['Berkas yang hanya ada di laptop ikut hilang', false]);
    return { l, c: kunci ? 'aman' : 'bocor', i: 'aman', a: p('cadang') ? 'pulih' : 'hilang' };
  }],
  hapus: ['🗑 Salah hapus', (p) => {
    const l = [['Petugas keliru menekan hapus pada data stok', false]];
    if (p('peran')) return { l: [...l, ['Perannya tidak punya hak menghapus', true]], ...aman };
    l.push(['Data stok terhapus', false]);
    if (p('cadang')) return { l: [...l, ['Data dipulihkan dari cadangan', true]], c: 'aman', i: 'aman', a: 'pulih' };
    return { l: [...l, ['Stok harus dihitung ulang di gudang', false]], c: 'aman', i: 'rusak', a: 'hilang' };
  }],
};
const nilaiCia = (x) => (x === 'aman' || x === 'pulih' ? 'baik' : x.includes('sebagian') ? 'awas' : 'buruk');
const keamanan = {
  awal: () => ({ on: [], serang: '', uji: {}, pesan: '', batas: true }),
  aksi(s, a, v) {
    s.pesan = '';
    if (a === 'kendali') {
      if (s.on.includes(v)) s.on = s.on.filter((x) => x !== v);
      else if (s.batas && s.on.length >= 3) { s.pesan = 'Anggaran habis: paling banyak 3. Matikan satu dulu.'; return; } else s.on = [...s.on, v];
      s.serang = ''; s.uji = {};
    }
    if (a === 'batas') { s.batas = !s.batas; s.on = s.batas ? s.on.slice(0, 3) : s.on; s.serang = ''; s.uji = {}; }
    if (a === 'serang') { s.serang = v; const h = SERANGAN[v][1]((k) => s.on.includes(k)); s.uji[v] = [h.c, h.i, h.a].every((x) => x === 'aman' || x === 'pulih'); }
    if (a === 'ulang') Object.assign(s, keamanan.awal());
  },
  tampil(s) {
    const h = s.serang ? SERANGAN[s.serang][1]((k) => s.on.includes(k)) : null;
    const selamat = Object.values(s.uji).filter(Boolean).length;
    const semua = Object.keys(s.uji).length === Object.keys(SERANGAN).length;
    const utama = `<div class="lab-baris">${Object.entries(SERANGAN).map(([id, [n]]) => t('serang', id, `${n}${id in s.uji ? (s.uji[id] ? ' ✓' : ' ✕') : ''}`, { aktif: s.serang === id, kelas: 'serang' })).join('')}</div>
      ${h ? `<ol class="lab-rantai">${h.l.map(([teks, ok], i) => `<li class="${ok ? 'baik' : 'buruk'}" style="animation-delay:${(i * 0.5).toFixed(1)}s"><b>${ok ? '🛡' : '⚠'}</b>${teks}</li>`).join('')}</ol>
        <div class="lab-cia">${[['Kerahasiaan', h.c], ['Keutuhan', h.i], ['Ketersediaan', h.a]].map(([n, x]) => `<span class="${nilaiCia(x)}"><small>${n}</small><b>${x}</b></span>`).join('')}</div>`
    : '<p class="lab-kosong">Pasang pengendalian di kanan, lalu klik satu serangan di atas.</p>'}
      ${semua ? pelajaran(`${selamat} dari 5 serangan tertahan penuh. Tidak ada satu pengendalian yang menahan semuanya, karena itu dipasang berlapis dan dipilih menurut risikonya.`) : ''}`;
    const sisi = panel(`Pengendalian (${s.on.length}${s.batas ? ' dari maksimal 3' : ''})`, `<div class="lab-tumpuk">${KENDALI.map(([id, n]) => t('kendali', id, `${s.on.includes(id) ? '✅' : '⬜'} ${n}`, { aktif: s.on.includes(id) })).join('')}</div>`)
      + (s.pesan ? `<p class="lab-pesan" role="status">${s.pesan}</p>` : '')
      + angka([['diuji', `${Object.keys(s.uji).length}/5`], ['selamat', selamat, 'baik']])
      + `<div class="lab-baris">${t('batas', '1', s.batas ? 'Lepas batas anggaran' : 'Batasi jadi 3', { aktif: !s.batas })}${t('ulang', '1', 'Ulangi')}</div>`;
    return dua(utama, sisi);
  },
  cetak: ['Pilih paling banyak 3 dari 6 pengendalian, lalu uji 5 serangan.', 'Lihat akibatnya pada kerahasiaan, keutuhan, dan ketersediaan (CIA).'],
};

// ---------- 6. Siapa mengurus apa di awan (Bab 14) ----------
const LAPIS = ['Data dan akun pengguna', 'Aplikasi', 'Perangkat pendukung program', 'Sistem operasi', 'Mesin virtual', 'Server dan penyimpanan', 'Jaringan, listrik, gedung'];
// Angka = banyaknya lapisan teratas yang diurus sendiri.
const MODEL = { sendiri: ['Server sendiri', 7, 'Semua diurus sendiri: paling leluasa, paling repot.'], iaas: ['IaaS', 4, 'Menyewa mesin. Sistem operasi ke atas tetap tugasmu.'], paas: ['PaaS', 2, 'Menyewa tempat menjalankan program. Kamu mengurus program dan datanya.'], saas: ['SaaS', 1, 'Memakai aplikasi jadi. Data dan akun pengguna tetap tanggung jawabmu.'] };
const KEJADIAN = [['Kata sandi karyawan bocor', 0], ['Aplikasi salah menghitung diskon', 1], ['Sistem operasi perlu tambalan', 3], ['Cakram server rusak', 5]];
const awan = {
  awal: () => ({ model: 'sendiri', k: -1 }),
  aksi(s, a, v) { if (a === 'model') s.model = v; if (a === 'kejadian') s.k = Number(v); },
  tampil(s) {
    const [nama, n, inti] = MODEL[s.model];
    const k = KEJADIAN[s.k];
    const utama = `<div class="lab-baris">${Object.entries(MODEL).map(([id, [x]]) => t('model', id, x, { aktif: s.model === id, kelas: 'besar' })).join('')}</div>
      <ol class="lab-lapis">${LAPIS.map((l, i) => `<li class="${i < n ? 'kamu' : 'sedia'}${k && k[1] === i ? ' sorot' : ''}"><span>${l}</span><b>${i < n ? 'Kamu' : 'Penyedia'}</b></li>`).join('')}</ol>`;
    const sisi = angka([['lapisan kamu urus', n, 'awas'], ['diurus penyedia', 7 - n, 'baik']]) + `<p class="lab-keadaan"><b>${nama}.</b> ${inti}</p>`
      + panel('Kalau ini terjadi, siapa yang turun tangan?', `<div class="lab-tumpuk">${KEJADIAN.map(([x], i) => t('kejadian', i, x, { aktif: s.k === i })).join('')}</div>`)
      + (k ? `<p class="lab-keadaan ${k[1] < n ? 'awas' : 'baik'}" role="status"><b>${k[1] < n ? 'Kamu' : 'Penyedia'}</b> pada ${nama} (lapisan: ${LAPIS[k[1]]}).</p>` : '')
      + catatan('Pembagian umum; rinciannya mengikuti perjanjian tiap penyedia.');
    return dua(utama, sisi);
  },
  cetak: ['Server sendiri: 7 lapisan diurus sendiri. IaaS: 4. PaaS: 2. SaaS: 1 (data dan akun).', 'Klik kejadian untuk menentukan siapa yang turun tangan.'],
};

// ---------- 7. Gudang pintar (Bab 14) ----------
const LEMBAP = [62, 68, 74, 81, 85, 83, 78];
const ALAT = [['sensor', 'Sensor lembap'], ['jaringan', 'Jaringan'], ['pesan', 'Peringatan ke ponsel'], ['petugas', 'Petugas siaga']];
const iot = {
  awal: () => ({ on: ['sensor', 'jaringan', 'pesan'], batas: 70, jam: 0, rh: LEMBAP[0], kipas: false, rusak: 0, riwayat: [] }),
  aksi(s, a, v) {
    const ulang = () => Object.assign(s, { jam: 0, rh: LEMBAP[0], kipas: false, rusak: 0 });
    if (a === 'alat') { s.on = s.on.includes(v) ? s.on.filter((x) => x !== v) : [...s.on, v]; ulang(); }
    if (a === 'batas') { s.batas = Number(v); ulang(); }
    if (a === 'ulang') ulang();
    if (a === 'maju' && s.jam < 6) {
      s.jam += 1;
      s.rh = LEMBAP[s.jam] - (s.kipas ? 18 : 0);
      if (s.rh > 75) s.rusak += 8;
      // Tindakan jam ini baru terasa pada jam berikutnya.
      if (s.rh > s.batas && ALAT.every(([id]) => s.on.includes(id))) s.kipas = true;
      if (s.jam === 6) s.riwayat = [...s.riwayat, [s.on.length, s.batas, s.rusak]].slice(-4);
    }
  },
  tampil(s) {
    const { rh } = s;
    const p = (id) => s.on.includes(id);
    const lewat = rh > s.batas;
    const mata = [['sensor', '🌡', p('sensor') ? `membaca ${rh}%` : 'tidak ada'], ['jaringan', '📶', p('sensor') && p('jaringan') ? 'data terkirim' : 'tidak sampai'], ['olah', '⚖', p('sensor') && p('jaringan') ? (lewat ? `di atas ${s.batas}%` : 'masih aman') : 'tidak tahu'], ['pesan', '📱', p('sensor') && p('jaringan') && p('pesan') && lewat ? 'peringatan masuk' : 'diam'], ['petugas', '🧍', s.kipas ? 'kipas menyala' : 'belum bertindak']];
    const utama = `<div class="lab-gudang ${rh > 75 ? 'buruk' : rh > 65 ? 'awas' : 'baik'}"><p class="lab-jam">Jam ke-${s.jam} · hujan mulai turun</p><p class="lab-lembap">${rh}%<small>kelembapan gudang</small></p><div class="lab-meter"><i style="width:${rh}%"></i><u style="left:${s.batas}%" title="batas"></u></div><p>📦 Semen mengeras: <b>${s.rusak} sak</b> ${s.kipas ? '· 🌀 kipas menyala' : ''}</p></div>
      <ol class="lab-mata">${mata.map(([, ikon, teks]) => `<li class="${/tidak|diam|belum/.test(teks) ? 'mati' : ''}"><b>${ikon}</b><span>${teks}</span></li>`).join('')}</ol>
      ${s.jam === 6 ? pelajaran(s.rusak ? 'Telusuri rantainya: satu mata rantai putus, atau batas terlalu tinggi, membuat data tidak berubah menjadi tindakan.' : 'Semen selamat karena rantainya utuh: sensor, jaringan, batas yang tepat, peringatan, dan orang yang bertindak.') : ''}`;
    const sisi = panel('Pasang mata rantai', `<div class="lab-tumpuk">${ALAT.map(([id, n]) => t('alat', id, `${p(id) ? '✅' : '⬜'} ${n}`, { aktif: p(id) })).join('')}</div>`)
      + panel('Batas peringatan', `<div class="lab-baris">${[70, 80, 90].map((b) => t('batas', b, `${b}%`, { aktif: s.batas === b })).join('')}</div>`)
      + `<div class="lab-baris">${t('maju', '1', s.jam >= 6 ? 'Hujan reda' : 'Maju 1 jam ▶', { kelas: 'utama', mati: s.jam >= 6 })}${t('ulang', '1', 'Ulangi')}</div>`
      + panel('', tabel(['Terpasang', 'Batas', 'Sak rusak'], s.riwayat.map(([a, b, c]) => [`${a}/4`, `${b}%`, c])));
    return dua(utama, sisi);
  },
  cetak: ['Pasang sensor, jaringan, peringatan, dan petugas; pilih batas peringatan; lalu majukan waktu saat hujan.', 'Bandingkan jumlah semen yang rusak.'],
};

export const LAB = { pesanan, flowchart, metode, privasi, keamanan, awan, iot };

export const htmlLab = (nama) => `<div class="lab lab-${nama}" data-lab="${nama}">${LAB[nama].tampil(LAB[nama].awal())}</div>`;

// Memasang klik untuk semua simulasi di dalam akar. Mengembalikan fungsi pelepas.
export function pasangLab(akar) {
  const keadaan = new WeakMap();
  const klik = (e) => {
    const tombol = e.target.closest && e.target.closest('[data-a]');
    const kotak = tombol && tombol.closest('.lab[data-lab]');
    if (!kotak || !akar.contains(kotak)) return;
    const lab = LAB[kotak.dataset.lab];
    const s = keadaan.get(kotak) || lab.awal();
    keadaan.set(kotak, s);
    const { a, v } = tombol.dataset;
    lab.aksi(s, a, v);
    kotak.innerHTML = lab.tampil(s);
    // Fokus keyboard tetap pada tombol yang sama (atau tombol aktif pertama bila tombol itu hilang).
    const lagi = kotak.querySelector(`[data-a="${a}"][data-v="${v}"]:not([disabled])`) || kotak.querySelector('[data-a]:not([disabled])');
    if (lagi) lagi.focus({ preventScroll: true });
  };
  akar.addEventListener('click', klik);
  return () => akar.removeEventListener('click', klik);
}
