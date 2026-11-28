// Laporan praktikum per bab. SELALU terbuka dan SELALU bisa diekspor ke PDF, walaupun tantangannya belum lulus atau
// kodenya gagal. Yang dibatasi hanya salin dan tempel di kolom laporan, supaya diketik sendiri.
//
// Keadaan laporan disimpan di browser (per akun) dan disusulkan ke Supabase (tabel laporan) lewat sinkron.js.
import { h } from "./dom.js";
import * as Anticopas from "./anticopas.js";
import { panelKunci } from "./kunci-lembar.js";
import { penyusun, periksa as periksaPraktik, baca as bacaPraktik } from "./tugas-praktik.js";
import { tabelKeTeks, teksKeTabel, panjangIsi, BARIS_MAKS } from "./tabel.js";
import { buatPdf, namaBerkas } from "./pdf.js";

// Lima kolom. `min` hanya petunjuk kelengkapan; tidak pernah memblokir apa pun.
export const KOLOM = [
  { id: "tujuan", label: "Tujuan", petunjuk: "Apa yang ingin kamu capai atau pelajari pada bab ini? Tulis dengan kalimatmu sendiri.", min: 40 },
  { id: "konsep", label: "Pertanyaan konsep", petunjuk: "", min: 60 },
  { id: "langkah", label: "Langkah pengerjaan", petunjuk: "Ceritakan langkah-langkah yang kamu lakukan, dari membaca sampai kodemu berjalan.", min: 60 },
  { id: "kendala", label: "Kendala dan cara mengatasinya", petunjuk: "Apa yang sulit atau membuatmu tersangkut, dan bagaimana kamu mengatasinya? Jujur saja, ini bagian terpenting.", min: 40 },
  { id: "kesimpulan", label: "Kesimpulan", petunjuk: "Apa yang sekarang kamu pahami yang sebelumnya belum?", min: 40 },
];

/**
 * Kolom laporan untuk satu bab. Bab teori yang punya "lembar" di materi.json (isian khusus bab) memakai isian itu sebagai
 * pengganti "Langkah pengerjaan"; bab lain tetap memakai lima kolom di atas.
 */
export function kolomUntuk(materi) {
  const lembar = materi && materi.lembar;
  if (!Array.isArray(lembar) || !lembar.length) return KOLOM;
  // Bab berkasus: lembar kerjanya hanya pertanyaan analisis kasus itu.
  if (materi.kasus) return lembar;
  const umum = Object.fromEntries(KOLOM.map((k) => [k.id, k]));
  return [
    Object.assign({}, umum.tujuan, { petunjuk: "Setelah membaca bab ini, apa yang ingin kamu pahami lebih dalam di kelas? Tulis dengan kalimatmu sendiri." }),
    umum.konsep,
    ...lembar,
    Object.assign({}, umum.kendala, { label: "Yang masih membingungkan", petunjuk: "Bagian mana yang belum kamu pahami? Tulis pertanyaan yang ingin kamu ajukan di kelas." }),
    umum.kesimpulan,
  ];
}

export { tabelKeTeks, teksKeTabel };

export const kodeVerifikasiBaru = () => {
  const b = new Uint8Array(8);
  (globalThis.crypto || window.crypto).getRandomValues(b);
  const huruf = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(b, (x) => huruf[x % huruf.length]).join("") + "";
};

/** Keadaan awal laporan satu bab. */
export const laporanKosong = () => ({ jawaban: {}, ketikan: {}, tempel: 0, durasi: 0, kode: kodeVerifikasiBaru(), diekspor: null, diperbarui: null });

/** Berapa kolom yang sudah memadai (panjang minimum), tanpa memblokir apa pun. */
export function kelengkapan(jawaban, kolom = KOLOM) {
  const baik = kolom.filter((k) => panjangIsi(k, jawaban[k.id]) >= k.min).length;
  return { baik, total: kolom.length, lengkap: baik === kolom.length };
}

