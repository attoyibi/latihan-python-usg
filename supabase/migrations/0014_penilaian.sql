-- 0014_penilaian.sql
-- Penilaian ujian dan penerbitan hasil kepada peserta.
-- Cara pakai: Supabase > SQL Editor > New query > tempel seluruh isi berkas ini > Run. Sesudah 0010 sampai 0013.
-- Aman dijalankan ulang. Hanya MENAMBAH tabel, fungsi, dan pemicu; data yang sudah ada tidak diubah.
--
-- Aturan utama: hasil TERSEMBUNYI secara bawaan. Peserta tidak punya hak membaca tabel apa pun di bawah ini. Satu-satunya
-- jalan peserta adalah fungsi ujian_hasil_daftar dan ujian_hasil_saya, yang hanya mengembalikan miliknya sendiri, hanya kolom
-- "tampil", hanya bila nilainya sudah disetujui dosen DAN diterbitkan (untuk kelasnya saat ujian, atau untuk dirinya).
--   * ujian_nilai           satu baris per peserta per ujian: nilai AI, koreksi dosen, dan salinan yang boleh dilihat peserta.
--   * ujian_terbit          keputusan terbit: per kelas, atau per peserta (mengalahkan aturan kelas: terbit atau ditahan).
--   * ujian_analisis_kelas  analisis satu ujian secara keseluruhan (hanya instruktur).
--   * ujian_analisis        analisis jawaban per peserta (hanya instruktur). Menggantikan kolom ujian_sesi.analisis, yang
--                           ternyata bisa dibaca peserta untuk barisnya sendiri.

-- ---------- tabel ----------
create table if not exists public.ujian_nilai (
  user_id uuid not null references public.profiles (id) on delete cascade,
  matakuliah_id text not null references public.matakuliah (id) on update cascade on delete cascade,
  ujian_id text not null check (ujian_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(ujian_id) <= 40),
  ai jsonb not null default '{}'::jsonb check (octet_length(ai::text) <= 200000),
  dosen jsonb not null default '{}'::jsonb check (octet_length(dosen::text) <= 200000),
  tampil jsonb check (tampil is null or octet_length(tampil::text) <= 400000),
  status text not null default 'draf' check (status in ('draf', 'disetujui')),
  disetujui_pada timestamptz,
  dibaca_pada timestamptz,
  diperbarui_pada timestamptz not null default now(),
  primary key (user_id, matakuliah_id, ujian_id)
);
create index if not exists ujian_nilai_ujian_idx on public.ujian_nilai (matakuliah_id, ujian_id);

create table if not exists public.ujian_terbit (
  matakuliah_id text not null references public.matakuliah (id) on update cascade on delete cascade,
  ujian_id text not null check (ujian_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(ujian_id) <= 40),
  jenis text not null check (jenis in ('kelas', 'peserta')),
  sasaran text not null check (char_length(sasaran) between 1 and 60),
  terbit boolean not null default true,
  diperbarui_pada timestamptz not null default now(),
  primary key (matakuliah_id, ujian_id, jenis, sasaran)
);

create table if not exists public.ujian_analisis_kelas (
  matakuliah_id text not null references public.matakuliah (id) on update cascade on delete cascade,
  ujian_id text not null check (ujian_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(ujian_id) <= 40),
  isi jsonb not null check (octet_length(isi::text) <= 100000),
  diperbarui_pada timestamptz not null default now(),
  primary key (matakuliah_id, ujian_id)
);

create table if not exists public.ujian_analisis (
  user_id uuid not null references public.profiles (id) on delete cascade,
  matakuliah_id text not null references public.matakuliah (id) on update cascade on delete cascade,
  ujian_id text not null check (ujian_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(ujian_id) <= 40),
  isi jsonb not null default '{}'::jsonb check (octet_length(isi::text) <= 300000),
  diperbarui_pada timestamptz not null default now(),
  primary key (user_id, matakuliah_id, ujian_id)
);

-- ---------- hak akses: hanya instruktur ----------
revoke all on public.ujian_nilai, public.ujian_terbit, public.ujian_analisis_kelas, public.ujian_analisis from anon, authenticated;
grant select, insert, update, delete on public.ujian_nilai, public.ujian_terbit, public.ujian_analisis_kelas, public.ujian_analisis to authenticated;

