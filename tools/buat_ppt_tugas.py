"""Membuat tugas-besar.pptx tiap mata kuliah dari tugas-besar.json (perlu python-pptx).

Pakai: python tools/buat_ppt_tugas.py
"""
import json, pathlib

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR
from pptx.util import Inches, Pt

AKAR = pathlib.Path(__file__).resolve().parents[1] / "site" / "data" / "kuliah"
SITUS = "https://latihan-usg.vercel.app/#k/{}/tugas-besar"
# (warna utama gelap, warna lembut kartu, aksen)
TEMA = {
    "algoritma-python": ("1E2761", "E8EDFB", "F2A900"),
    "pbo-java": ("5B2245", "F6EAF1", "E07A5F"),
    "konsep-sistem-informasi": ("0B4F4A", "E3F2F0", "F4A261"),
}
PUTIH, TEKS, REDUP = "FFFFFF", "1F2430", "545B6B"


def rgb(x):
    return RGBColor.from_string(x)


def teks(slide, x, y, w, h, isi, ukuran=16, warna=TEKS, tebal=False, huruf="Calibri", jarak=6, tengah=False):
    """isi: teks, atau daftar teks / (teks, dict gaya) sebagai paragraf."""
    tf = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)).text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    if tengah:
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    for i, p in enumerate(isi if isinstance(isi, list) else [isi]):
        s, g = p if isinstance(p, tuple) else (p, {})
        par = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        par.space_after = Pt(g.get("jarak", jarak))
        r = par.add_run()
        r.text = s
        r.font.size = Pt(g.get("ukuran", ukuran))
        r.font.bold = g.get("tebal", tebal)
        r.font.name = g.get("huruf", huruf)
        r.font.color.rgb = rgb(g.get("warna", warna))


def kotak(slide, x, y, w, h, warna, bentuk=MSO_SHAPE.ROUNDED_RECTANGLE):
    s = slide.shapes.add_shape(bentuk, Inches(x), Inches(y), Inches(w), Inches(h))
    s.fill.solid()
    s.fill.fore_color.rgb = rgb(warna)
    s.line.fill.background()
    s.shadow.inherit = False
    if bentuk == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = 0.06
    return s


def bulat(slide, x, y, isi, warna, warna_teks=PUTIH, d=0.6):
    s = kotak(slide, x, y, d, d, warna, MSO_SHAPE.OVAL)
    tf = s.text_frame
    tf.margin_left = tf.margin_right = 0
    tf.text = isi
    p = tf.paragraphs[0]
    p.alignment = 2  # tengah
    p.runs[0].font.size = Pt(18)
    p.runs[0].font.bold = True
    p.runs[0].font.color.rgb = rgb(warna_teks)


