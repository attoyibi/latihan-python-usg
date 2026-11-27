-- Memeriksa migrasi mana yang sudah dijalankan di proyek Supabase ini.
-- Jalankan di SQL Editor. Aman: hanya membaca, tidak mengubah apa pun.
--
-- Hasilnya satu baris. Kolom bernilai true berarti migrasi itu sudah terpasang.
--   0001 = tabel dasar, 0002 = aturan keamanan, 0003 = banyak mata kuliah.
-- 0004 = kelas terstruktur (prodi, angkatan, rombel).
-- 0005 = sinyal keaslian pengerjaan (perangkat, pola dan rekaman menulis).
-- 0006 = kehadiran dan keaktifan (jadwal per kelas, sesi belajar, jam server, koreksi).
-- 0007 = jejak peserta dan riset (setiap Jalankan, hasil, jenis galat, persetujuan penelitian).
-- 0008 = praktikum (berkas kerja, status tahap, riwayat versi, laporan praktikum).
-- 0009 = kunci jawaban soal latihan (hanya dibaca instruktur).
-- 0010 = ujian UTS/UAS dan simulasi (jadwal, akomodasi, sesi dengan jam server, kunci ujian).
-- 0011 = jawaban ujian dikunci setelah selesai dan hasil analisis (Tahap 2 terbuka).
-- 0012 = contoh jawaban UTS/UAS hanya untuk dosen (tabel ujian_contoh).
-- 0013 = dosen tidak dihalangi jadwal ujian (boleh memulai dan mengulang kapan saja).
-- 0014 = penilaian ujian dan penerbitan hasil kepada peserta.
-- 0015 = mata kuliah Konsep Sistem Informasi.
-- Jalankan hanya migrasi yang masih false, berurutan (0001 sampai 0015).

select
  to_regclass('public.profiles') is not null as "0001_skema",
  exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles'
  ) as "0002_keamanan",
  to_regclass('public.matakuliah') is not null
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'progres' and column_name = 'matakuliah_id'
    ) as "0003_matakuliah",
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'angkatan'
  ) as "0004_kelas",
  to_regclass('public.sesi_perangkat') is not null
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'percobaan' and column_name = 'rekaman'
    ) as "0005_integritas",
  to_regclass('public.jadwal_kelas') is not null
    and to_regclass('public.sesi_belajar') is not null
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'percobaan' and column_name = 'diterima_pada'
    ) as "0006_kehadiran",
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'riset_setuju'
  )
    and to_regclass('public.riset_ekspor_log') is not null as "0007_riset_perilaku",
  to_regclass('public.praktikum_berkas') is not null
    and to_regclass('public.praktikum_tahap') is not null
    and to_regclass('public.praktikum_versi') is not null
    and to_regclass('public.praktikum_laporan') is not null as "0008_praktikum",
  to_regclass('public.kunci_jawaban') is not null as "0009_kunci_jawaban",
  to_regclass('public.ujian_sesi') is not null
    and to_regclass('public.ujian_kunci') is not null
    and to_regprocedure('public.ujian_kunci_tahap1(text,text,jsonb,text)') is not null as "0010_ujian",
  to_regprocedure('public.ujian_selesai(text,text)') is not null
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'ujian_sesi' and column_name = 'analisis'
    ) as "0011_ujian_selesai",
  to_regprocedure('public.ujian_contoh_dosen(text,text)') is not null as "0012_ujian_contoh",
  exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ujian_mulai' and p.prosrc like '%is_instruktur%'
  ) as "0013_ujian_dosen_bebas",
  to_regclass('public.ujian_nilai') is not null
    and to_regclass('public.ujian_terbit') is not null
    and to_regprocedure('public.ujian_hasil_saya(text,text)') is not null as "0014_penilaian",
  exists (select 1 from public.matakuliah where id = 'konsep-sistem-informasi') as "0015_konsep_si";