/** Baris untuk tabel laporan di Supabase. */
export const keBaris = (mataKuliah, bab, lap) => ({
  matakuliah_id: mataKuliah,
  bab,
  jawaban: lap.jawaban,
  jumlah_ketikan: lap.ketikan,
  percobaan_tempel: lap.tempel,
  durasi_menulis_detik: Math.round(lap.durasi),
  kode_verifikasi: lap.kode,
  status: "draf", // tidak pernah dikunci
  dikumpulkan_pada: lap.diekspor,
});

/** Menggabungkan laporan lokal dengan baris dari server: yang lebih panjang isinya dan lebih banyak ketikannya dianggap lebih maju. */
export function gabungkan(lokal, baris) {
  if (!baris) return lokal;
  const panjang = (j) => Object.values(j || {}).reduce((a, s) => a + String(s || "").length, 0);
  const server = { jawaban: baris.jawaban || {}, ketikan: baris.jumlah_ketikan || {}, tempel: baris.percobaan_tempel || 0, durasi: baris.durasi_menulis_detik || 0, kode: baris.kode_verifikasi, diekspor: baris.dikumpulkan_pada || null, diperbarui: baris.diperbarui_pada || null };
  if (!lokal || panjang(server.jawaban) > panjang(lokal.jawaban)) return Object.assign({}, server, { tempel: Math.max(server.tempel, lokal ? lokal.tempel : 0), durasi: Math.max(server.durasi, lokal ? lokal.durasi : 0) });
  // lokal lebih maju: pakai kode verifikasi server agar PDF cocok dengan catatan di sistem
  return Object.assign({}, lokal, { kode: server.kode || lokal.kode, tempel: Math.max(server.tempel, lokal.tempel), durasi: Math.max(server.durasi, lokal.durasi) });
}

/**
 * Kartu laporan.
 * @param {object} c
 *   c.store {get,set}; c.kunci (nama kunci penyimpanan); c.mataKuliah {id,nama}; c.bab; c.judul; c.pertanyaan;
 *   c.profil {nama,nim,kelas}; c.lampiran(): {tipe,judul,isi,hasil}|null; c.lampiranPraktik?(): {judul,isi,hasil}|null; c.simpanKeServer(baris); c.catatTempel(); c.instruktur()
 */