alter table public.ujian_nilai enable row level security;
alter table public.ujian_terbit enable row level security;
alter table public.ujian_analisis_kelas enable row level security;
alter table public.ujian_analisis enable row level security;

drop policy if exists ujian_nilai_dosen on public.ujian_nilai;
create policy ujian_nilai_dosen on public.ujian_nilai for all to authenticated
  using (public.is_instruktur()) with check (public.is_instruktur());
drop policy if exists ujian_terbit_dosen on public.ujian_terbit;
create policy ujian_terbit_dosen on public.ujian_terbit for all to authenticated
  using (public.is_instruktur()) with check (public.is_instruktur());
drop policy if exists ujian_analisis_kelas_dosen on public.ujian_analisis_kelas;
create policy ujian_analisis_kelas_dosen on public.ujian_analisis_kelas for all to authenticated
  using (public.is_instruktur()) with check (public.is_instruktur());
drop policy if exists ujian_analisis_dosen on public.ujian_analisis;
create policy ujian_analisis_dosen on public.ujian_analisis for all to authenticated
  using (public.is_instruktur()) with check (public.is_instruktur());

-- ---------- pemeliharaan otomatis ----------
drop trigger if exists ujian_terbit_sentuh on public.ujian_terbit;
create trigger ujian_terbit_sentuh before insert or update on public.ujian_terbit for each row execute function public.ujian_sentuh();
drop trigger if exists ujian_analisis_kelas_sentuh on public.ujian_analisis_kelas;
create trigger ujian_analisis_kelas_sentuh before insert or update on public.ujian_analisis_kelas for each row execute function public.ujian_sentuh();
drop trigger if exists ujian_analisis_sentuh on public.ujian_analisis;
create trigger ujian_analisis_sentuh before insert or update on public.ujian_analisis for each row execute function public.ujian_sentuh();

-- Waktu persetujuan dari jam server; bila isi yang dilihat peserta berubah, pemberitahuannya menjadi "belum dibaca" lagi.
create or replace function public.ujian_nilai_jaga()
returns trigger language plpgsql set search_path = public as $$
begin
  new.diperbarui_pada := now();
  if tg_op = 'INSERT' then
    new.dibaca_pada := null;
    new.disetujui_pada := case when new.status = 'disetujui' then now() end;
    return new;
  end if;
  if new.status <> 'disetujui' then
    new.disetujui_pada := null;
  elsif old.status <> 'disetujui' or new.tampil is distinct from old.tampil then
    new.disetujui_pada := now();
  else
    new.disetujui_pada := old.disetujui_pada;
  end if;
  if new.tampil is distinct from old.tampil then new.dibaca_pada := null; end if;
  return new;
end;
$$;
drop trigger if exists ujian_nilai_jaga on public.ujian_nilai;
create trigger ujian_nilai_jaga before insert or update on public.ujian_nilai for each row execute function public.ujian_nilai_jaga();

-- Sesi dihapus (peserta diizinkan mengulang): nilai dan analisis lama ikut hilang, supaya tidak tampil untuk pengerjaan baru.
create or replace function public.ujian_sesi_bersihkan_nilai()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.ujian_nilai where user_id = old.user_id and matakuliah_id = old.matakuliah_id and ujian_id = old.ujian_id;
  delete from public.ujian_analisis where user_id = old.user_id and matakuliah_id = old.matakuliah_id and ujian_id = old.ujian_id;
  return old;
end;
$$;
drop trigger if exists ujian_sesi_bersihkan_nilai on public.ujian_sesi;
create trigger ujian_sesi_bersihkan_nilai after delete on public.ujian_sesi for each row execute function public.ujian_sesi_bersihkan_nilai();

-- ---------- fungsi ----------
-- Aturan terbit. Keputusan per peserta mengalahkan kelas. Kelas yang dipakai adalah kelas yang TERCATAT SAAT UJIAN
-- (ujian_sesi.kelas, tidak bisa diubah peserta), bukan kelas di profil yang bisa disunting kapan saja.
create or replace function public.ujian_boleh_lihat(p_user uuid, p_mk text, p_ujian text)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select t.terbit from public.ujian_terbit t
      where t.matakuliah_id = p_mk and t.ujian_id = p_ujian and t.jenis = 'peserta' and t.sasaran = p_user::text),
    (select t.terbit from public.ujian_terbit t
      join public.ujian_sesi s on s.matakuliah_id = t.matakuliah_id and s.ujian_id = t.ujian_id and s.kelas = t.sasaran
      where s.user_id = p_user and t.matakuliah_id = p_mk and t.ujian_id = p_ujian and t.jenis = 'kelas'),
    false);
