// Lonceng pemberitahuan di kepala halaman: saat ini isinya hasil ujian yang sudah diterbitkan untuk akun ini
// (fungsi ujian_hasil_daftar, migrasi 0014). Bila server belum siap, lonceng disembunyikan.
import { h, $ } from "./dom.js";
import { hasilDaftar } from "./ujian/server.js";

const JEDA_MS = 60000;
let daftar = [];
let siapa = null;
let terakhir = 0;
let berjalan = false;
let terpasang = false;

const waktu = (iso) => (iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const alamat = (x) => "#k/" + x.matakuliah_id + "/ujian/" + x.ujian_id + "/hasil";

function tutup() {
  $("#notifPanel").hidden = true;
  $("#notifBtn").setAttribute("aria-expanded", "false");
}

function gambar() {
  const baru = daftar.filter((x) => !x.dibaca).length;
  const badge = $("#notifBadge");
  badge.hidden = !baru;
  badge.textContent = baru > 9 ? "9+" : String(baru);
  $("#notifBtn").setAttribute("aria-label", baru ? "Pemberitahuan, " + baru + " belum dibaca" : "Pemberitahuan");
  $("#notifPanel").replaceChildren(
    h("strong", {}, "Pemberitahuan"),
    ...(daftar.length
      ? daftar.map((x) =>
          h("a", { class: "notif-item" + (x.dibaca ? "" : " baru"), href: alamat(x), onclick: tutup },
            h("span", {}, "Hasil " + (x.judul || "ujian") + " sudah terbit"),
            h("small", {}, waktu(x.disetujui_pada) + " · Lihat laporan hasil")))
      : [h("p", { class: "muted" }, "Belum ada pemberitahuan.")])
  );
}

function pasang() {
  if (terpasang) return;
  terpasang = true;
  $("#notifBtn").addEventListener("click", () => {
    const buka = $("#notifPanel").hidden;
    $("#notifPanel").hidden = !buka;
    $("#notifBtn").setAttribute("aria-expanded", String(buka));
    if (buka) segarkan(siapa, true);
  });
  document.addEventListener("click", (e) => {
    if (!$("#notif").contains(e.target)) tutup();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") tutup();
  });
  window.addEventListener("hashchange", tutup);
  window.addEventListener("hasil-dibaca", () => segarkan(siapa, true));
  // Hasil yang baru diterbitkan muncul tanpa muat ulang saat peserta kembali ke tab ini.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && siapa) segarkan(siapa);
  });
}

/** userId = id akun yang sudah masuk dan berprofil, atau null untuk menyembunyikan lonceng. */
export async function segarkan(userId, paksa) {
  const kotak = $("#notif");
  if (!kotak) return;
  pasang();
  if (userId !== siapa) {
    siapa = userId;
    daftar = [];
    terakhir = 0;
    kotak.hidden = true;
    tutup();
  }
  if (!userId || berjalan || (!paksa && Date.now() - terakhir < JEDA_MS)) return;
  berjalan = true;
  try {
    const hasil = await hasilDaftar();
    if (userId !== siapa) return;
    daftar = Array.isArray(hasil) ? hasil : [];
    terakhir = Date.now();
    kotak.hidden = false;
    gambar();
  } catch (e) {
    if (e.jenis === "belum-siap") kotak.hidden = true; // migrasi 0014 belum dijalankan
  } finally {
    berjalan = false;
  }
}
