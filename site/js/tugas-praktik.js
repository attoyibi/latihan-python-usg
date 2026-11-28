// Tugas praktik di lembar kerja: peserta (pemula) memilih satu solusi, lalu membuatnya secara teknis dengan bantuan.
// Tiga bentuk (kolom "jenis" di materi.json):
//   alur  : menyusun flowchart dari balok (sebelum keputusan, keputusan, cabang Ya dan Tidak, sesudahnya)
//   rakit : memasang balok ke tempat-tempat berurutan (rencana per bulan, rantai sensor sampai tindakan)
//   atur  : menetapkan pengaturan (matriks hak akses, isi formulir), bisa dengan pratinjau formulir
// Hasilnya disimpan sebagai teks JSON di jawaban laporan. Bagian atas berisi fungsi murni (diuji tools/uji_kasus.mjs).
import { h } from "./dom.js";

export const ALASAN_MIN = 20;
export const BENTUK = { oval: "mulai atau selesai", io: "data masuk atau keluar", proses: "proses", putus: "keputusan Ya/Tidak" };
export const TEMPAT = [
  ["atas", "Awal (sebelum keputusan)"],
  ["putus", "Keputusan"],
  ["ya", "Cabang Ya"],
  ["tidak", "Cabang Tidak"],
  ["bawah", "Sesudah kedua cabang"],
];
const DAFTAR_ALUR = ["atas", "ya", "tidak", "bawah"];
const punya = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Semua kunci isian bentuk "atur": baris biasa dan sel matriks ("peran.data"). */
export const kunciAtur = (kolom) => [
  ...(kolom.matriks ? kolom.matriks.baris.flatMap((b) => kolom.matriks.kolom.map((c) => ({ id: b.id + "." + c.id, label: b.nama + " – " + c.nama, pilihan: kolom.matriks.pilihan }))) : []),
  ...(kolom.baris || []).map((b) => ({ id: b.id, label: b.nama, pilihan: b.pilihan })),
];

export function kosong(kolom) {
  if (kolom.jenis === "alur") return { s: "", a: "", atas: [], putus: null, ya: [], tidak: [], bawah: [] };
  if (kolom.jenis === "rakit") return { s: "", a: "", isi: Object.fromEntries(kolom.tempat.map((t) => [t.id, []])) };
  return { s: "", a: "", pilih: {} };
}

/** Membaca isian tersimpan; yang tidak dikenal dibuang. */
export function baca(kolom, teks) {
  const hasil = kosong(kolom);
  let d;
  try {
    d = JSON.parse(teks || "{}");
  } catch {
    return hasil;
  }
  if (!d || typeof d !== "object") return hasil;
  if (kolom.solusi.some((x) => x.id === d.s)) hasil.s = d.s;
  if (typeof d.a === "string") hasil.a = d.a;
  if (kolom.jenis === "alur") {
    const sah = (id) => punya(kolom.blok, id);
    for (const k of DAFTAR_ALUR) if (Array.isArray(d[k])) hasil[k] = d[k].filter((id) => sah(id) && kolom.blok[id][1] !== "putus");
    if (sah(d.putus) && kolom.blok[d.putus][1] === "putus") hasil.putus = d.putus;
  } else if (kolom.jenis === "rakit") {
    for (const t of kolom.tempat) {
      const ids = d.isi && Array.isArray(d.isi[t.id]) ? d.isi[t.id] : [];
      hasil.isi[t.id] = ids.filter((id) => punya(kolom.blok, id) && (!kolom.blok[id][1] || kolom.blok[id][1] === t.id)).slice(0, t.maks);
    }
  } else {
    for (const k of kunciAtur(kolom)) if (d.pilih && k.pilihan.some((p) => p.id === d.pilih[k.id])) hasil.pilih[k.id] = d.pilih[k.id];
  }
  return hasil;
}

export const terpasang = (kolom, d) =>
  kolom.jenis === "alur" ? [...d.atas, ...(d.putus ? [d.putus] : []), ...d.ya, ...d.tidak, ...d.bawah] : kolom.jenis === "rakit" ? kolom.tempat.flatMap((t) => d.isi[t.id]) : Object.values(d.pilih);

export const tulis = (kolom, d) => (d.s || d.a.trim() || terpasang(kolom, d).length ? JSON.stringify(d) : "");

const namaBalok = (kolom, ids) => ids.map((id) => "“" + kolom.blok[id][0] + "”").join(", ");

