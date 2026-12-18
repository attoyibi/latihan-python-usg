// Tab "Ringkasan" dashboard instruktur: gambaran satu layar dari data yang sudah dimuat tab Progres
// (profiles dan progres). Tidak meminta data tambahan ke database.
import { h } from "./dom.js";
import { SEL, AMBANG_TERSANGKUT, susunRekap } from "./rekap.js";

const HARI = 24 * 60 * 60 * 1000;
export const persen = (bagian, total) => (total ? Math.round((bagian / total) * 100) : 0);
const namaKelas = (p) => [p.prodi, p.angkatan, p.rombel].filter(Boolean).join(" ") || p.kelas || "Tanpa kelas";

/** Hitungan murni dari hasil susunRekap (diuji di tools/uji_ringkasan.mjs). */
export function susunRingkasan(rekap, sekarang = Date.now()) {
  const { baris, perBab, ringkasan } = rekap;
  const sel = { langsung: 0, bantuan: 0, sedang: 0, belum: 0 };
  const kelas = new Map();
  for (const b of baris) {
    for (const c of Object.values(b.sel)) {
      if (c.kode === SEL.SELESAI_LANGSUNG) sel.langsung++;
      else if (c.kode === SEL.SELESAI_BANTUAN) sel.bantuan++;
      else if (c.kode === SEL.SEDANG) sel.sedang++;
      else if (c.kode === SEL.BELUM) sel.belum++;
    }
    const nama = namaKelas(b.peserta);
    const k = kelas.get(nama) || { nama, peserta: 0, selesai: 0 };
    k.peserta++;
    k.selesai += b.selesai;
    kelas.set(nama, k);
  }
  const mandiri = (b) => Object.values(b.sel).filter((c) => c.kode === SEL.SELESAI_LANGSUNG).length;
  return {
    sel,
    total: sel.langsung + sel.bantuan + sel.sedang + sel.belum,
    mulai: ringkasan.jumlahPeserta - ringkasan.belumMulai,
    aktif7: baris.filter((b) => b.terakhir && sekarang - new Date(b.terakhir).getTime() <= 7 * HARI).length,
    kelas: [...kelas.values()]
      .map((k) => ({ ...k, persen: persen(k.selesai, k.peserta * ringkasan.totalBabKode) }))
      .sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    teratas: baris
      .filter((b) => b.selesai > 0)
      .map((b) => ({ peserta: b.peserta, selesai: b.selesai, mandiri: mandiri(b) }))
      .sort((a, b) => b.selesai - a.selesai || b.mandiri - a.mandiri || (a.peserta.nama || "").localeCompare(b.peserta.nama || "", "id"))
      .slice(0, 5),
    // Bab tersulit: hanya bab yang sudah ada yang membukanya, supaya bab yang belum diajarkan tidak ikut.
    sulit: perBab
      .filter((b) => !b.unggah && b.selesai + b.sedang > 0)
      .sort((a, b) => a.persenSelesai - b.persenSelesai || a.bab - b.bab)
      .slice(0, 4),
    tersangkut: baris
      .filter((b) => b.tersangkut.length)
      .map((b) => ({ peserta: b.peserta, bab: b.tersangkut.map((t) => t.bab), kirim: Math.max(...b.tersangkut.map((t) => t.kirim)) }))
      .sort((a, b) => b.kirim - a.kirim),
  };
}

/**
 * Gabungan semua mata kuliah. Tiap mata kuliah hanya menghitung peserta yang punya progres di sana,
 * karena tidak semua peserta mengambil semua mata kuliah.
 */
