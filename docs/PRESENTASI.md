# Materi bergambar (presentasi per bab)

Dipakai oleh mata kuliah yang di `site/data/matakuliah.json` bertanda `"presentasi": true` (sekarang: `konsep-sistem-informasi`).
Mata kuliah lain tidak terpengaruh.

## Cara memakai di kelas

1. Buka mata kuliah, tekan nomor bab pada kartu **Materi bergambar per bab** (atau tombol **Buka materi** di halaman bab).
2. Tombol **Layar penuh** (atau tekan F) sebelum membagikan layar. Tombol Esc untuk keluar.
3. Kendali: panah kanan atau spasi = lanjut, panah kiri = mundur, Home dan End = awal dan akhir, **Daftar slide** untuk melompat.
4. Slide yang bisa dimainkan: klik bagian diagram untuk membaca keterangannya; kuis (pilih lalu **Lihat jawaban**);
   pilah kartu (ketuk kartu, ketuk kotak); kartu kesalahan umum (ketuk untuk perbaikannya); hitung mundur diskusi.

Untuk peserta: **Mode baca** (otomatis di ponsel), **Unduh PDF** (jendela cetak browser, pilih "Simpan sebagai PDF"), dan
**Unduh offline** (satu berkas HTML yang bisa dibuka tanpa internet).

## Berkas

- `site/data/kuliah/<mk>/presentasi/bab-NN.json`  isi slide: `{ "bab": 1, "judul": "...", "slide": [ ... ] }`
- `site/js/presentasi/svg.js`  ikon, diagram, komik (digambar dari data, tanpa berkas gambar)
- `site/js/presentasi/slide.js`  jenis slide
- `site/js/presentasi/tampil.js`  penayang dan unduhan
- `site/css/presentasi.css`

## Jenis slide

| jenis | kolom |
|---|---|
| `sampul` | judul, subjudul, ikon[4] |
| `komik` | judul, panel[2-4]: latar, ket, tokoh[{n, gaya, muka, baju}], balon[[indeks tokoh, teks]] (maks 2 balon) |
| `tujuan`, `aturan`, `rangkuman` | butir[] (2-6) |
| `konsep` | judul, kunci, sederhana, penting, gambar |
| `gambar` | judul, kunci?, gambar, catatan? |
| `tabel` | judul, kunci?, kepala[], baris[][], catatan? |
| `contoh` | judul, situasi, langkah[[judul, isi]] (maks 5), hasil? |
| `kuis` | tanya, opsi[3-5], benar[indeks], jelaskan |
| `pilah` | tanya, wadah[2-4], kartu[[teks, indeks wadah]] (4-8) |
| `salah` | pasangan[[keliru, perbaikan]] |
| `diskusi` | tanya[], menit |
| `sumber` | bagian; untuk topik di luar buku: `luarBuku: true`, `rujukan[]` |
| `lab` | lab (nama simulasi di `lab.js`: pesanan, flowchart, metode, privasi, keamanan, awan, iot), judul, tugas |

Jenis diagram (`gambar.jenis`): `alur`, `tangga`, `siklus`, `lapisan`, `piramida`, `hub`, `banding`, `matriks`, `rantai`,
`batang`, `relasi`. Butir: `{ "j": judul, "k": keterangan, "ikon": nama }`.
Latar komik: gudang, kantor, toko, rapat, jalan, rumah, kelas, server. Muka: senang, biasa, cemas, bingung, kaget.

Soal pada slide `kuis` sebaiknya berbeda dari soal di halaman bab, karena slide menampilkan jawabannya.

## Simulasi (jenis `lab`)

Kode ada di `site/js/presentasi/lab.js`: tiap simulasi punya `awal()`, `aksi(keadaan, a, v)`, `tampil(keadaan)`, dan `cetak[]`
(ringkasan untuk PDF). Tombol memakai `data-a` dan `data-v`. Berkas itu tidak boleh memakai `import`, karena isinya disisipkan
ke unduhan offline supaya simulasi tetap bisa dimainkan. Contoh dan angka di dalamnya rekaan.

## Lembar kerja berkasus

Bab dengan `"kasus": true` di `materi.json` menampilkan kasus (`kasus/bab-NN.json`: judul, cerita[], tugas, bukti[], dinilai[])
di atas lembar kerja. Kasus juga punya `komik[3]`, `angka[]`, dan `gambar{judul, diagram}` (digambar mesin materi presentasi).
Pertanyaannya ada di `lembar`, berupa tabel: `kolom[]`, `ket[]` (keterangan kolom), `contohBaris[][]` (contoh dari kasus lain),
`langkah[]` (yang perlu dilihat), `klu` (petunjuk), lalu `baris` atau `tetap[]` (label baris yang sudah ditentukan).
Pertanyaan dengan `"jenis"` adalah tugas praktik (`site/js/tugas-praktik.js`): `solusi[3]`, `aturan[]`, `langkah[]`, `contoh`;
`min` = jumlah aturan + 2. Bentuknya `alur` (flowchart: `blok{id: [teks, bentuk]}`, `urutan[]`), `rakit` (`tempat[]`,
`blok{id: [teks, tempat atau kosong]}`, `urutan[]`), atau `atur` (`matriks`, `baris[]`, `pratinjau`). Aturan: awal, akhir,
keputusan, duaCabang, cabangYa, sebelum, tanpa, ada, isi, pilih.

## Tampilan mingguan

Mata kuliah bertanda `"mingguan": true` di `matakuliah.json` menampilkan halaman awal menurut minggu, dari
`data/kuliah/<mk>/jadwal.json` (`mulai` = Senin minggu 1; isi `mulai` pada satu minggu bila digeser karena libur) dan kolom
`rps` tiap bab. Periksa dengan `node tools/uji_jadwal.mjs`.

## Kunci jawaban lembar kerja

Berkas `kunci/<mk>/lembar-NN.json` (diabaikan git) berisi `jawaban{idPertanyaan: {catatan, isi}}`. Periksa dengan
`node tools/uji_kunci_lembar.mjs`, buat SQL dengan `python tools/buat_sql_kunci.py`, lalu jalankan `kunci/kunci_lembar.sql`
di Supabase SQL Editor (tabel `kunci_jawaban`, hanya bisa dibaca instruktur). Di situs, dosen menekan
"Lihat kunci jawaban (dosen)" pada lembar kerja.

## Memeriksa

```powershell
node tools/uji_presentasi.mjs
```

Tata letak (teks terpotong atau keluar kotak) diperiksa di browser: jalankan `python tools/server_uji.py`, buka satu halaman
presentasi, muat `/__alat/periksa_tata_presentasi.js`, lalu panggil `periksaTata()` di console.

Diagram `bagan` (flowchart, DFD, UML): `ukuran` [lebar, tinggi], `simpul[{id, x, y (titik tengah), bentuk, j, ...}]`,
`garis[{dari, ke, label, lewat, panah, putus, ujung: "komposisi", a, b}]`, `batas[]`. Bentuk: mulai, io, proses,
keputusan, entitas, bulat, simpan, aktor, kasus, kelas.

Slide di luar buku ajar diberi kolom `"tambahan": "topik (RPS minggu N)"`; tandanya muncul di slide, dan slide `sumber`
bab itu mencantumkan `rujukan[]`.

## Tanda minggu RPS

Kolom `rps` pada tiap bab di `materi.json`: `{"minggu": [11], "sifat": "utama"}`; sifat lain: `pendukung`, `pengayaan`
(minggu dikosongkan). Tandanya muncul di halaman bab, daftar jadwal mata kuliah, sampul dan kaki slide, serta unduhan.