function lolos(kolom, d, r) {
  const urut = terpasang(kolom, d);
  if (r.jenis === "awal") return d.atas[0] === r.blok;
  if (r.jenis === "akhir") return d.bawah.length > 0 && d.bawah[d.bawah.length - 1] === r.blok;
  if (r.jenis === "keputusan") return !!d.putus;
  if (r.jenis === "duaCabang") return d.ya.length > 0 && d.tidak.length > 0;
  if (r.jenis === "sebelum") return urut.includes(r.a) && urut.includes(r.b) && urut.indexOf(r.a) < urut.indexOf(r.b);
  if (r.jenis === "cabangYa") return d.putus === r.putus && d.ya.includes(r.blok) && ![...d.atas, ...d.tidak, ...d.bawah].includes(r.blok);
  if (r.jenis === "tanpa") return urut.length > 0 && !urut.some((id) => r.blok.includes(id));
  if (r.jenis === "ada") return urut.some((id) => r.blok.includes(id));
  if (r.jenis === "isi") return r.di.every((k) => d.isi[k] && d.isi[k].length > 0);
  // "pilih": tiap tempat atau baris yang disebut sudah diisi, dan semua isinya termasuk yang diperbolehkan.
  if (r.jenis === "pilih")
    return r.di.every((k) => {
      const v = kolom.jenis === "rakit" ? d.isi[k] || [] : d.pilih[k] ? [d.pilih[k]] : [];
      return v.length > 0 && v.every((x) => r.boleh.includes(x));
    });
  return false;
}

/** Daftar pemeriksaan: [{ok, teks, saran}]. Petunjuk untuk pemula, bukan penilaian. */
export function periksa(kolom, d) {
  const hasil = [
    { ok: !!d.s, teks: "Satu solusi sudah dipilih", saran: "Pilih solusi di Langkah A." },
    { ok: d.a.trim().length >= ALASAN_MIN, teks: "Alasan memilih sudah ditulis", saran: "Tulis alasan minimal " + ALASAN_MIN + " huruf, kaitkan dengan bukti." },
  ];
  for (const r of kolom.aturan) {
    const ok = lolos(kolom, d, r);
    const salah = !ok && r.jenis === "tanpa" ? terpasang(kolom, d).filter((id) => r.blok.includes(id)) : [];
    hasil.push({ ok, teks: r.teks, saran: salah.length ? r.saran + " Periksa: " + namaBalok(kolom, salah) + "." : r.saran });
  }
  return hasil;
}

export const lulus = (kolom, teks) => periksa(kolom, baca(kolom, teks)).filter((x) => x.ok).length;

const labelPilihan = (k, d) => (k.pilihan.find((p) => p.id === d.pilih[k.id]) || {}).nama || "-";

/** Baris teks untuk PDF. */
export function ringkas(kolom, teks) {
  const d = baca(kolom, teks);
  const solusi = kolom.solusi.find((x) => x.id === d.s);
  const baris = ["Solusi dipilih: " + (solusi ? solusi.nama : "-"), "Alasan: " + (d.a.trim() || "-")];
  if (kolom.jenis === "alur") {
    for (const [k, judul] of TEMPAT) {
      const ids = k === "putus" ? (d.putus ? [d.putus] : []) : d[k];
      baris.push(judul + ": " + (ids.length ? ids.map((id) => kolom.blok[id][0] + " (" + BENTUK[kolom.blok[id][1]] + ")").join(" -> ") : "-"));
    }
  } else if (kolom.jenis === "rakit") {
    for (const t of kolom.tempat) baris.push(t.nama + ": " + (d.isi[t.id].length ? d.isi[t.id].map((id) => kolom.blok[id][0]).join("; ") : "-"));
  } else for (const k of kunciAtur(kolom)) baris.push(k.label + ": " + labelPilihan(k, d));
  const p = periksa(kolom, d);
  baris.push("Pemeriksaan susunan: " + p.filter((x) => x.ok).length + " dari " + p.length + " terpenuhi.");
  return baris;
}

// ---------- gambar ----------

const panah = () => h("div", { class: "fc-panah", "aria-hidden": "true" }, "↓");

