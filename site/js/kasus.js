// Kasus untuk lembar kerja mata kuliah teori: cerita masalah nyata (rekaan), bukti yang dibuka satu per satu seperti
// menyelidiki, lalu pertanyaan analisis dan solusi di lembar kerja. Data: data/kuliah/<mk>/kasus/bab-NN.json.
import { h } from "./dom.js";
import { panelSvg, diagramSvg, butirDiagram, ikonSvg, WARNA } from "./presentasi/svg.js";

export const JENIS_BUKTI = ["catatan", "pesan", "tabel", "layar"];

// SVG disusun dari data sendiri (bukan isian peserta) oleh mesin gambar materi presentasi.
const gambarSvg = (kelas, svg) => {
  const d = h("div", { class: kelas });
  d.innerHTML = svg;
  return d;
};

function diagram(d, judul) {
  const tinggi = d.jenis === "batang" ? 44 * d.data.length + 20 : d.jenis === "hub" ? 360 : 230;
  return h(
    "figure",
    { class: "ks-diagram" },
    judul ? h("figcaption", {}, judul) : null,
    gambarSvg("ks-geser", diagramSvg(d, 780, tinggi, judul || "Diagram")),
    // Teks setara untuk layar sempit dan pembaca layar.
    h("ul", { class: "sr-only" }, butirDiagram(d).map((x) => h("li", {}, x.j + (x.k ? ": " + x.k : ""))))
  );
}

const komik = (panel) =>
  h(
    "div",
    { class: "ks-komik" },
    panel.map((p, i) => {
      const gambar = gambarSvg("ks-panel-gambar", panelSvg(p, i + 1, 420));
      const kata = (p.balon || []).map(([j, t]) => (p.tokoh[j] ? p.tokoh[j].n + ": " : "") + t).join(" ");
      return h("figure", {}, gambar, h("figcaption", {}, h("b", {}, String(i + 1)), " " + p.ket), h("p", { class: "sr-only" }, kata));
    })
  );

const angka = (daftar) =>
  h(
    "div",
    { class: "ks-angka" },
    daftar.map((a, i) => {
      const kotak = h("div", {}, gambarSvg("ks-ikon", `<svg viewBox="0 0 24 24" aria-hidden="true">${ikonSvg(a.ikon, 0, 0, 24, WARNA[i % WARNA.length])}</svg>`), h("strong", {}, a.nilai), h("span", {}, a.label));
      return kotak;
    })
  );

function isiBukti(b) {
  if (b.jenis === "pesan") return h("div", { class: "ks-obrolan" }, b.pesan.map(([nama, teks]) => h("p", {}, h("strong", {}, nama), teks)));
  if (b.jenis === "tabel")
    return h(
      "div",
      { class: "ks-tabel" },
      h("table", {}, h("thead", {}, h("tr", {}, b.kepala.map((k) => h("th", { scope: "col" }, k)))), h("tbody", {}, b.baris.map((r) => h("tr", {}, r.map((c) => h("td", {}, c))))))
    );
  if (b.jenis === "layar") return h("div", { class: "ks-layar" }, h("p", { class: "ks-layar-judul" }, b.kepala), b.isi.map((x) => h("p", {}, x)));
  return h("ul", { class: "ks-catatan" }, b.isi.map((x) => h("li", {}, x)));
}

/** Kartu kasus. `tautanMateri` (opsional) menunjuk materi bergambar bab ini. */
export function kasusEl(k, tautanMateri) {
  const dibuka = new Set();
  const panel = h("div", { class: "ks-panel", role: "region", "aria-label": "Isi bukti", "aria-live": "polite" }, h("p", { class: "muted" }, "Klik satu bukti untuk membukanya."));
  const hitung = h("p", { class: "ks-hitung muted" }, "0 dari " + k.bukti.length + " bukti dibuka");
  const tombol = k.bukti.map((b, i) =>
    h(
      "button",
      {
        type: "button",
        class: "ks-tab",
        "aria-pressed": "false",
        onclick: () => {
          dibuka.add(i);
          panel.replaceChildren(...[h("h5", {}, b.judul), b.gambar ? diagram(b.gambar) : null, isiBukti(b)].filter(Boolean));
          tombol.forEach((t, j) => {
            t.setAttribute("aria-pressed", String(j === i));
            t.classList.toggle("dibuka", dibuka.has(j));
          });
          hitung.textContent = dibuka.size + " dari " + k.bukti.length + " bukti dibuka" + (dibuka.size === k.bukti.length ? ". Semua sudah dilihat, saatnya menganalisis." : "");
        },
      },
      b.judul
    )
  );
  return h(
    "div",
    { class: "ks" },
    h("p", { class: "ks-label" }, "Kasus (rekaan, dibuat seperti keadaan nyata)"),
    h("h4", {}, k.judul),
    k.komik ? komik(k.komik) : null,
    k.angka ? angka(k.angka) : null,
    k.cerita.map((p) => h("p", {}, p)),
    k.gambar ? diagram(k.gambar.diagram, k.gambar.judul) : null,
    h("p", { class: "ks-tugas" }, h("strong", {}, "Tugasmu: "), k.tugas),
    h("div", { class: "ks-tabs" }, tombol),
    panel,
    hitung,
    h("details", { class: "ks-nilai" }, h("summary", {}, "Yang dinilai"), h("ul", {}, k.dinilai.map((x) => h("li", {}, x)))),
    tautanMateri ? h("p", {}, h("a", { href: tautanMateri }, "Ingat konsepnya: buka materi bergambar bab ini")) : null
  );
}