$$;

-- Daftar hasil milik saya yang sudah terbit (untuk pemberitahuan dan tombol di halaman ujian).
create or replace function public.ujian_hasil_daftar()
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'matakuliah_id', n.matakuliah_id, 'ujian_id', n.ujian_id, 'judul', n.tampil ->> 'judul',
      'disetujui_pada', n.disetujui_pada, 'dibaca', n.dibaca_pada is not null
    ) order by n.disetujui_pada desc), '[]'::jsonb)
  from public.ujian_nilai n
  where n.user_id = auth.uid() and n.status = 'disetujui' and n.tampil is not null
    and public.ujian_boleh_lihat(n.user_id, n.matakuliah_id, n.ujian_id);
$$;

-- Hasil satu ujian milik saya. NULL bila belum terbit. Membukanya menandai pemberitahuan sudah dibaca.
create or replace function public.ujian_hasil_saya(p_mk text, p_ujian text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  n public.ujian_nilai;
begin
  if auth.uid() is null then raise exception 'harus masuk dulu' using errcode = '42501'; end if;
  select * into n from public.ujian_nilai where user_id = auth.uid() and matakuliah_id = p_mk and ujian_id = p_ujian;
  if n.user_id is null or n.status <> 'disetujui' or n.tampil is null or not public.ujian_boleh_lihat(n.user_id, p_mk, p_ujian) then
    return null;
  end if;
  if n.dibaca_pada is null then
    update public.ujian_nilai set dibaca_pada = now() where user_id = n.user_id and matakuliah_id = p_mk and ujian_id = p_ujian;
  end if;
  return jsonb_build_object('hasil', n.tampil, 'disetujui_pada', n.disetujui_pada);
end;
$$;

-- Kunci ujian untuk instruktur: dipakai dashboard untuk menjalankan ulang tes dan menyusun berkas penilaian.
-- (Instruktur sudah bisa memperolehnya dengan mencoba ujian sendiri; fungsi ini hanya memudahkan.)
create or replace function public.ujian_kunci_dosen(p_mk text, p_ujian text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_instruktur() then raise exception 'hanya instruktur' using errcode = '42501'; end if;
  return (select isi from public.ujian_kunci where matakuliah_id = p_mk and ujian_id = p_ujian);
end;
$$;

-- Analisis per peserta kini disimpan di tabel khusus instruktur (kolom lama ujian_sesi.analisis tidak ditulis lagi).
create or replace function public.ujian_analisis_simpan(p_mk text, p_ujian text, p_user uuid, p_analisis jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_instruktur() then raise exception 'hanya instruktur' using errcode = '42501'; end if;
  if not exists (select 1 from public.ujian_sesi where user_id = p_user and matakuliah_id = p_mk and ujian_id = p_ujian) then
    raise exception 'sesi peserta tidak ditemukan' using errcode = 'P0002';
  end if;
  insert into public.ujian_analisis (user_id, matakuliah_id, ujian_id, isi)
  values (p_user, p_mk, p_ujian, coalesce(p_analisis, '{}'::jsonb))
  on conflict (user_id, matakuliah_id, ujian_id) do update set isi = excluded.isi;
end;
$$;

revoke all on function public.ujian_boleh_lihat(uuid, text, text), public.ujian_nilai_jaga(), public.ujian_sesi_bersihkan_nilai() from public, anon, authenticated;
revoke all on function public.ujian_hasil_daftar(), public.ujian_hasil_saya(text, text), public.ujian_kunci_dosen(text, text),
  public.ujian_analisis_simpan(text, text, uuid, jsonb) from public, anon;
grant execute on function public.ujian_hasil_daftar(), public.ujian_hasil_saya(text, text), public.ujian_kunci_dosen(text, text),
  public.ujian_analisis_simpan(text, text, uuid, jsonb) to authenticated;
