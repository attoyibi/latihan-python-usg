-- 0015_matakuliah_konsep_si.sql
-- Mendaftarkan mata kuliah teori "Konsep Sistem Informasi" supaya progres, jawaban, dan lembar kerja peserta bisa disimpan.
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi berkas ini > Run. Sesudah 0003.
-- Aman dijalankan ulang. Hanya MENAMBAH satu baris; mata kuliah dan data lain tidak diubah.

insert into public.matakuliah (id, nama, deskripsi, jenis, bahasa, aktif, urutan)
values (
  'konsep-sistem-informasi',
  'Konsep Sistem Informasi',
  'Bagaimana organisasi mengubah data menjadi keputusan: komponen, jenis, teknologi, keamanan, etika, dan strategi sistem informasi.',
  'teks',
  null,
  true,
  30
)
on conflict (id) do nothing;
