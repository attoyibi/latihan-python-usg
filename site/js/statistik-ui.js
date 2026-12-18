// Tab "Statistik": angka pemakaian seluruh platform untuk ditunjukkan ke luar (misalnya investor).
// Hanya angka gabungan dari fungsi statistik_platform (migrasi 0016); tidak ada nama atau data per orang.
import { h } from "./dom.js";
import * as Auth from "./auth.js";

const angka = (n) => Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 });
const tanggal = (iso) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const namaBulan = (ym) => new Date(ym + "-01T00:00:00").toLocaleDateString("id-ID", { month: "short", year: "2-digit" });

export async function render({ main, kepala, kuliahAktif }) {
  const tunggu = h("section", { class: "card" }, h("p", { class: "muted" }, "Menghitung statistik"));
  main.replaceChildren(kepala, tunggu);
  const { data, error } = await Auth.getClient().rpc("statistik_platform");
  if (!tunggu.isConnected) return; // sudah pindah tab
  if (error) {
    const belumAda = error.code === "42883" || error.code === "PGRST202";
    tunggu.replaceChildren(h("p", { class: "verdict fail" }, belumAda ? "Statistik belum aktif: migrasi 0016_statistik_platform.sql belum dijalankan di Supabase." : Auth.friendly(error)));
    return;
  }
  main.replaceChildren(kepala, lembar(data, kuliahAktif));
}

function lembar(d, kuliahAktif) {
  const bab = kuliahAktif.reduce((n, c) => n + c.materi.length, 0);
  const kartu = (nilai, label, ket) => h("div", { class: "d-stat" }, h("small", { class: "rg-label" }, label), h("strong", {}, nilai), ket ? h("span", { class: "muted" }, ket) : null);
  const jamPerOrang = d.pernah_belajar ? d.jam / d.pernah_belajar : 0;
  const maksJam = Math.max(1, ...d.bulan.map((b) => Number(b.jam)));

  const grafik = d.bulan.length
    ? h("div", { class: "st-grafik" }, d.bulan.map((b) => {
        const isi = h("i", {});
        isi.style.height = Math.max(2, Math.round((b.jam / maksJam) * 120)) + "px";
        return h("div", { class: "st-kolom" }, h("strong", {}, angka(b.jam) + " jam"), isi, h("span", {}, namaBulan(b.bulan)), h("small", { class: "muted" }, angka(b.pengguna) + " pengguna"));
      }))
    : h("p", { class: "muted" }, "Belum ada waktu belajar tercatat.");

  return h(
    "div",
    { class: "st-lembar" },
    h(
      "section",
      { class: "card" },
      h("h3", {}, "Statistik pemakaian platform"),
      h("p", { class: "muted" }, "Per " + tanggal(d.diambil) + (d.sejak ? ", waktu belajar tercatat sejak " + tanggal(d.sejak) : "") + ". Akun dosen tidak dihitung."),
      h(
        "div",
        { class: "d-stats" },
        kartu(angka(d.pengguna), "Pengguna terdaftar", angka(d.pernah_belajar) + " pernah belajar"),
        kartu(angka(d.aktif_30), "Aktif 30 hari", angka(d.aktif_7) + " aktif 7 hari terakhir"),
        kartu(angka(d.jam), "Jam belajar aktif", "rata-rata " + angka(jamPerOrang) + " jam per pengguna"),
        kartu(angka(d.sesi), "Sesi belajar", "minimal 1 menit aktif"),
        kartu(angka(kuliahAktif.length), "Mata kuliah", angka(bab) + " bab materi"),
        kartu(angka(d.selesai), "Bab diselesaikan", "lulus latihan otomatis"),
        kartu(angka(d.jalankan), "Kode dijalankan", angka(d.kirim) + " kali jawaban dikirim")
      )
    ),
    h("section", { class: "card" }, h("h3", {}, "Jam belajar per bulan"), grafik),
    h(
      "section",
      { class: "card" },
      h("h3", {}, "Per mata kuliah"),
      h("div", { class: "tablewrap" }, h("table", { class: "rekap" },
        h("thead", {}, h("tr", {}, ["Mata kuliah", "Pengguna", "Jam belajar", "Bab diselesaikan", "Kode dijalankan"].map((t) => h("th", { scope: "col" }, t)))),
        h("tbody", {}, d.matakuliah.map((m) => h("tr", {}, h("th", { scope: "row" }, m.nama), [m.pengguna, m.jam, m.selesai, m.jalankan].map((v) => h("td", {}, angka(v))))))
      )),
      h("p", { class: "muted" }, "Jam belajar hanya menghitung waktu saat halaman dipakai, bukan sekadar terbuka.")
    ),
    h("button", { type: "button", class: "btn btn-primary st-cetak", onclick: () => window.print() }, "Cetak atau simpan PDF")
  );
}
