-- OPSIONAL, sesudah 0014_penilaian.sql. Memindahkan analisis jawaban yang SUDAH tersimpan di kolom lama
-- ujian_sesi.analisis (bisa dibaca peserta untuk barisnya sendiri) ke tabel khusus instruktur ujian_analisis.
-- Skrip ini MENGUBAH data lama: jalankan hanya bila pemilik setuju.

-- Langkah 1: lihat berapa yang akan dipindahkan. Bila hasilnya 0, tidak perlu langkah 2.
select matakuliah_id, ujian_id, count(*) as sesi_berisi_analisis
from public.ujian_sesi where analisis <> '{}'::jsonb group by 1, 2;

-- Langkah 2: hapus tanda komentar di bawah, lalu jalankan.
-- begin;
-- insert into public.ujian_analisis (user_id, matakuliah_id, ujian_id, isi)
--   select user_id, matakuliah_id, ujian_id, analisis from public.ujian_sesi where analisis <> '{}'::jsonb
--   on conflict (user_id, matakuliah_id, ujian_id) do nothing;
-- update public.ujian_sesi s set analisis = '{}'::jsonb
--   where s.analisis <> '{}'::jsonb
--     and exists (select 1 from public.ujian_analisis a where a.user_id = s.user_id and a.matakuliah_id = s.matakuliah_id and a.ujian_id = s.ujian_id);
-- commit;
