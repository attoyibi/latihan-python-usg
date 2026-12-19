-- Soal ujian yang disimpan di server, supaya tidak bisa dibaca dari situs atau repositori sebelum ujian dimulai.
-- Dipakai ujian yang exam.json-nya bertanda "soalDiServer": true. Poin kunci tetap di ujian_kunci.
--
-- isi = { "kasus": [paragraf], "questions": [{ id, title, topic, prompt: [paragraf], need }] }
--
-- Tabel tidak bisa dibaca lewat API oleh siapa pun. Fungsi ujian_soal memberikannya hanya kepada instruktur, atau kepada
-- peserta yang sudah punya sesi ujian itu (sesi hanya dibuat ujian_mulai saat jadwalnya buka). Migrasi ini hanya menambah.
create table if not exists public.ujian_soal (
  matakuliah_id text not null references public.matakuliah (id) on update cascade on delete cascade,
  ujian_id text not null check (ujian_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(ujian_id) <= 40),
  isi jsonb not null check (octet_length(isi::text) <= 500000),
  diperbarui_pada timestamptz not null default now(),
  primary key (matakuliah_id, ujian_id)
);
revoke all on public.ujian_soal from anon, authenticated;
alter table public.ujian_soal enable row level security;

create or replace function public.ujian_soal(p_mk text, p_ujian text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  k jsonb;
begin
  if auth.uid() is null then raise exception 'harus masuk dulu' using errcode = '42501'; end if;
  if not public.is_instruktur() and not exists (select 1 from public.ujian_sesi where user_id = auth.uid() and matakuliah_id = p_mk and ujian_id = p_ujian) then
    raise exception 'soal baru bisa dibaca setelah ujian dimulai' using errcode = '42501';
  end if;
  select isi into k from public.ujian_soal where matakuliah_id = p_mk and ujian_id = p_ujian;
  if k is null then raise exception 'soal ujian belum dipasang oleh pengajar' using errcode = 'P0001'; end if;
  return k;
end;
$$;

revoke all on function public.ujian_soal(text, text) from public, anon;
grant execute on function public.ujian_soal(text, text) to authenticated;