/** Menggambar flowchart. opsi.zona(kunci, judul, anak) membungkus tiap tempat; opsi.alat(kunci, i, n) tombol tiap balok. */
export function gambarAlur(blok, d, opsi = {}) {
  const zona = opsi.zona || ((_, __, anak) => h("div", { class: "fc-zona" }, anak));
  const bagian = (k) => {
    const ids = k === "putus" ? (d.putus ? [d.putus] : []) : d[k];
    const anak = [];
    ids.forEach((id, i) => {
      if (i) anak.push(panah());
      anak.push(h("div", { class: "fc-baris" }, h("div", { class: "fc-balok " + blok[id][1], title: BENTUK[blok[id][1]] }, h("span", {}, blok[id][0])), opsi.alat ? opsi.alat(k, i, ids.length) : null));
    });
    return zona(k, TEMPAT.find((x) => x[0] === k)[1], anak);
  };
  return h(
    "div",
    { class: "fc" },
    bagian("atas"),
    panah(),
    bagian("putus"),
    h("div", { class: "fc-cabang" }, h("div", {}, h("b", {}, "Ya ↓"), bagian("ya")), h("div", {}, h("b", {}, "Tidak ↓"), bagian("tidak"))),
    panah(),
    bagian("bawah")
  );
}

/** Menggambar tempat-tempat bentuk "rakit". */
export function gambarRakit(kolom, d, opsi = {}) {
  return h(
    "div",
    { class: "rk" + (kolom.rantai ? " rantai" : "") },
    kolom.tempat.map((t, n) => {
      const anak = (d.isi[t.id] || []).map((id, i) => h("div", { class: "rk-balok" }, h("span", {}, kolom.blok[id][0]), opsi.alat ? opsi.alat(t.id, i) : null));
      const kepala = opsi.kepala ? opsi.kepala(t, n) : h("b", { class: "rk-judul" }, t.nama);
      return h("div", { class: "rk-tempat" + (opsi.aktif === t.id ? " aktif" : "") }, kepala, anak.length ? anak : h("p", { class: "fc-isi-kosong" }, "Belum diisi"));
    })
  );
}

const tabelBaca = (kepala, baris) => h("div", { class: "tb-bungkus" }, h("table", { class: "tb tb-baca" }, h("thead", {}, h("tr", {}, kepala.map((k) => h("th", { scope: "col" }, h("b", {}, k))))), h("tbody", {}, baris.map((r) => h("tr", {}, r.map((x, i) => h("td", { "data-label": kepala[i] }, x)))))));

/** Tampilan hanya-baca untuk dashboard dosen. */
export function tampilBaca(kolom, teks) {
  const d = baca(kolom, teks);
  const awal = ringkas(kolom, teks).filter((x) => /^(Solusi|Alasan|Pemeriksaan)/.test(x)).map((x) => h("p", {}, x));
  const isi = kolom.jenis === "alur" ? gambarAlur(kolom.blok, d) : kolom.jenis === "rakit" ? gambarRakit(kolom, d) : tabelBaca(["Pengaturan", "Pilihan"], kunciAtur(kolom).map((k) => [k.label, labelPilihan(k, d)]));
  return h("div", {}, awal, isi);
}

function contohEl(kolom) {
  const c = kolom.contoh;
  if (kolom.jenis === "alur") return gambarAlur(c.blok, c.susunan);
  if (kolom.jenis === "rakit") return gambarRakit(c, { isi: c.isi });
  return tabelBaca(c.kepala, c.baris);
}

// ---------- penyusun ----------

const tombolAlat = (teks, label, aksi, mati) => {
  const t = h("button", { type: "button", class: "fc-alat", "aria-label": label, title: label, onclick: aksi }, teks);
  if (mati) t.disabled = true;
  return t;
};

