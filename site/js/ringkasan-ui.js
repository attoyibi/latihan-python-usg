// Tab "Ringkasan" dashboard instruktur: gambaran satu layar dari data yang sudah dimuat tab Progres
// (profiles dan progres). Tidak meminta data tambahan ke database.
import { h } from "./dom.js";
import { SEL, AMBANG_TERSANGKUT } from "./rekap.js";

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

// Lebar dan warna dipasang lewat el.style (bukan atribut style) supaya lolos aturan keamanan halaman.
function batang(nilai, warna) {
  const isi = h("i", {});
  isi.style.width = nilai + "%";
  if (warna) isi.style.background = warna;
  return h("div", { class: "rg-batang", role: "img", "aria-label": nilai + "%" }, isi);
}

const inisial = (nama) => String(nama || "?").trim().split(/\s+/).slice(0, 2).map((s) => s[0]).join("").toUpperCase();

export function susunKartu({ rekap, kuliah, namaDosen, bukaTab }) {
  const r = susunRingkasan(rekap);
  const { ringkasan } = rekap;
  const kartu = (judul, ...isi) => h("section", { class: "card rg-kartu" }, h("h3", {}, judul), ...isi);
  const tombol = (tab, teks, kelasTombol = "btn btn-sm") => h("button", { type: "button", class: kelasTombol, onclick: () => bukaTab(tab) }, teks);
  const kosong = (teks) => h("p", { class: "muted" }, teks);
  const angka = (nilai, teks) => h("div", { class: "rg-baris" }, h("span", {}, teks), h("strong", {}, String(nilai)));

  const sapa = h(
    "section",
    { class: "card rg-kartu rg-sapa" },
    h("h3", { class: "rg-halo" }, "Halo, ", h("span", {}, namaDosen || "Dosen")),
    h("p", {}, "Ringkasan " + kuliah.nama + "."),
    h("p", { class: "muted" }, r.aktif7 + " dari " + ringkasan.jumlahPeserta + " peserta aktif mengerjakan dalam 7 hari terakhir."),
    h("div", { class: "rg-tombol" }, tombol("progres", "Lihat progres", "btn btn-sm btn-primary"), tombol("kehadiran", "Kehadiran"), tombol("laporan", "Laporan"))
  );

  const perKelas = kartu(
    "Kemajuan per kelas",
    r.kelas.length ? r.kelas.map((k) => h("div", { class: "rg-kelas" }, h("div", { class: "rg-baris" }, h("span", {}, k.nama), h("strong", {}, k.persen + "%")), batang(k.persen), h("small", { class: "muted" }, k.peserta + " peserta"))) : kosong("Belum ada peserta.")
  );

  const peringkat = kartu(
    "Peringkat teratas",
    r.teratas.length
      ? h("ol", { class: "rg-peringkat" }, r.teratas.map((t) => h("li", {}, h("span", { class: "rg-ava", "aria-hidden": "true" }, inisial(t.peserta.nama)), h("span", { class: "rg-nama" }, t.peserta.nama, h("small", { class: "muted" }, t.mandiri + " tanpa petunjuk")), h("span", { class: "badge" }, t.selesai + " bab"))))
      : kosong("Belum ada bab yang diselesaikan.")
  );

  const lulus = r.sel.langsung + r.sel.bantuan;
  const ketuntasan = kartu(
    "Tingkat ketuntasan",
    h("small", { class: "rg-label" }, "Bab diselesaikan"),
    h("div", { class: "rg-besar" }, persen(lulus, r.total) + "%"),
    batang(persen(lulus, r.total)),
    kosong("Dari seluruh bab kode untuk seluruh peserta."),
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
    angka(ringkasan.rataSelesai + " dari " + ringkasan.totalBabKode, "Rata-rata bab selesai")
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
    r.sulit.length ? r.sulit.map((b) => h("div", { class: "rg-kelas" }, h("div", { class: "rg-baris" }, h("span", {}, b.bab + ". " + b.judul), h("strong", {}, b.persenSelesai + "%")), batang(b.persenSelesai, "var(--warn)"))) : kosong("Belum ada bab yang dikerjakan.")
  );

  const hampiri = kartu(
    "Perlu dihampiri (" + r.tersangkut.length + ")",
    r.tersangkut.length
      ? h("ul", { class: "rg-peringkat" }, r.tersangkut.slice(0, 5).map((t) => h("li", {}, h("span", { class: "rg-ava", "aria-hidden": "true" }, inisial(t.peserta.nama)), h("span", { class: "rg-nama" }, t.peserta.nama, h("small", { class: "muted" }, "bab " + t.bab.join(", "))), h("span", { class: "badge" }, t.kirim + "× kirim"))))
      : kosong("Tidak ada yang tersangkut (" + AMBANG_TERSANGKUT + " kali kirim atau lebih tanpa lulus)."),
    r.tersangkut.length > 5 ? tombol("progres", "Lihat semua") : null
  );

  return h("div", { class: "rg-grid" }, sapa, perKelas, peringkat, ketuntasan, statistik, sebaran, sulit, hampiri);
}
