-- 0017_ujian_remidi.sql
-- Remidi dan susulan per peserta. Cara pakai: Supabase > SQL Editor > tempel > Run. Sesudah 0010 sampai 0014.
-- Aman dijalankan ulang. Hanya MENAMBAH dua tabel dan satu fungsi, serta memperbarui ujian_jadwal_saya; data lama tidak diubah.
--
-- Ujian remidi adalah ujian terpisah ber-id '<asal>-remidi' (mis. uts-remidi), supaya jawaban dan nilai pertama utuh.
-- Ujian itu TIDAK memakai jadwal kelas: hanya peserta yang ada di ujian_remidi yang bisa memulainya, dalam waktunya sendiri.
--   * ujian_atur    batas lulus per ujian asal, dan apakah nilai remidi dibatasi sebesar batas lulus.
--   * ujian_remidi  peserta yang dibuka remidi atau susulannya, beserta nilai akhir yang ditetapkan dosen (bila ada).

create table if not exists public.ujian_atur (
  matakuliah_id text not null references public.matakuliah (id) on update cascade on delete cascade,
  ujian_id text not null check (ujian_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(ujian_id) <= 40),
  batas_lulus integer not null check (batas_lulus between 0 and 100),
  batasi boolean not null default true,
  diperbarui_pada timestamptz not null default now(),
  primary key (matakuliah_id, ujian_id)
);

create table if not exists public.ujian_remidi (
  matakuliah_id text not null references public.matakuliah (id) on update cascade on delete cascade,
  ujian_id text not null check (ujian_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(ujian_id) <= 40),
  user_id uuid not null references public.profiles (id) on delete cascade,
  jenis text not null check (jenis in ('remidi', 'susulan')),
  buka timestamptz not null,
  tutup timestamptz not null,
  nilai_akhir integer check (nilai_akhir is null or nilai_akhir between 0 and 100),
  catatan text check (catatan is null or char_length(catatan) <= 500),
  diperbarui_pada timestamptz not null default now(),
  primary key (matakuliah_id, ujian_id, user_id),
  check (tutup > buka)
);

revoke all on public.ujian_atur, public.ujian_remidi from anon, authenticated;
grant select, insert, update, delete on public.ujian_atur, public.ujian_remidi to authenticated;
alter table public.ujian_atur enable row level security;
alter table public.ujian_remidi enable row level security;
drop policy if exists ujian_atur_dosen on public.ujian_atur;
create policy ujian_atur_dosen on public.ujian_atur for all to authenticated
  using (public.is_instruktur()) with check (public.is_instruktur());
drop policy if exists ujian_remidi_dosen on public.ujian_remidi;
create policy ujian_remidi_dosen on public.ujian_remidi for all to authenticated
  using (public.is_instruktur()) with check (public.is_instruktur());

drop trigger if exists ujian_atur_sentuh on public.ujian_atur;
create trigger ujian_atur_sentuh before insert or update on public.ujian_atur for each row execute function public.ujian_sentuh();
drop trigger if exists ujian_remidi_sentuh on public.ujian_remidi;
create trigger ujian_remidi_sentuh before insert or update on public.ujian_remidi for each row execute function public.ujian_sentuh();

-- Jadwal yang berlaku untuk peserta ini. Ujian '-remidi': barisnya sendiri di ujian_remidi (bila tidak ada = tertutup).
-- Ujian lain: seperti semula (kelasnya sendiri lebih dulu, lalu '*'). ujian_status dan ujian_mulai memakai fungsi ini.
create or replace function public.ujian_jadwal_saya(p_mk text, p_ujian text)
returns public.ujian_jadwal
language sql stable security definer set search_path = public as $$
  select r.matakuliah_id, p_ujian, '*'::text, r.buka, r.tutup, null::integer, false, r.diperbarui_pada
    from public.ujian_remidi r
   where p_ujian like '%-remidi' and r.matakuliah_id = p_mk and r.ujian_id = regexp_replace(p_ujian, '-remidi$', '') and r.user_id = auth.uid()
  union all
  (select j.* from public.ujian_jadwal j
    where p_ujian not like '%-remidi' and j.matakuliah_id = p_mk and j.ujian_id = p_ujian
      and (j.kelas = '*' or j.kelas = (select p.kelas from public.profiles p where p.id = auth.uid())
           or j.kelas = (select p.rombel from public.profiles p where p.id = auth.uid()))
    order by (j.kelas = '*'), j.buka desc
    limit 1);
$$;

-- Daftar remidi/susulan milik saya (untuk tombol di halaman mata kuliah). Nilai dan catatan dosen tidak ikut.
create or replace function public.ujian_remidi_saya(p_mk text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('ujian_id', ujian_id, 'jenis', jenis, 'buka', buka, 'tutup', tutup, 'sekarang', now())), '[]'::jsonb)
  from public.ujian_remidi where matakuliah_id = p_mk and user_id = auth.uid();
$$;
revoke all on function public.ujian_jadwal_saya(text, text), public.ujian_remidi_saya(text) from public, anon;
grant execute on function public.ujian_remidi_saya(text) to authenticated;
