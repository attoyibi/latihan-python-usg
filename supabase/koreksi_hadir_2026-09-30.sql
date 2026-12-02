-- Kehadiran 30 September 2026, jam 08.00 sampai 10.00 WIB: siapa saja yang aktif mengerjakan, lalu tandai hadir.
-- Jalankan di Supabase (proyek situs latihan) > SQL Editor > New query. Tempel LANGSUNG satu langkah demi satu langkah.
-- Langkah 1 dan 2 hanya MEMBACA. Langkah 3 menulis ke koreksi_kehadiran (hanya menambah; tidak menimpa koreksi yang sudah ada).
--
-- Jendela waktu: 30 Sep 2026 08.00-10.00 WIB (= 01.00-03.00 UTC). Ubah dua baris `jendela` bila perlu.
-- Jam yang dipakai: jam server (diterima_pada) bila ada, jika tidak jam perangkat (dibuat_pada), sama seperti dashboard.
-- "Aktif" = salah satu dari: Jalankan/Kirim di bab (percobaan), buka bab/petunjuk dsb. (aktivitas), kirim versi praktik
-- (praktikum_versi), status praktik diperbarui (praktikum_tahap), atau sesi belajar yang berjalan di jendela itu (sesi_belajar).

-- =====================================================================================================
-- LANGKAH 1 (baca saja): daftar peserta yang aktif di jendela itu, per mata kuliah
-- =====================================================================================================
with jendela as (
  select timestamptz '2026-09-30 08:00:00+07' as dari, timestamptz '2026-09-30 10:00:00+07' as sampai
),
jejak as (
  select user_id, matakuliah_id, 'percobaan' as sumber, coalesce(diterima_pada, dibuat_pada) as waktu
    from public.percobaan, jendela where coalesce(diterima_pada, dibuat_pada) >= dari and coalesce(diterima_pada, dibuat_pada) < sampai
  union all
  select user_id, matakuliah_id, 'aktivitas', coalesce(diterima_pada, dibuat_pada)
    from public.aktivitas, jendela where coalesce(diterima_pada, dibuat_pada) >= dari and coalesce(diterima_pada, dibuat_pada) < sampai
  union all
  select user_id, matakuliah_id, 'praktik_kirim', coalesce(diterima_pada, dibuat_pada)
    from public.praktikum_versi, jendela where coalesce(diterima_pada, dibuat_pada) >= dari and coalesce(diterima_pada, dibuat_pada) < sampai
  union all
  select user_id, matakuliah_id, 'praktik_status', diperbarui_pada
    from public.praktikum_tahap, jendela where diperbarui_pada >= dari and diperbarui_pada < sampai
  union all
  select user_id, matakuliah_id, 'sesi', greatest(mulai, dari)
    from public.sesi_belajar, jendela where mulai < sampai and terakhir >= dari
)
select p.nama, p.nim, p.kelas, j.matakuliah_id,
       count(*) filter (where j.sumber = 'percobaan') as jalankan_kirim,
       count(*) filter (where j.sumber = 'aktivitas') as aktivitas,
       count(*) filter (where j.sumber = 'praktik_kirim') as praktik_kirim,
       count(*) filter (where j.sumber = 'praktik_status') as praktik_status,
       count(*) filter (where j.sumber = 'sesi') as sesi,
       to_char(min(j.waktu) at time zone 'Asia/Jakarta', 'HH24:MI') as pertama_wib,
       to_char(max(j.waktu) at time zone 'Asia/Jakarta', 'HH24:MI') as terakhir_wib
  from jejak j
  join public.profiles p on p.id = j.user_id
 where p.peran = 'peserta'
 group by p.nama, p.nim, p.kelas, j.matakuliah_id
 order by j.matakuliah_id, p.kelas, p.nama;

-- Hanya yang mengerjakan PRAKTIK (kirim versi atau status praktik) di jendela itu:
--   ganti "where p.peran = 'peserta'" di atas dengan: where p.peran = 'peserta' and j.sumber in ('praktik_kirim', 'praktik_status')
--   (dan hapus kolom lain bila mau). Kalau praktik belum dipakai sama sekali pada 30 Sep (migrasi 0008 baru dijalankan
--   sesudahnya), hasilnya kosong; kerjakan bab tercatat di percobaan/aktivitas.

