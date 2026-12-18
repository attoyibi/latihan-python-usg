-- 0016_statistik_platform.sql
-- Angka gabungan pemakaian platform untuk tab "Statistik" (tanpa nama, NIM, atau data per orang).
-- Hanya menambah satu fungsi baca; tidak mengubah tabel maupun data. Aman dijalankan ulang.
-- Akun instruktur tidak dihitung. Hanya instruktur yang boleh memanggilnya.

create or replace function public.statistik_platform()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  hasil jsonb;
begin
  if not public.is_instruktur() then
    raise exception 'hanya instruktur' using errcode = '42501';
  end if;

  with
  p as (select id from public.profiles where peran = 'peserta'),
  s as (
    select s.user_id, s.matakuliah_id, s.mulai, s.aktif_detik
    from public.sesi_belajar s join p on p.id = s.user_id
    where s.aktif_detik > 0
  ),
  g as (
    select g.user_id, g.matakuliah_id, g.status, g.jumlah_jalankan, g.jumlah_kirim
    from public.progres g join p on p.id = g.user_id
  ),
  per_bulan as (
    select to_char(mulai at time zone 'Asia/Jakarta', 'YYYY-MM') as bulan,
           count(distinct user_id) as pengguna,
           round(sum(aktif_detik) / 3600.0, 1) as jam
    from s group by 1
  ),
  waktu_mk as (
    select matakuliah_id, count(distinct user_id) as pengguna, round(sum(aktif_detik) / 3600.0, 1) as jam
    from s group by 1
  ),
  progres_mk as (
    select matakuliah_id, count(*) filter (where status = 'selesai') as selesai, coalesce(sum(jumlah_jalankan), 0) as jalankan
    from g group by 1
  )
  select jsonb_build_object(
    'diambil', now(),
    'sejak', (select min(mulai) from s),
    'pengguna', (select count(*) from p),
    'pernah_belajar', (select count(distinct user_id) from s),
    'aktif_7', (select count(distinct user_id) from s where mulai >= now() - interval '7 days'),
    'aktif_30', (select count(distinct user_id) from s where mulai >= now() - interval '30 days'),
    'jam', (select coalesce(round(sum(aktif_detik) / 3600.0, 1), 0) from s),
    'sesi', (select count(*) from s where aktif_detik >= 60),
    'jalankan', (select coalesce(sum(jumlah_jalankan), 0) from g),
    'kirim', (select coalesce(sum(jumlah_kirim), 0) from g),
    'selesai', (select count(*) from g where status = 'selesai'),
    'bulan', (select coalesce(jsonb_agg(to_jsonb(b) order by b.bulan), '[]'::jsonb) from per_bulan b),
    'matakuliah', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', m.id, 'nama', m.nama,
               'pengguna', coalesce(w.pengguna, 0), 'jam', coalesce(w.jam, 0),
               'selesai', coalesce(r.selesai, 0), 'jalankan', coalesce(r.jalankan, 0)
             ) order by coalesce(w.jam, 0) desc, m.urutan), '[]'::jsonb)
      from public.matakuliah m
      left join waktu_mk w on w.matakuliah_id = m.id
      left join progres_mk r on r.matakuliah_id = m.id
      where m.aktif or w.matakuliah_id is not null or r.matakuliah_id is not null
    )
  ) into hasil;

  return hasil;
end;
$$;

revoke all on function public.statistik_platform() from public, anon;
grant execute on function public.statistik_platform() to authenticated;