def buat(mk, d):
    gelap, lembut, aksen = TEMA[mk]
    pres = Presentation()
    pres.slide_width, pres.slide_height = Inches(13.333), Inches(7.5)

    def slide(judul, latar=PUTIH):
        s = pres.slides.add_slide(pres.slide_layouts[5])  # judul saja
        s.background.fill.solid()
        s.background.fill.fore_color.rgb = rgb(latar)
        t = s.shapes.title
        t.left, t.top, t.width, t.height = Inches(0.7), Inches(0.45), Inches(11.9), Inches(0.9)
        t.text = judul
        tf = t.text_frame
        tf.margin_left = tf.margin_right = 0
        p = tf.paragraphs[0]
        p.alignment = 1  # kiri
        f = p.runs[0].font
        f.size, f.bold, f.name = Pt(36), True, "Cambria"
        f.color.rgb = rgb(PUTIH if latar == gelap else gelap)
        return s

    def baris_bernomor(s, butir, y, tinggi, label=None, x=0.7, lebar=11.9):
        for i, b in enumerate(butir):
            yy = y + i * (tinggi + 0.18)
            kotak(s, x, yy, lebar, tinggi, lembut)
            bulat(s, x + 0.25, yy + (tinggi - 0.55) / 2, label[i] if label else str(i + 1), gelap, d=0.55)
            teks(s, x + 1.05, yy, lebar - 1.3, tinggi, b, 20, tengah=True)

    # 1. judul
    s = slide("Tugas Besar", gelap)
    teks(s, 0.7, 1.55, 11.9, 0.5, d["mataKuliah"], 24, aksen, True)
    teks(s, 0.7, 2.6, 10.5, 1.7, d["judul"], 40, PUTIH, True, "Cambria")
    teks(s, 0.7, 4.5, 10.5, 0.9, d["ringkas"], 20, "D9DEEA")
    kotak(s, 0.7, 5.8, 7.4, 0.85, PUTIH)
    teks(s, 1.0, 5.8, 7.0, 0.85, "Tenggat: " + d["tenggat"], 20, gelap, True, tengah=True)

    # 2. tim
    s = slide("Aturan tim")
    baris_bernomor(s, d["tim"], 1.7, 1.0)

    # 3. pilihan
    s = slide(d["labelPilihan"])
    lebar = 3.77
    for i, p in enumerate(d["pilihan"]):
        x = 0.7 + i * (lebar + 0.295)
        kotak(s, x, 1.65, lebar, 5.25, lembut)
        teks(s, x + 0.3, 1.9, lebar - 0.6, 0.45, p["nama"], 22, gelap, True)
        teks(s, x + 0.3, 2.42, lebar - 0.6, 0.6, p["cocok"], 16, REDUP)
        teks(s, x + 0.3, 3.3, lebar - 0.6, 2.2, p["buat"], 18)
        if p.get("nilaiMaks"):
            teks(s, x + 0.3, 5.55, lebar - 0.6, 0.85, str(p["nilaiMaks"]), 48, gelap, True, "Cambria")
            teks(s, x + 0.3, 6.45, lebar - 0.6, 0.3, "nilai maksimal", 12, REDUP)

    # 4. yang dikumpulkan
    s = slide("Yang dikumpulkan")
    for i, p in enumerate(d["pilihan"]):
        x = 0.7 + i * (lebar + 0.295)
        kotak(s, x, 1.65, lebar, 2.55, lembut)
        teks(s, x + 0.3, 1.85, lebar - 0.6, 0.4, p["nama"], 18, gelap, True)
        teks(s, x + 0.3, 2.4, lebar - 0.6, 1.7, ["• " + k for k in p["kumpul"]], 16, jarak=2)
    teks(s, 0.7, 4.5, 11.9, 0.4, "Isi laporan, sama untuk semua", 20, gelap, True)
    for i, b in enumerate(d["isiLaporan"]):
        x, y = 0.7 + (i % 2) * 6.05, 5.1 + (i // 2) * 0.9
        bulat(s, x, y, str(i + 1), gelap, d=0.55)
        teks(s, x + 0.75, y - 0.05, 5.0, 0.68, b, 16, tengah=True)

    # 5. jadwal
    s = slide("Jadwal pengerjaan")
    n = len(d["jadwal"])
    w = (11.9 - 0.3 * (n - 1)) / n
    for i, j in enumerate(d["jadwal"]):
        x = 0.7 + i * (w + 0.3)
        bulat(s, x, 1.85, str(i + 1), aksen, TEKS, d=0.7)
        kotak(s, x, 2.8, w, 2.5, lembut)
        teks(s, x + 0.3, 3.05, w - 0.6, 0.7, j["kapan"], 20, gelap, True)
        teks(s, x + 0.3, 3.85, w - 0.6, 1.3, j["apa"], 19)
    if d.get("catatan"):
        teks(s, 0.7, 5.75, 11.9, 0.9, d["catatan"], 16, REDUP)

    # 6. penilaian
    s = slide("Cara penilaian")
    for i, p in enumerate(d["penilaian"]):
        y = 1.65 + i * 1.45
        kotak(s, 0.7, y, 11.9, 1.25, lembut)
        teks(s, 1.0, y, 1.9, 1.25, f'{p["bobot"]}%', 40, gelap, True, "Cambria", tengah=True)
        teks(s, 3.1, y, 9.2, 1.25, [(p["aspek"], {"tebal": True, "ukuran": 20}), p["uraian"]], 16, tengah=True, jarak=2)
    if d.get("kaitan"):
        teks(s, 0.7, 6.15, 11.9, 0.8, d["kaitan"], 16, REDUP)

    # 7. aturan AI
    s = slide("Aturan AI dan tanya jawab")
    baris_bernomor(s, d["aturan"], 1.7, 1.0)

    # 8. pengumpulan
    s = slide("Cara mengumpulkan", gelap)
    for i, b in enumerate(["Unggah berkasmu ke Google Drive dan buka aksesnya lewat tautan.",
                           "Kirim tautan itu lewat formulir pengumpulan dari dosen.",
                           "Paling lambat " + d["tenggat"] + "."]):
        bulat(s, 0.7, 1.9 + i * 0.95, str(i + 1), aksen, TEKS)
        teks(s, 1.55, 1.9 + i * 0.95, 11.0, 0.6, b, 22, PUTIH, tengah=True)
    teks(s, 0.7, 5.3, 11.9, 0.4, "Ketentuan lengkap, bisa dibuka tanpa masuk:", 16, "D9DEEA")
    teks(s, 0.7, 5.8, 11.9, 0.5, SITUS.format(mk), 22, aksen, True)

    pres.save(AKAR / mk / "tugas-besar.pptx")


for mk in TEMA:
    buat(mk, json.loads((AKAR / mk / "tugas-besar.json").read_text(encoding="utf-8")))
    print("dibuat", mk)
