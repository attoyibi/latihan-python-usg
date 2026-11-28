// Kunci jawaban lembar kerja, khusus dosen. Isinya TIDAK ada di situs: diambil dari tabel kunci_jawaban (hanya bisa dibaca
// instruktur menurut aturan database). Berkas ini hanya menampilkannya di bawah tiap pertanyaan, tanpa mengubah isian.
import { h } from "./dom.js";
import { tampilBaca } from "./tugas-praktik.js";

/** Mengurai isi kunci dari database. Mengembalikan {jawaban} atau {galat}. */
export function uraiKunci(isi) {
  try {
    const d = JSON.parse(isi);
    if (!d || typeof d.jawaban !== "object" || !d.jawaban) throw new Error("bentuk");
    return { jawaban: d.jawaban };
  } catch {
    return { galat: "Isi kunci bab ini tidak terbaca. Masukkan ulang berkas kunci lembar kerja." };
  }
}

const tabel = (kolom, baris) =>
  h(
    "div",
    { class: "tb-bungkus" },
    h(
      "table",
      { class: "tb tb-baca" },
      h("thead", {}, h("tr", {}, kolom.kolom.map((n) => h("th", { scope: "col" }, h("b", {}, n))))),
      h("tbody", {}, baris.map((r) => h("tr", {}, r.map((x, i) => h("td", { "data-label": kolom.kolom[i] }, x)))))
    )
  );

/** Panel kunci untuk satu pertanyaan, atau null bila kuncinya tidak ada. */
export function panelKunci(kolom, kunci) {
  if (!kunci) return null;
  const isi = kolom.jenis ? tampilBaca(kolom, JSON.stringify(kunci.isi)) : kolom.kolom ? tabel(kolom, kunci.isi) : h("p", {}, String(kunci.isi));
  return h(
    "div",
    { class: "kunci-dosen", role: "note" },
    h("strong", {}, "Kunci dosen (contoh jawaban, hanya terlihat oleh instruktur)"),
    kunci.catatan ? h("p", { class: "kunci-catatan" }, h("b", {}, "Yang dicari: "), kunci.catatan) : null,
    isi
  );
}