export function susunSemua({ peserta, progres, kuliah }, sekarang = Date.now()) {
  const sel = { langsung: 0, bantuan: 0, sedang: 0, belum: 0 };
  const orang = new Map();
  const aktif = new Set();
  const matakuliah = [];
  let sulit = [];
  let tersangkut = [];
  for (const c of kuliah) {
    const milik = progres.filter((x) => x.matakuliah_id === c.id);
    const ada = new Set(milik.map((x) => x.user_id));
    const rekap = susunRekap({ peserta: peserta.filter((p) => ada.has(p.id)), progres: milik, materi: c.materi });
    const r = susunRingkasan(rekap, sekarang);
    for (const k of Object.keys(sel)) sel[k] += r.sel[k];
    matakuliah.push({ nama: c.nama, peserta: rekap.baris.length, persen: persen(r.sel.langsung + r.sel.bantuan, r.total) });
    for (const b of rekap.baris) {
      const o = orang.get(b.peserta.id) || { peserta: b.peserta, selesai: 0, mandiri: 0 };
      o.selesai += b.selesai;
      o.mandiri += Object.values(b.sel).filter((x) => x.kode === SEL.SELESAI_LANGSUNG).length;
      orang.set(b.peserta.id, o);
      if (b.terakhir && sekarang - new Date(b.terakhir).getTime() <= 7 * HARI) aktif.add(b.peserta.id);
    }
    sulit = sulit.concat(r.sulit.map((b) => ({ ...b, kuliah: c.nama })));
    tersangkut = tersangkut.concat(r.tersangkut.map((t) => ({ ...t, kuliah: c.nama })));
  }
  return {
    sel,
    total: sel.langsung + sel.bantuan + sel.sedang + sel.belum,
    jumlahPeserta: peserta.length,
    mulai: orang.size,
    aktif7: aktif.size,
    matakuliah,
    teratas: [...orang.values()]
      .filter((o) => o.selesai > 0)
      .sort((a, b) => b.selesai - a.selesai || b.mandiri - a.mandiri || (a.peserta.nama || "").localeCompare(b.peserta.nama || "", "id"))
      .slice(0, 5),
    sulit: sulit.sort((a, b) => a.persenSelesai - b.persenSelesai).slice(0, 4),
    tersangkut: tersangkut.sort((a, b) => b.kirim - a.kirim),
  };
}

// Lebar dan warna dipasang lewat el.style (bukan atribut style) supaya lolos aturan keamanan halaman.
function batang(nilai, warna) {
  const isi = h("i", {});
  isi.style.width = nilai + "%";
  if (warna) isi.style.background = warna;
  return h("div", { class: "rg-batang", role: "img", "aria-label": nilai + "%" }, isi);
}

const inisial = (nama) => String(nama || "?").trim().split(/\s+/).slice(0, 2).map((s) => s[0]).join("").toUpperCase();

