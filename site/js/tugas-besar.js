// Halaman ketentuan tugas besar. Publik (tanpa masuk) supaya tautannya bisa dibagikan ke grup.
// Sumber isinya data/kuliah/<mk>/tugas-besar.json; PPT di folder yang sama dibuat dari berkas itu
// (python tools/buat_ppt_tugas.py). Jangan menaruh nama, nomor HP, atau nilai peserta di sana.
import { h } from "./dom.js";

const alamat = (id) => location.origin + location.pathname + "#k/" + id + "/tugas-besar";

function tombolSalin(id) {
  const b = h("button", { class: "btn", type: "button" }, "Salin tautan");
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(alamat(id));
      b.textContent = "Tautan disalin";
    } catch (e) {
      prompt("Salin tautan ini:", alamat(id));
    }
  });
  return b;
}

const baris = () => ({ class: "cta", style: "margin-top:12px;display:flex;gap:10px;flex-wrap:wrap" });
const daftar = (butir, tag = "ul") => h(tag, { class: "steps-list" }, ...butir.map((x) => h("li", {}, x)));
const bagian = (judul, ...isi) => h("section", { class: "card" }, h("h3", {}, judul), ...isi);

// Kartu di halaman mata kuliah (c.tugasBesar berisi teks tenggat).
export function kartuTugas(c) {
  return h(
    "section",
    { class: "card" },
    h("h3", {}, "Tugas Besar"),
    h("p", { class: "muted" }, "Tenggat " + c.tugasBesar + ". Ketentuannya bisa dibuka siapa saja lewat tautan."),
    h("div", baris(), h("a", { class: "btn btn-primary", href: "#k/" + c.id + "/tugas-besar" }, "Lihat ketentuan"), tombolSalin(c.id))
  );
}

export async function halamanTugas(c) {
  const r = await fetch("data/kuliah/" + c.id + "/tugas-besar.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("tugas-besar.json " + r.status);
  const d = await r.json();
  return [
    h(
      "section",
      { class: "card" },
      h("p", { class: "eyebrow" }, "Tugas Besar · " + d.mataKuliah),
      h("h2", {}, d.judul),
      h("p", {}, d.ringkas),
      h("p", {}, h("strong", {}, "Tenggat: "), d.tenggat),
      h("div", baris(), h("a", { class: "btn btn-primary", href: "data/kuliah/" + c.id + "/tugas-besar.pptx", download: "Tugas Besar " + d.mataKuliah + ".pptx" }, "Unduh PPT"), tombolSalin(c.id), h("a", { class: "btn btn-ghost", href: "#k/" + c.id }, "Ke mata kuliah"))
    ),
    bagian("Tim", daftar(d.tim)),
    h("div", { class: "section-title" }, h("h2", {}, d.labelPilihan)),
    ...d.pilihan.map((p) =>
      bagian(
        p.nama + (p.nilaiMaks ? " · nilai maksimal " + p.nilaiMaks : ""),
        h("p", { class: "muted" }, p.cocok),
        h("p", {}, p.buat),
        h("p", {}, h("strong", {}, "Dikumpulkan:")),
        daftar(p.kumpul)
      )
    ),
    bagian("Isi laporan", daftar(d.isiLaporan, "ol")),
    bagian("Jadwal", daftar(d.jadwal.map((j) => j.kapan + ": " + j.apa))),
    bagian("Penilaian", daftar(d.penilaian.map((n) => n.aspek + " (" + n.bobot + "%): " + n.uraian))),
    bagian("Aturan AI dan tanya jawab", daftar(d.aturan)),
    d.kaitan ? bagian("Kaitan dengan perkuliahan", h("p", {}, d.kaitan)) : null,
    d.catatan ? bagian("Catatan", h("p", {}, d.catatan)) : null,
    bagian(
      "Cara mengumpulkan",
      h("p", {}, "Unggah berkasmu ke Google Drive, buka aksesnya untuk siapa saja yang punya tautan, lalu kirim tautannya lewat formulir pengumpulan."),
      d.tautanKumpul
        ? h("div", baris(), h("a", { class: "btn btn-primary", href: d.tautanKumpul, target: "_blank", rel: "noopener" }, "Kirim tugas"))
        : h("p", { class: "muted" }, "Tautan formulir akan diumumkan dosen.")
    ),
  ].filter(Boolean);
}