// Meja kerja tiap bentuk. s: { d, aktif, ganti(fokus) }.
function mejaAlur(kolom, s) {
  const d = s.d;
  if (!TEMPAT.some((t) => t[0] === s.aktif)) s.aktif = "atas";
  const tambah = (id) => {
    if (kolom.blok[id][1] === "putus") {
      d.putus = id;
      s.aktif = "ya";
    } else {
      if (s.aktif === "putus") s.aktif = "atas";
      d[s.aktif].push(id);
    }
    s.ganti('[data-balok="' + id + '"]');
  };
  const sudah = new Set(terpasang(kolom, d));
  const palet = h(
    "div",
    { class: "fc-palet" },
    h("p", { class: "fc-judul" }, "Balok yang tersedia"),
    h("p", { class: "muted" }, "Dimasukkan ke: ", h("strong", {}, TEMPAT.find((x) => x[0] === s.aktif)[1]), ". Tidak semua balok perlu dipakai."),
    Object.keys(BENTUK).map((b) =>
      h(
        "div",
        { class: "fc-kelompok" },
        h("small", {}, BENTUK[b]),
        h("div", {}, kolom.urutan.filter((id) => kolom.blok[id][1] === b).map((id) => {
          const t = h("button", { type: "button", class: "fc-balok kecil " + b, "data-balok": id, onclick: () => tambah(id) }, h("span", {}, kolom.blok[id][0]));
          if (sudah.has(id)) t.disabled = true;
          return t;
        }))
      )
    )
  );
  const alat = (k, i, n) => {
    const geser = (ke) => {
      const [x] = d[k].splice(i, 1);
      d[k].splice(ke, 0, x);
      s.ganti();
    };
    return h(
      "div",
      { class: "fc-alat-baris" },
      k === "putus" ? null : tombolAlat("↑", "Naikkan", () => geser(i - 1), i === 0),
      k === "putus" ? null : tombolAlat("↓", "Turunkan", () => geser(i + 1), i === n - 1),
      tombolAlat("✕", "Keluarkan", () => {
        if (k === "putus") d.putus = null;
        else d[k].splice(i, 1);
        s.aktif = k;
        s.ganti();
      })
    );
  };
  const zona = (k, judul, anak) =>
    h(
      "div",
      { class: "fc-zona" + (s.aktif === k ? " aktif" : "") },
      h("button", { type: "button", class: "fc-taruh", "aria-pressed": String(s.aktif === k), "data-zona": k, onclick: () => { s.aktif = k; s.ganti('[data-zona="' + k + '"]', true); } }, (s.aktif === k ? "● " : "+ ") + judul),
      anak.length ? anak : h("p", { class: "fc-isi-kosong" }, k === "putus" ? "Klik balok keputusan (belah ketupat)." : "Klik tulisan di atas, lalu klik balok.")
    );
  return h("div", { class: "fc-meja" }, palet, h("div", { class: "fc-kanvas" }, h("p", { class: "fc-judul" }, "Flowchart-mu"), gambarAlur(kolom.blok, d, { zona, alat })));
}

function mejaRakit(kolom, s) {
  const d = s.d;
  const khusus = Object.values(kolom.blok).some((b) => b[1]); // tiap balok sudah punya tempatnya
  if (!kolom.tempat.some((t) => t.id === s.aktif)) s.aktif = kolom.tempat[0].id;
  const tambah = (id) => {
    const tujuan = kolom.blok[id][1] || s.aktif;
    const t = kolom.tempat.find((x) => x.id === tujuan);
    if (t.maks === 1) d.isi[tujuan] = [id];
    else if (d.isi[tujuan].length < t.maks) d.isi[tujuan].push(id);
    s.aktif = tujuan;
    s.ganti('[data-balok="' + id + '"]');
  };
  const sudah = new Set(terpasang(kolom, d));
  const tombol = (id) => {
    const t = h("button", { type: "button", class: "rk-pilih", "data-balok": id, "aria-pressed": String(sudah.has(id)), onclick: () => tambah(id) }, kolom.blok[id][0]);
    if (sudah.has(id)) t.disabled = true;
    return t;
  };
  const palet = h(
    "div",
    { class: "fc-palet" },
    h("p", { class: "fc-judul" }, "Balok yang tersedia"),
    khusus
      ? [h("p", { class: "muted" }, "Pilih satu balok untuk tiap mata rantai. Klik balok lain untuk menggantinya."), ...kolom.tempat.map((t) => h("div", { class: "fc-kelompok" }, h("small", {}, t.nama), h("div", {}, kolom.urutan.filter((id) => kolom.blok[id][1] === t.id).map(tombol))))]
      : [h("p", { class: "muted" }, "Dimasukkan ke: ", h("strong", {}, kolom.tempat.find((t) => t.id === s.aktif).nama), ". Tidak semua balok perlu dipakai."), h("div", { class: "fc-kelompok" }, h("div", {}, kolom.urutan.map(tombol)))]
  );
  const kanvas = gambarRakit(kolom, d, {
    aktif: khusus ? null : s.aktif,
    kepala: (t) => (khusus ? h("b", { class: "rk-judul" }, t.nama) : h("button", { type: "button", class: "fc-taruh", "aria-pressed": String(s.aktif === t.id), "data-zona": t.id, onclick: () => { s.aktif = t.id; s.ganti('[data-zona="' + t.id + '"]', true); } }, (s.aktif === t.id ? "● " : "+ ") + t.nama)),
    alat: (tid, i) => tombolAlat("✕", "Keluarkan", () => { d.isi[tid].splice(i, 1); s.aktif = tid; s.ganti(); }),
  });
  return h("div", { class: "fc-meja" }, palet, h("div", { class: "fc-kanvas" }, h("p", { class: "fc-judul" }, "Rancanganmu"), kanvas));
}