/** `semua` = { peserta, progres, kuliah } untuk gabungan; tanpa itu dipakai `rekap` satu mata kuliah. */
export function susunKartu({ rekap, kuliah, semua, namaDosen, bukaTab }) {
  const r = semua ? susunSemua(semua) : susunRingkasan(rekap);
  const lulus = r.sel.langsung + r.sel.bantuan;
  const ringkasan = semua
    ? { jumlahPeserta: r.jumlahPeserta, belumMulai: r.jumlahPeserta - r.mulai, rataSelesai: r.mulai ? Math.round((lulus / r.mulai) * 10) / 10 : 0 }
    : rekap.ringkasan;
  const kartu = (judul, ...isi) => h("section", { class: "card rg-kartu" }, h("h3", {}, judul), ...isi);
  const tombol = (tab, teks, kelasTombol = "btn btn-sm") => h("button", { type: "button", class: kelasTombol, onclick: () => bukaTab(tab) }, teks);
  const kosong = (teks) => h("p", { class: "muted" }, teks);
  const angka = (nilai, teks) => h("div", { class: "rg-baris" }, h("span", {}, teks), h("strong", {}, String(nilai)));

  const sapa = h(
    "section",
    { class: "card rg-kartu rg-sapa" },
    h("h3", { class: "rg-halo" }, "Halo, ", h("span", {}, namaDosen || "Dosen")),
    h("p", {}, "Ringkasan " + (semua ? "semua mata kuliah" : kuliah.nama) + "."),
    h("p", { class: "muted" }, r.aktif7 + " dari " + ringkasan.jumlahPeserta + " peserta aktif mengerjakan dalam 7 hari terakhir."),
    h("div", { class: "rg-tombol" }, tombol("progres", "Lihat progres", "btn btn-sm btn-primary"), tombol("kehadiran", "Kehadiran"), tombol("laporan", "Laporan"))
  );

  const daftar = semua ? r.matakuliah : r.kelas;
  const perKelas = kartu(
    semua ? "Kemajuan per mata kuliah" : "Kemajuan per kelas",
    daftar.length ? daftar.map((k) => h("div", { class: "rg-kelas" }, h("div", { class: "rg-baris" }, h("span", {}, k.nama), h("strong", {}, k.persen + "%")), batang(k.persen), h("small", { class: "muted" }, k.peserta + " peserta"))) : kosong("Belum ada peserta.")
  );

  const peringkat = kartu(
    "Peringkat teratas",
    r.teratas.length
      ? h("ol", { class: "rg-peringkat" }, r.teratas.map((t) => h("li", {}, h("span", { class: "rg-ava", "aria-hidden": "true" }, inisial(t.peserta.nama)), h("span", { class: "rg-nama" }, t.peserta.nama, h("small", { class: "muted" }, t.mandiri + " tanpa petunjuk")), h("span", { class: "badge" }, t.selesai + " bab"))))
      : kosong("Belum ada bab yang diselesaikan.")
  );

  const ketuntasan = kartu(
    "Tingkat ketuntasan",
    h("small", { class: "rg-label" }, "Bab diselesaikan"),
    h("div", { class: "rg-besar" }, persen(lulus, r.total) + "%"),
    batang(persen(lulus, r.total)),
    kosong(semua ? "Dari seluruh bab pada mata kuliah yang diikuti tiap peserta." : "Dari seluruh bab kode untuk seluruh peserta."),
    angka(ringkasan.jumlahPeserta, "Total peserta"),
    angka(r.mulai, "Sudah mulai"),
    batang(persen(r.mulai, ringkasan.jumlahPeserta), "var(--accent)"),
    angka(ringkasan.belumMulai, "Belum mulai")
  );

  const statistik = kartu(
    "Statistik pengerjaan",
    h("small", { class: "rg-label" }, "Mandiri"),
    h("div", { class: "rg-besar" }, persen(r.sel.langsung, lulus) + "%"),
    kosong("dari yang selesai, lulus tanpa membuka petunjuk"),
    batang(persen(r.sel.langsung, lulus), "var(--accent)"),
    angka(r.sel.sedang, "Sedang dikerjakan (peserta × bab)"),
    angka(lulus, "Selesai (peserta × bab)"),
    angka(semua ? ringkasan.rataSelesai : ringkasan.rataSelesai + " dari " + ringkasan.totalBabKode, semua ? "Rata-rata bab selesai per peserta" : "Rata-rata bab selesai")
  );

  const bagian = [
    ["Tanpa petunjuk", r.sel.langsung, "var(--accent)"],
    ["Dengan petunjuk", r.sel.bantuan, "var(--brand)"],
    ["Sedang", r.sel.sedang, "var(--warn)"],
    ["Belum", r.sel.belum, "var(--line)"],
  ];
  const donat = h("div", { class: "rg-donat", role: "img", "aria-label": bagian.map(([t, n]) => t + " " + persen(n, r.total) + "%").join(", ") });
  let awal = 0;
  donat.style.background = r.total
    ? "conic-gradient(" + bagian.map(([, n, warna]) => warna + " " + awal + "% " + (awal += (n / r.total) * 100) + "%").join(",") + ")"
    : "var(--line)";
  const sebaran = kartu(
    "Sebaran status",
    donat,
    h("ul", { class: "rg-legenda" }, bagian.map(([teks, n, warna]) => {
      const titik = h("i", {});
      titik.style.background = warna;
      return h("li", {}, titik, h("span", {}, teks), h("strong", {}, persen(n, r.total) + "%"));
    }))
  );

  const sulit = kartu(
    "Bab tersulit",
    r.sulit.length ? r.sulit.map((b) => h("div", { class: "rg-kelas" }, h("div", { class: "rg-baris" }, h("span", {}, b.bab + ". " + b.judul, b.kuliah ? h("small", { class: "muted rg-mk" }, b.kuliah) : null), h("strong", {}, b.persenSelesai + "%")), batang(b.persenSelesai, "var(--warn)"))) : kosong("Belum ada bab yang dikerjakan.")
  );

  const hampiri = kartu(
    "Perlu dihampiri (" + r.tersangkut.length + ")",
    r.tersangkut.length
      ? h("ul", { class: "rg-peringkat" }, r.tersangkut.slice(0, 5).map((t) => h("li", {}, h("span", { class: "rg-ava", "aria-hidden": "true" }, inisial(t.peserta.nama)), h("span", { class: "rg-nama" }, t.peserta.nama, h("small", { class: "muted" }, "bab " + t.bab.join(", ") + (t.kuliah ? ", " + t.kuliah : ""))), h("span", { class: "badge" }, t.kirim + "× kirim"))))
      : kosong("Tidak ada yang tersangkut (" + AMBANG_TERSANGKUT + " kali kirim atau lebih tanpa lulus)."),
    r.tersangkut.length > 5 && !semua ? tombol("progres", "Lihat semua") : null
  );

  return h("div", { class: "rg-grid" }, sapa, perKelas, peringkat, ketuntasan, statistik, sebaran, sulit, hampiri);
}
