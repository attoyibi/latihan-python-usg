#!/usr/bin/env python3
"""Ujian esai yang soalnya disimpan di server (exam.json bertanda "soalDiServer"; migrasi 0018).

Sumber (diabaikan git): kunci/ujian/<mk>/<id>.sumber.json = { kasus, questions: [{id,title,topic,prompt,need,keyPoints,sample}] }
Hasil (juga di kunci/, diabaikan git):
  kunci/ujian/<mk>/<id>.soal.json     soal dan kasus (dibaca server uji lokal)
  kunci/ujian/<mk>/<id>.json          poin kunci
  kunci/ujian/<mk>/<id>.contoh.json   contoh jawaban untuk dosen
  kunci/ujian_esai_<mk>_<id>.sql      tempel di Supabase SQL Editor (setelah migrasi 0018)
Tidak ada yang ditulis ke site/: soal tidak boleh terbit.
Pakai (dari akar repo):  python tools/ujian/buat_esai.py konsep-sistem-informasi uas
"""
import json
import pathlib
import sys

AKAR = pathlib.Path(__file__).resolve().parents[2]


def sql_teks(s):
    return "'" + s.replace("'", "''") + "'"


def main(mk, uid):
    folder = AKAR / "kunci" / "ujian" / mk
    s = json.loads((folder / f"{uid}.sumber.json").read_text(encoding="utf8"))
    soal = {"kasus": s["kasus"], "questions": [{k: q[k] for k in ("id", "title", "topic", "prompt", "need")} for q in s["questions"]]}
    kunci = {"tasks": {}, "theory": {q["id"]: {"keyPoints": q["keyPoints"]} for q in s["questions"]}}
    contoh = {"code": {}, "theory": {q["id"]: q["sample"] for q in s["questions"]}, "changes": {}}
    sql = ["-- Dibuat oleh tools/ujian/buat_esai.py. RAHASIA: jangan dimasukkan ke repositori."]
    for nama, akhiran, isi in (("ujian_soal", ".soal", soal), ("ujian_kunci", "", kunci), ("ujian_contoh", ".contoh", contoh)):
        teks = json.dumps(isi, ensure_ascii=False)
        (folder / f"{uid}{akhiran}.json").write_text(teks + "\n", encoding="utf8")
        sql.append(f"insert into public.{nama} (matakuliah_id, ujian_id, isi) values ({sql_teks(mk)}, {sql_teks(uid)}, {sql_teks(teks)}::jsonb)\n"
                   "on conflict (matakuliah_id, ujian_id) do update set isi = excluded.isi, diperbarui_pada = now();")
    keluar = AKAR / "kunci" / f"ujian_esai_{mk}_{uid}.sql"
    keluar.write_text("\n".join(sql) + "\n", encoding="utf8")
    print(f"ditulis: {keluar} ({len(soal['questions'])} soal)")


if __name__ == "__main__":
    main(*sys.argv[1:3])