export function laporanCard(c) {
  let lap = Object.assign(laporanKosong(), c.store.get(c.kunci, null) || {});
  const lembarKerja = !!c.lembarKerja;
  const kolom = (c.kolom || KOLOM).map((k) => (k.id === "konsep" ? Object.assign({}, k, { petunjuk: c.pertanyaan || "Jelaskan konsep utama bab ini dengan bahasamu sendiri." }) : k));
  const pesan = h("p", { class: "form-msg", role: "status", "aria-live": "polite" });
  const status = h("span", { class: "muted lap-status" });
  let timerSimpan = null;
  let terakhirKetik = 0;

  const simpan = () => {
    lap.diperbarui = new Date().toISOString();
    c.store.set(c.kunci, lap);
    c.simpanKeServer(keBaris(c.mataKuliah.id, c.bab, lap));
    status.textContent = "Tersimpan " + new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  };
  const jadwalSimpan = () => {
    clearTimeout(timerSimpan);
    timerSimpan = setTimeout(simpan, 1500);
  };

  const hitungTeks = (n, min) => n + " karakter" + (n >= min ? " (cukup)" : " (disarankan minimal " + min + ")");
  // Hitung huruf yang benar-benar diketik (bukan dimasukkan sekaligus) dan waktu menulis aktif.
  const pasangKetik = (area, id) =>
    area.addEventListener("beforeinput", (e) => {
      if (e.inputType === "insertText" && e.data) lap.ketikan[id] = (lap.ketikan[id] || 0) + e.data.length;
      else if (e.inputType === "insertLineBreak" || e.inputType === "insertParagraph") lap.ketikan[id] = (lap.ketikan[id] || 0) + 1;
    });
  const catatIsi = (id, nilai) => {
    const sekarang = Date.now();
    if (terakhirKetik) lap.durasi += Math.min(20, (sekarang - terakhirKetik) / 1000);
    terakhirKetik = sekarang;
    lap.jawaban[id] = nilai;
    jadwalSimpan();
  };
  const simpanSekarang = () => {
    clearTimeout(timerSimpan);
    simpan();
  };

  const pengatur = []; // fungsi untuk menampilkan ulang isi tiap kolom (saat dipulihkan dari server)
  const medan = kolom.map((k) => {
    const hitung = h("span", { class: "lap-hitung muted", id: "lap-hitung-" + k.id });
    const perbarui = () => {
      const n = panjangIsi(k, lap.jawaban[k.id]);
      hitung.textContent = hitungTeks(n, k.min);
      hitung.classList.toggle("cukup", n >= k.min);
    };
    const petunjuk = k.petunjuk ? h("p", { class: "muted lap-bantu", id: "lap-bantu-" + k.id }, k.petunjuk) : null;

    // Tugas praktik: pilih solusi, buat secara teknis, periksa sendiri.
    if (k.jenis) {
      const status = () => {
        const p = periksaPraktik(k, bacaPraktik(k, lap.jawaban[k.id]));
        const n = lap.jawaban[k.id] ? p.filter((x) => x.ok).length : 0;
        hitung.textContent = n + " dari " + p.length + " pemeriksaan susunan terpenuhi";
        hitung.classList.toggle("cukup", n >= k.min);
      };
      const susun = penyusun(
        k,
        lap.jawaban[k.id],
        (teks) => {
          catatIsi(k.id, teks);
          status();
        },
        (alasan) => {
          pasangKetik(alasan, k.id);
          alasan.addEventListener("blur", simpanSekarang);
        }
      );
      status();
      pengatur.push(() => {
        susun.set(lap.jawaban[k.id]);
        status();
      });
      return h("div", { class: "field lap-kolom", role: "group", "aria-label": k.label }, h("p", { class: "lap-judul" }, k.label), petunjuk, susun.el, hitung);
    }

    // Isian berbentuk tabel: kepala kolom, satu baris contoh dari kasus lain, lalu baris yang diisi peserta.
    if (k.kolom) {
      const tetap = k.tetap || null;
      const badan = h("tbody", { class: "tb-isi" });
      const baris = () => [...badan.rows].map((tr) => [...tr.cells].map((td) => (td.firstChild && td.firstChild.tagName === "TEXTAREA" ? td.firstChild.value : td.textContent)));
      const tinggi = (a) => {
        a.style.height = "auto";
        if (a.scrollHeight) a.style.height = a.scrollHeight + 2 + "px";
      };
      const tambahBaris = (isi) => {
        const nomor = badan.rows.length + 1;
        badan.append(
          h(
            "tr",
            {},
            k.kolom.map((nama, j) => {
              if (tetap && j === 0) return h("th", { scope: "row" }, isi[0]);
              const a = h("textarea", { rows: "1", autocomplete: "off", spellcheck: "true", "aria-label": nama + (tetap ? ", " + isi[0] : ", baris " + nomor), placeholder: "Tulis di sini" });
              a.value = isi[j] || "";
              pasangKetik(a, k.id);
              a.addEventListener("input", () => {
                tinggi(a);
                catatIsi(k.id, tabelKeTeks(baris(), !!tetap));
                perbarui();
              });
              a.addEventListener("focus", () => tinggi(a));
              a.addEventListener("blur", simpanSekarang);
              return h("td", { "data-label": nama }, a);
            })
          )
        );
      };
      const tambah = tetap ? null : h("button", { type: "button", class: "btn btn-sm" }, "+ Tambah baris");
      const isiTabel = () => {
        badan.replaceChildren();
        teksKeTabel(lap.jawaban[k.id], k.kolom.length, k.baris || 2, tetap).forEach(tambahBaris);
        if (tambah) tambah.disabled = badan.rows.length >= BARIS_MAKS;
        requestAnimationFrame(() => badan.querySelectorAll("textarea").forEach(tinggi));
      };
      if (tambah)
        tambah.addEventListener("click", () => {
          if (badan.rows.length < BARIS_MAKS) tambahBaris([]);
          tambah.disabled = badan.rows.length >= BARIS_MAKS;
        });
      const sel = (nilai, j, isiTambahan) => (tetap && j === 0 ? h("th", { scope: "row" }, isiTambahan || null, h("i", {}, nilai)) : h("td", { "data-label": k.kolom[j] }, isiTambahan || null, h("i", {}, nilai)));
      const barisContoh = (r) => h("tr", {}, r.map((x, j) => sel(x, j, j === 0 ? h("small", {}, "Contoh dari kasus lain, bukan kasus ini") : null)));
      const contoh = k.contohBaris || [];
      const lihat = h("div", { class: "tb-bantu", hidden: "" }, h("strong", {}, "Yang perlu dilihat"), h("ul", {}, (k.langkah || []).map((x) => h("li", {}, x))));
      const petunjukJawab = h(
        "div",
        { class: "tb-bantu dua", hidden: "" },
        h("strong", {}, "Petunjuk untuk kasus ini"),
        h("p", {}, k.klu || ""),
        contoh.length > 1 ? h("strong", {}, "Contoh jawaban lain (bukan kasus ini)") : null,
        contoh.slice(1).map((r) => h("p", {}, r.map((x, j) => k.kolom[j] + ": " + x).join(" · ")))
      );
      const buka = (teksBuka, teksTutup, panel) => {
        const t = h("button", { type: "button", class: "btn btn-sm", "aria-expanded": "false" }, teksBuka);
        t.addEventListener("click", () => {
          panel.hidden = !panel.hidden;
          t.setAttribute("aria-expanded", String(!panel.hidden));
          t.textContent = panel.hidden ? teksBuka : teksTutup;
        });
        return t;
      };
      isiTabel();
      perbarui();
      pengatur.push(() => {
        if (!badan.contains(document.activeElement)) isiTabel();
        perbarui();
      });
      return h(
        "div",
        { class: "field lap-kolom", role: "group", "aria-label": k.label },
        h("p", { class: "lap-judul" }, k.label),
        petunjuk,
        h(
          "div",
          { class: "tb-bungkus" },
          h(
            "table",
            { class: "tb" },
            h("thead", {}, h("tr", {}, k.kolom.map((nama, j) => h("th", { scope: "col" }, h("b", {}, nama), k.ket && k.ket[j] ? h("span", {}, k.ket[j]) : null)))),
            contoh.length ? h("tbody", { class: "tb-contoh" }, barisContoh(contoh[0])) : null,
            badan
          )
        ),
        h("div", { class: "tb-aksi" }, tambah, buka("Tunjukkan yang perlu dilihat", "Sembunyikan yang perlu dilihat", lihat), buka("Tunjukkan petunjuk dan contoh", "Sembunyikan petunjuk", petunjukJawab)),
        lihat,
        petunjukJawab,
        hitung
      );
    }

    const area = h("textarea", { class: "input lap-area", id: "lap-" + k.id, rows: "4", "aria-describedby": "lap-bantu-" + k.id, autocomplete: "off", spellcheck: "true" });
    area.value = lap.jawaban[k.id] || "";
    pasangKetik(area, k.id);
    area.addEventListener("input", () => {
      catatIsi(k.id, area.value);
      perbarui();
    });
    area.addEventListener("blur", simpanSekarang);
    perbarui();
    pengatur.push(() => {
      if (document.activeElement !== area) area.value = lap.jawaban[k.id] || "";
      perbarui();
    });
    return h("div", { class: "field lap-kolom" }, h("label", { for: "lap-" + k.id }, k.label), petunjuk, area, hitung);
  });

  // Khusus instruktur: tampilkan atau sembunyikan contoh jawaban di bawah tiap pertanyaan. Isian tidak diubah.
  let barisKunci = null;
  if (c.ambilKunci) {
    const info = h("span", { class: "muted", role: "status", "aria-live": "polite" });
    const tombol = h("button", { type: "button", class: "btn btn-sm", "aria-pressed": "false" }, "Lihat kunci jawaban (dosen)");
    let panel = [];
    tombol.addEventListener("click", async () => {
      if (panel.length) {
        panel.forEach((x) => x.remove());
        panel = [];
        tombol.textContent = "Lihat kunci jawaban (dosen)";
        tombol.setAttribute("aria-pressed", "false");
        info.textContent = "";
        return;
      }
      tombol.disabled = true;
      info.textContent = "Mengambil kunci…";
      const r = await c.ambilKunci();
      tombol.disabled = false;
      if (r.galat) {
        info.textContent = r.galat;
        return;
      }
      kolom.forEach((k, i) => {
        const p = panelKunci(k, r.jawaban[k.id]);
        if (p) {
          medan[i].append(p);
          panel.push(p);
        }
      });
      tombol.textContent = "Sembunyikan kunci jawaban";
      tombol.setAttribute("aria-pressed", "true");
      info.textContent = panel.length ? "Kunci tampil di bawah " + panel.length + " pertanyaan. Sembunyikan sebelum membagikan layar." : "Belum ada kunci untuk pertanyaan di bab ini.";
    });
    barisKunci = h("div", { class: "kunci-baris" }, tombol, info);
  }

  const unduh = h("button", { type: "button", class: "btn btn-primary" }, "Ekspor PDF");
  unduh.addEventListener("click", async () => {
    unduh.disabled = true;
    pesan.textContent = "Menyiapkan PDF";
    try {
      lap.diekspor = new Date().toISOString();
      clearTimeout(timerSimpan);
      simpan();
      const data = { matakuliah: c.mataKuliah.nama, matakuliahId: c.mataKuliah.id, nomor: c.bab, judul: c.judul, nama: c.profil.nama, nim: c.profil.nim, kelas: c.profil.kelas, kolom, jawaban: lap.jawaban, kodeVerifikasi: lap.kode, lampiran: c.lampiran(), lampiranPraktik: c.lampiranPraktik ? c.lampiranPraktik() : null, diekspor: new Date(), judulDokumen: lembarKerja ? "LEMBAR KERJA BAB" : undefined };
      const blob = await buatPdf(data);
      const a = h("a", { href: URL.createObjectURL(blob), download: namaBerkas(data) });
      document.body.append(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 1000);
      const kl = kelengkapan(lap.jawaban, kolom);
      pesan.textContent = "PDF diunduh." + (kl.lengkap ? "" : " Perlu diketahui: " + kl.baik + " dari " + kl.total + " kolom sudah memadai; kamu tetap boleh mengumpulkannya.");
    } catch (e) {
      pesan.textContent = "Gagal membuat PDF: " + e.message;
    } finally {
      unduh.disabled = false;
    }
  });

  const kartu = h(
    "section",
    { class: "card bab-laporan", "aria-label": lembarKerja ? "Lembar kerja" : "Laporan praktikum" },
    h("h3", {}, lembarKerja ? "Lembar kerja" : "Laporan praktikum"),
    h("p", { class: "muted" }, lembarKerja ? "Diskusikan dan kerjakan saat kelas atau sesudahnya, memakai materi hari ini. Ketik sendiri jawabanmu (salin dan tempel dimatikan); jawaban tersimpan otomatis dan bisa diekspor ke PDF kapan saja." : "Laporan selalu terbuka dan bisa diekspor kapan saja, walaupun tantangannya belum lulus atau kodenya masih gagal. Ketik sendiri jawabanmu (salin dan tempel dimatikan); jawaban tersimpan otomatis."),
    barisKunci,
    c.pengantar || null,
    ...medan,
    h("div", { class: "actions" }, unduh, status),
    pesan
  );
  Anticopas.blokirSalinTempel(kartu, {
    lokasi: "laporan",
    kecualikan: c.instruktur,
    saatTempel: () => {
      lap.tempel++;
      c.catatTempel();
      jadwalSimpan();
    },
  });
  // Pulihkan dari server bila ada yang lebih maju (mis. dikerjakan di perangkat lain).
  kartu.terapkanServer = (baris) => {
    lap = Object.assign(laporanKosong(), gabungkan(lap, baris));
    c.store.set(c.kunci, lap);
    pengatur.forEach((f) => f());
  };
  return kartu;
}
