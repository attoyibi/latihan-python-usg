// Jadwal mingguan: sistem menentukan minggu yang sedang berjalan dan bab yang dibuka peserta.
// Data: data/kuliah/<mk>/jadwal.json {"mulai": "2026-09-21", "minggu": [{"minggu": 1, "topik": "...", "jenis"?: "uts"|"uas", "mulai"?: "..."}]}
// "mulai" = hari Senin minggu pertama. Bila satu minggu digeser (libur), isi "mulai" pada minggu itu; minggu sesudahnya ikut.
// Bab tiap minggu diambil dari kolom "rps" di materi.json. Bagian atas berkas ini fungsi murni (diuji tools/uji_jadwal.mjs).
import { h } from "./dom.js";

const HARI = 86400000;
const keHari = (teks) => {
  const [y, m, d] = teks.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / HARI;
};
// Tanggal setempat peserta (bukan UTC), supaya pergantian minggu terjadi pada tengah malam di tempatnya.
const hariIni = (waktu) => Date.UTC(waktu.getFullYear(), waktu.getMonth(), waktu.getDate()) / HARI;

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const tgl = (hari) => {
  const d = new Date(hari * HARI);
  return d.getUTCDate() + " " + BULAN[d.getUTCMonth()];
};
export const rentang = (w) => tgl(w.awal) + " – " + tgl(w.akhir) + " " + new Date(w.akhir * HARI).getUTCFullYear();

/** Semua minggu beserta tanggal dan babnya. */
export function susunMinggu(jadwal, materi) {
  let awal = keHari(jadwal.mulai) - 7;
  const daftar = jadwal.minggu.map((w) => {
    awal = w.mulai ? keHari(w.mulai) : awal + 7;
    const pada = (sifat) => materi.filter((m) => m.rps && m.rps.sifat === sifat && m.rps.minggu.includes(w.minggu));
    const utama = pada("utama");
    const pendukung = pada("pendukung");
    // Minggu yang hanya punya bacaan pendukung: bacaan itulah yang dikerjakan.
    return Object.assign({}, w, { awal, utama: utama.length ? utama : pendukung, pendukung: utama.length ? pendukung : [], hanyaPendukung: !utama.length && pendukung.length > 0 });
  });
  daftar.forEach((w, i) => (w.akhir = i + 1 < daftar.length ? daftar[i + 1].awal - 1 : w.awal + 6));
  return daftar;
}

/** { status: "sebelum" | "berjalan" | "selesai", indeks } */
export function mingguBerjalan(daftar, waktu) {
  const t = hariIni(waktu);
  if (t < daftar[0].awal) return { status: "sebelum", indeks: 0 };
  if (t > daftar[daftar.length - 1].akhir) return { status: "selesai", indeks: daftar.length - 1 };
  let i = 0;
  while (i + 1 < daftar.length && daftar[i + 1].awal <= t) i++;
  return { status: "berjalan", indeks: i };
}

/** Minggu sesudah `indeks` yang punya bahan untuk disiapkan, tanpa melompati ujian. */
export function mingguDisiapkan(daftar, indeks) {
  const w = daftar[indeks + 1];
  return w && w.utama.length ? w : null;
}

/** Kelompok untuk daftar samping: tiap bab muncul sekali, pada minggu pertamanya. */
export function kelompokBab(daftar, materi) {
  const sudah = new Set();
  const kelompok = [];
  for (const sifat of ["utama", "pendukung"]) {
    for (const w of daftar) {
      for (const m of materi) {
        if (sudah.has(m.bab) || !m.rps || m.rps.sifat !== sifat || !m.rps.minggu.includes(w.minggu)) continue;
        if (sifat === "pendukung" && materi.some((x) => x.bab === m.bab && x.rps.sifat === "utama")) continue;
        sudah.add(m.bab);
        let k = kelompok.find((x) => x.minggu === w.minggu);
        if (!k) kelompok.push((k = { minggu: w.minggu, bab: [] }));
        k.bab.push(m);
      }
    }
  }
  kelompok.sort((a, b) => a.minggu - b.minggu);
  const lain = materi.filter((m) => !sudah.has(m.bab));
  if (lain.length) kelompok.push({ minggu: null, bab: lain });
  return kelompok;
}

// ---------- tampilan ----------

const NAMA_UJIAN = { uts: "Ujian Tengah Semester (UTS)", uas: "Ujian Akhir Semester (UAS)" };

/**
 * Halaman mata kuliah menurut minggu.
 * c: { daftar, sekarang: Date, status(bab) -> {kode, teks}, lembar(m) -> {terisi, total},
 *      tautanBab(bab), tautanMateri(bab), bukaLembar(bab), lain: [bab di luar jadwal] }
 */