function mejaAtur(kolom, s) {
  const d = s.d;
  const pilih = (k, v) => {
    if (v) d.pilih[k] = v;
    else delete d.pilih[k];
    s.ganti('[data-kunci="' + k + '"][data-nilai="' + v + '"]');
  };
  const m = kolom.matriks;
  const matriks = m
    ? h(
        "div",
        { class: "at-matriks" },
        h("p", { class: "fc-judul" }, m.judul),
        h(
          "div",
          { class: "tb-bungkus" },
          h(
            "table",
            { class: "tb at-tabel" },
            h("thead", {}, h("tr", {}, h("th", { scope: "col" }, h("b", {}, m.sudut)), m.kolom.map((c) => h("th", { scope: "col" }, h("b", {}, c.nama))))),
            h("tbody", {}, m.baris.map((b) => h("tr", {}, h("th", { scope: "row" }, b.nama), m.kolom.map((c) => {
              const k = b.id + "." + c.id;
              const sel = h("select", { "aria-label": b.nama + ", " + c.nama, "data-kunci": k, onchange: (e) => pilih(k, e.target.value) }, h("option", { value: "" }, "Pilih…"), m.pilihan.map((p) => h("option", { value: p.id }, p.nama)));
              sel.value = d.pilih[k] || "";
              return h("td", { "data-label": c.nama }, sel);
            }))))
          )
        )
      )
    : null;
  const baris = h(
    "div",
    { class: "at-daftar" },
    kolom.judulBaris ? h("p", { class: "fc-judul" }, kolom.judulBaris) : null,
    (kolom.baris || []).map((b) =>
      h(
        "div",
        { class: "at-baris", role: "group", "aria-label": b.nama },
        h("span", {}, b.nama),
        h("div", {}, b.pilihan.map((p) => h("button", { type: "button", class: "rk-pilih", "aria-pressed": String(d.pilih[b.id] === p.id), "data-kunci": b.id, "data-nilai": p.id, onclick: () => pilih(b.id, p.id) }, p.nama)))
      )
    )
  );
  let pratinjau = null;
  if (kolom.pratinjau) {
    const isian = kolom.baris.filter((b) => b.isian && (d.pilih[b.id] === "wajib" || d.pilih[b.id] === "boleh"));
    const catatan = kolom.baris.filter((b) => !b.isian && b.tampil && b.tampil[d.pilih[b.id]]).map((b) => b.tampil[d.pilih[b.id]]);
    pratinjau = h(
      "div",
      { class: "at-hp" },
      h("p", { class: "fc-judul" }, kolom.pratinjau),
      isian.length ? isian.map((b) => h("div", { class: "at-isian" }, h("span", {}, b.nama, d.pilih[b.id] === "wajib" ? h("b", {}, " *") : h("small", {}, " (boleh kosong)")), h("i", {}))) : h("p", { class: "fc-isi-kosong" }, "Isian yang kamu pilih muncul di sini."),
      catatan.map((x) => h("p", { class: "at-catatan" }, x))
    );
  }
  return h("div", { class: "at-meja" + (pratinjau ? " dua" : "") }, h("div", {}, matriks, baris), pratinjau);
}

const MEJA = { alur: mejaAlur, rakit: mejaRakit, atur: mejaAtur };
const JUDUL_B = { alur: "Susun flowchart solusi itu", rakit: "Rakit rancangan solusi itu", atur: "Atur solusi itu secara teknis" };

/**
 * @returns {{el: HTMLElement, set(teks: string): void}}
 *   ubah(teks) dipanggil setiap isian berubah; siapkanAlasan(textarea) memasang pencatat ketikan dan simpan saat blur.
 */