-- =====================================================================================================
-- LANGKAH 2 (baca saja): pertemuan yang jadwalnya jatuh pada 30 Sep 2026 (supaya nomor pertemuan dan kelasnya jelas)
-- =====================================================================================================
select matakuliah_id, kelas, pertemuan,
       to_char(mulai at time zone 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI') as mulai_wib,
       to_char(selesai at time zone 'Asia/Jakarta', 'HH24:MI') as selesai_wib, libur, dipindah
  from public.jadwal_kelas
 where (mulai at time zone 'Asia/Jakarta')::date = date '2026-09-30'
 order by matakuliah_id, kelas;
-- Bila hasilnya kosong, jadwal 30 Sep belum diisi di tab Kehadiran dashboard instruktur: isi dulu, baru lanjut ke langkah 3.

-- =====================================================================================================
-- LANGKAH 3 (MENULIS): tandai HADIR peserta yang aktif di jendela itu pada pertemuan yang jatuh di 30 Sep 2026
-- Hanya peserta yang kelasnya cocok dengan jadwal_kelas untuk mata kuliah yang sama. Koreksi yang sudah ada tidak diubah.
-- Jalankan SESUDAH memeriksa hasil langkah 1 dan 2. Pertama jalankan dengan "select" di bawah (pratinjau), lalu insert.
-- =====================================================================================================
-- Pratinjau:
with jendela as (
  select timestamptz '2026-09-30 08:00:00+07' as dari, timestamptz '2026-09-30 10:00:00+07' as sampai
),
aktif as (
  select distinct user_id, matakuliah_id from (
    select user_id, matakuliah_id from public.percobaan, jendela where coalesce(diterima_pada, dibuat_pada) >= dari and coalesce(diterima_pada, dibuat_pada) < sampai
    union all select user_id, matakuliah_id from public.aktivitas, jendela where coalesce(diterima_pada, dibuat_pada) >= dari and coalesce(diterima_pada, dibuat_pada) < sampai
    union all select user_id, matakuliah_id from public.praktikum_versi, jendela where coalesce(diterima_pada, dibuat_pada) >= dari and coalesce(diterima_pada, dibuat_pada) < sampai
    union all select user_id, matakuliah_id from public.praktikum_tahap, jendela where diperbarui_pada >= dari and diperbarui_pada < sampai
    union all select user_id, matakuliah_id from public.sesi_belajar, jendela where mulai < sampai and terakhir >= dari
  ) x
)
select a.matakuliah_id, a.user_id, p.nama, p.kelas, jk.pertemuan
  from aktif a
  join public.profiles p on p.id = a.user_id and p.peran = 'peserta'
  join public.jadwal_kelas jk on jk.matakuliah_id = a.matakuliah_id and jk.kelas = p.kelas
 where (jk.mulai at time zone 'Asia/Jakarta')::date = date '2026-09-30' and not jk.libur
 order by a.matakuliah_id, p.kelas, p.nama;

-- Menulis (hapus tanda komentar di depan setiap baris, jalankan sekali):
-- insert into public.koreksi_kehadiran (matakuliah_id, user_id, pertemuan, status, alasan, oleh)
-- with jendela as (
--   select timestamptz '2026-09-30 08:00:00+07' as dari, timestamptz '2026-09-30 10:00:00+07' as sampai
-- ),
-- aktif as (
--   select distinct user_id, matakuliah_id from (
--     select user_id, matakuliah_id from public.percobaan, jendela where coalesce(diterima_pada, dibuat_pada) >= dari and coalesce(diterima_pada, dibuat_pada) < sampai
--     union all select user_id, matakuliah_id from public.aktivitas, jendela where coalesce(diterima_pada, dibuat_pada) >= dari and coalesce(diterima_pada, dibuat_pada) < sampai
--     union all select user_id, matakuliah_id from public.praktikum_versi, jendela where coalesce(diterima_pada, dibuat_pada) >= dari and coalesce(diterima_pada, dibuat_pada) < sampai
--     union all select user_id, matakuliah_id from public.praktikum_tahap, jendela where diperbarui_pada >= dari and diperbarui_pada < sampai
--     union all select user_id, matakuliah_id from public.sesi_belajar, jendela where mulai < sampai and terakhir >= dari
--   ) x
-- )
-- select a.matakuliah_id, a.user_id, jk.pertemuan, 'hadir', 'Aktif di situs 30 Sep 2026 08.00-10.00 WIB (dari catatan sistem)', null
--   from aktif a
--   join public.profiles p on p.id = a.user_id and p.peran = 'peserta'
--   join public.jadwal_kelas jk on jk.matakuliah_id = a.matakuliah_id and jk.kelas = p.kelas
--  where (jk.mulai at time zone 'Asia/Jakarta')::date = date '2026-09-30' and not jk.libur
-- on conflict (matakuliah_id, user_id, pertemuan) do nothing;

-- Membatalkan (bila perlu): hapus hanya baris yang ditulis skrip ini.
-- delete from public.koreksi_kehadiran where alasan = 'Aktif di situs 30 Sep 2026 08.00-10.00 WIB (dari catatan sistem)';
