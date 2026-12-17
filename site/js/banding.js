// Perbandingan kiri-kanan "kode awal" dan "kunci jawaban" untuk ditayangkan dosen di kelas.
// Kuncinya TIDAK ada di situs: pemanggil mengambilnya dari tabel kunci_jawaban (hanya bisa dibaca instruktur).
import { h } from "./dom.js";

// Penjelasan singkat di atas perbandingan, per "mata kuliah/bab". Bab tanpa catatan tetap bisa dibandingkan.
const CATATAN = {
  "pbo-java/14": [
    "Syarat Singleton ada di kelas ItemRegistry:",
    "1. SIMPAN: variabel static untuk satu-satunya objek.",
    "2. KUNCI: constructor private, orang luar tidak bisa new.",
    "3. BAGIKAN: getInstance() membuat sekali, lalu mengembalikan objek yang sama.",
    "Perubahan di LibraryItemFactory adalah Factory Method, bukan syarat Singleton.",
  ],
};

/**
 * Menyejajarkan dua teks per baris (urutan bersama terpanjang). Baris kosong di awal dan akhir diabaikan.
 * @returns {{sama:boolean, kiri:string[], kanan:string[]}[]}
 */
export function banding(sebelum, sesudah) {
  const pecah = (t) => String(t).replace(/\r/g, "").replace(/\t/g, "    ").trim().split("\n").map((x) => x.trimEnd());
  const a = pecah(sebelum);
  const b = pecah(sesudah);
  const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);

  const blok = [];
  const tambah = (sama, kiri, kanan) => {
    let x = blok[blok.length - 1];
    if (!x || x.sama !== sama) blok.push((x = { sama, kiri: [], kanan: [] }));
    if (kiri !== null) x.kiri.push(kiri);
    if (kanan !== null) x.kanan.push(kanan);
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) tambah(true, a[i++], b[j++]);
    else if (j >= b.length || (i < a.length && L[i + 1][j] >= L[i][j + 1])) tambah(false, a[i++], null);
    else tambah(false, null, b[j++]);
  }
  return blok;
}

/** Membuka jendela layar penuh berisi perbandingan. */
export function bukaBanding({ judul, kunciCatatan, sebelum, sesudah }) {
  let ukuran = 16;
  const isi = h(
    "div",
    { class: "bd-isi" },
    banding(sebelum, sesudah).map((x) =>
      h("div", { class: "bd-baris" + (x.sama ? "" : " bd-ubah") }, h("pre", {}, x.kiri.join("\n")), h("pre", {}, x.kanan.join("\n")))
    )
  );
  const ukur = (n) => {
    ukuran = Math.min(30, Math.max(11, ukuran + n));
    isi.style.setProperty("--bd-huruf", ukuran + "px");
  };
  const catatan = CATATAN[kunciCatatan];
  const dialog = h(
    "dialog",
    { class: "bd", "aria-label": "Perbandingan sebelum dan sesudah" },
    h(
      "div",
      { class: "bd-kepala" },
      h("strong", {}, judul),
      h("button", { type: "button", class: "btn btn-sm", "aria-label": "Perkecil huruf", onclick: () => ukur(-2) }, "A−"),
      h("button", { type: "button", class: "btn btn-sm", "aria-label": "Perbesar huruf", onclick: () => ukur(2) }, "A+"),
      h("button", { type: "button", class: "btn btn-sm btn-primary", onclick: () => dialog.close() }, "Tutup")
    ),
    catatan ? h("div", { class: "bd-catatan" }, catatan.map((t) => h("div", {}, t))) : null,
    h("div", { class: "bd-baris bd-judul" }, h("div", {}, "Sebelum (kode awal)"), h("div", {}, "Sesudah (kunci jawaban)")),
    isi
  );
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