export function berandaMingguan(c) {
  const { status: posisi, indeks } = mingguBerjalan(c.daftar, c.sekarang);
  const ini = c.daftar[indeks];

  const langkah = (nomor, kapan, judul, keterangan, tombol, selesai) =>
    h(
      "li",
      { class: "mg-langkah" + (selesai ? " selesai" : "") },
      h("span", { class: "mg-no", "aria-hidden": "true" }, selesai ? "✓" : String(nomor)),
      h("small", {}, kapan),
      h("strong", {}, judul),
      h("span", { class: "muted" }, keterangan),
      tombol
    );

  const kartuBab = (m) => {
    const s = c.status(m.bab);
    const l = c.lembar(m);
    const soalSelesai = s.kode === "selesai";
    const lembarSelesai = l.total > 0 && l.terisi === l.total;
    return h(
      "div",
      { class: "mg-bab" },
      h("h4", {}, h("a", { href: c.tautanBab(m.bab) }, "Bab " + m.bab + ": " + m.judul)),
      h(
        "ol",
        { class: "mg-alur" },
        langkah(1, "Sebelum kelas", "Kerjakan soal", s.teks, h("a", { class: "btn btn-sm" + (soalSelesai ? "" : " btn-primary"), href: c.tautanBab(m.bab) }, soalSelesai ? "Lihat lagi" : "Kerjakan soal"), soalSelesai),
        langkah(2, "Saat kelas", "Ikuti materi", "Slide bergambar dan simulasi", h("a", { class: "btn btn-sm", href: c.tautanMateri(m.bab) }, "Buka materi"), false),
        langkah(
          3,
          "Saat atau sesudah kelas",
          "Isi lembar kerja",
          l.terisi + " dari " + l.total + " bagian terisi",
          h("a", { class: "btn btn-sm" + (soalSelesai && !lembarSelesai ? " btn-primary" : ""), href: c.tautanBab(m.bab), onclick: () => c.bukaLembar(m.bab) }, "Buka lembar kerja"),
          lembarSelesai
        )
      )
    );
  };

  const isiMinggu = (w) => {
    if (w.jenis) return h("p", { class: "mg-kosong" }, NAMA_UJIAN[w.jenis] + ". Ikuti jadwal dan tata tertib dari dosen.");
    if (!w.utama.length) return h("p", { class: "mg-kosong" }, "Materi minggu ini belum tersedia di situs. Ikuti arahan dosen pengampu.");
    return h("div", {}, w.utama.map(kartuBab));
  };

  const judulAtas = posisi === "sebelum" ? "Perkuliahan belum mulai" : posisi === "selesai" ? "Perkuliahan sudah selesai" : "Minggu ini";
  const utama = h(
    "section",
    { class: "card mg-ini", "aria-label": judulAtas },
    h("p", { class: "mg-label" }, judulAtas),
    h("h3", {}, "Minggu " + ini.minggu + ": " + ini.topik),
    h("p", { class: "muted" }, rentang(ini)),
    posisi === "selesai" ? h("p", { class: "mg-kosong" }, "Semua bab tetap bisa dibuka dari daftar di bawah.") : isiMinggu(ini)
  );

  const depan = posisi === "berjalan" ? mingguDisiapkan(c.daftar, indeks) : null;
  const siapkan = depan
    ? h(
        "section",
        { class: "card mg-depan", "aria-label": "Siapkan untuk minggu depan" },
        h("p", { class: "mg-label dua" }, "Siapkan untuk minggu depan"),
        h("h3", {}, "Minggu " + depan.minggu + ": " + depan.topik),
        h("p", { class: "muted" }, "Mulai " + tgl(depan.awal) + ". Kerjakan soalnya sebelum kelas."),
        h(
          "div",
          { class: "actions" },
          depan.utama.map((m) => {
            const selesai = c.status(m.bab).kode === "selesai";
            return h("a", { class: "btn" + (selesai || ini.utama.length ? "" : " btn-primary"), href: c.tautanBab(m.bab) }, (selesai ? "✓ " : "") + "Soal Bab " + m.bab);
          })
        )
      )
    : null;

  const baris = c.daftar.map((w, i) => {
    const keadaan = posisi === "berjalan" && i === indeks ? "ini" : i < indeks || posisi === "selesai" ? "lewat" : "nanti";
    return h(
      "li",
      { class: "mg-baris " + keadaan, "aria-current": keadaan === "ini" ? "step" : false },
      h("div", { class: "mg-kiri" }, h("strong", {}, "Minggu " + w.minggu), h("span", {}, rentang(w))),
      h(
        "div",
        { class: "mg-tengah" },
        h("strong", {}, w.jenis ? NAMA_UJIAN[w.jenis] : w.topik),
        w.utama.map((m) => {
          const s = c.status(m.bab);
          return h("a", { href: c.tautanBab(m.bab), class: "mg-tautan " + s.kode }, (s.kode === "selesai" ? "✓ " : "") + "Bab " + m.bab + ": " + m.judul);
        }),
        w.pendukung.length ? h("span", { class: "muted" }, "Bacaan pendukung: ", w.pendukung.flatMap((m, j) => [j ? ", " : "", h("a", { href: c.tautanBab(m.bab) }, "Bab " + m.bab)])) : null,
        !w.jenis && !w.utama.length ? h("span", { class: "muted" }, "Belum ada materi di situs.") : null
      ),
      keadaan === "ini" ? h("span", { class: "badge" }, "Minggu ini") : null
    );
  });

  return [
    utama,
    siapkan,
    h("div", { class: "section-title" }, h("h2", {}, "Semua minggu")),
    h("p", { class: "free-note" }, "Ikuti urutan minggu. Minggu yang lewat tetap bisa dibuka untuk mengulang atau menyusul."),
    h("ol", { class: "mg-daftar" }, baris),
    c.lain.length
      ? h("section", { class: "card" }, h("h3", {}, "Bacaan tambahan (di luar jadwal mingguan)"), h("div", { class: "actions" }, c.lain.map((m) => h("a", { class: "btn btn-sm", href: c.tautanBab(m.bab) }, "Bab " + m.bab + ": " + m.judul))))
      : null,
  ].filter(Boolean);
}