export function penyusun(kolom, awal, ubah, siapkanAlasan) {
  const s = { d: baca(kolom, awal), aktif: "", ganti: (fokus, tanpaSimpan) => perbarui(!tanpaSimpan, fokus) };
  let tampilHasil = false;
  const akar = h("div", { class: "fc-susun" });
  const alasan = h("textarea", { class: "input", rows: "2", autocomplete: "off", spellcheck: "true", "aria-label": "Alasan memilih solusi", placeholder: "Saya memilih solusi ini karena dari bukti terlihat…" });
  if (siapkanAlasan) siapkanAlasan(alasan);
  const meja = h("div", {});
  const hasil = h("div", { class: "fc-hasil", "aria-live": "polite" });
  const kabari = () => ubah(tulis(kolom, s.d));
  alasan.addEventListener("input", () => {
    s.d.a = alasan.value;
    kabari();
    if (tampilHasil) gambarHasil();
  });

  const pilihan = kolom.solusi.map((x) => {
    const radio = h("input", { type: "radio", name: "solusi-" + kolom.id, value: x.id });
    radio.addEventListener("change", () => {
      s.d.s = x.id;
      perbarui(true);
    });
    return { x, radio, el: h("label", { class: "fc-solusi" }, radio, h("span", {}, h("strong", {}, x.nama), h("small", {}, x.ket), h("em", {}, x.biaya))) };
  });

  function gambarHasil() {
    if (!tampilHasil) return hasil.replaceChildren();
    const p = periksa(kolom, s.d);
    const n = p.filter((x) => x.ok).length;
    hasil.replaceChildren(
      h("strong", {}, n === p.length ? "Susunanmu memenuhi semua pemeriksaan. Telusuri sekali lagi dan jelaskan ke temanmu." : n + " dari " + p.length + " pemeriksaan terpenuhi. Perbaiki yang bertanda ✕."),
      h("ul", {}, p.map((x) => h("li", { class: x.ok ? "ok" : "belum" }, h("b", {}, x.ok ? "✓" : "✕"), h("span", {}, x.teks, x.ok ? null : h("small", {}, x.saran)))))
    );
  }

  function perbarui(simpan, fokus) {
    pilihan.forEach((p) => {
      p.radio.checked = s.d.s === p.x.id;
      p.el.classList.toggle("dipilih", s.d.s === p.x.id);
    });
    meja.replaceChildren(MEJA[kolom.jenis](kolom, s));
    gambarHasil();
    if (simpan) kabari();
    if (fokus) {
      const el = akar.querySelector(fokus + ":not([disabled])") || akar.querySelector(".fc-palet button:not([disabled])");
      if (el) el.focus({ preventScroll: true });
    }
  }

  const bantuan = h(
    "div",
    { class: "tb-bantu dua", hidden: "" },
    h("strong", {}, "Cara mengerjakan, selangkah demi selangkah"),
    h("ol", {}, kolom.langkah.map((x) => h("li", {}, x))),
    h("strong", {}, "Contoh dari kasus lain (" + kolom.contoh.judul + ")"),
    contohEl(kolom)
  );
  const buka = h("button", { type: "button", class: "btn btn-sm", "aria-expanded": "false" }, "Tunjukkan bantuan menyusun");
  buka.addEventListener("click", () => {
    bantuan.hidden = !bantuan.hidden;
    buka.setAttribute("aria-expanded", String(!bantuan.hidden));
    buka.textContent = bantuan.hidden ? "Tunjukkan bantuan menyusun" : "Sembunyikan bantuan";
  });
  const cek = h("button", { type: "button", class: "btn btn-sm btn-primary", onclick: () => { tampilHasil = true; gambarHasil(); } }, "Periksa susunanku");
  const ulang = h("button", {
    type: "button",
    class: "btn btn-sm btn-ghost",
    onclick: () => {
      if (!confirm("Susunanmu akan dikosongkan. Solusi dan alasanmu tetap. Lanjutkan?")) return;
      s.d = Object.assign(kosong(kolom), { s: s.d.s, a: s.d.a });
      s.aktif = "";
      tampilHasil = false;
      perbarui(true);
    },
  }, "Kosongkan susunan");

  akar.append(
    h("p", { class: "fc-langkah" }, h("b", {}, "A"), "Pilih satu solusi untuk dikerjakan"),
    h("div", { class: "fc-solusi-daftar", role: "radiogroup", "aria-label": "Pilihan solusi" }, pilihan.map((p) => p.el)),
    alasan,
    h("p", { class: "fc-langkah" }, h("b", {}, "B"), JUDUL_B[kolom.jenis]),
    meja,
    h("p", { class: "fc-langkah" }, h("b", {}, "C"), "Periksa sendiri, lalu perbaiki"),
    h("div", { class: "tb-aksi" }, cek, buka, ulang),
    hasil,
    bantuan
  );
  alasan.value = s.d.a;
  perbarui(false);

  return {
    el: akar,
    set(teks) {
      if (akar.contains(document.activeElement)) return;
      s.d = baca(kolom, teks);
      alasan.value = s.d.a;
      perbarui(false);
    },
  };
}
