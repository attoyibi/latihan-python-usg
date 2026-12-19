// Navigasi tab Ujian instruktur: daftar melayang (ujian dan bagiannya), tombol Perkecil/Buka per kartu ujian, dan tiap
// bagian bisa dilipat. Semuanya tertutup secara bawaan. Dipasang ulang setiap kali tab digambar; yang sudah dibuka diingat
// selama halaman terbuka.
const tertutup = new Map(); // id ujian -> true/false
const terbuka = new Set(); // "id ujian|nama bagian" yang dibuka
let lepas = () => {};

const el = (tag, cls, teks) => Object.assign(document.createElement(tag), { className: cls || '', textContent: teks || '' });
const gulirKe = (x) => x.scrollIntoView({ behavior: 'smooth', block: 'start' });
// Judul bagian = teks pertama h3 (tanpa hitungan di dalam <span>). Wadah remidi diisi belakangan, jadi namanya tetap.
const namaBagian = (x) => (x.matches('[data-remidi]') ? 'Remidi & Susulan' : x.firstChild.textContent.trim().replace(/ peserta$| waktu$/, ''));

// Membungkus tiap bagian (judul h3 dan isinya, atau wadah remidi) dalam <details>. Elemen hanya dipindah, jadi
// pendengar peristiwanya tetap. Kotak pesan tetap di luar supaya selalu terlihat.
function lipatBagian(sec, id) {
  const hasil = [];
  let kini = null;
  for (const x of [...sec.children]) {
    const remidi = x.matches('[data-remidi]');
    if (x.matches('h3') || remidi) {
      const nama = namaBagian(x);
      const kunci = `${id}|${nama}`;
      const d = el('details', 'uj-bagian');
      const s = el('summary');
      x.before(d);
      d.append(s);
      if (remidi) { s.append(el('h3', '', nama)); d.append(x); } else s.append(x);
      d.open = terbuka.has(kunci);
      d.addEventListener('toggle', () => { if (d.open) terbuka.add(kunci); else terbuka.delete(kunci); });
      hasil.push({ x: d, nama });
      kini = remidi ? null : d;
    } else if (x.matches('[data-pesan]') || x.matches('.task-head')) kini = null;
    else if (kini) kini.append(x);
  }
  return hasil;
}

export function pasangNavigasi(isi, daftar) {
  lepas();
  const nav = el('nav', 'uj-nav');
  nav.setAttribute('aria-label', 'Bagian ujian');
  const tombol = el('button', 'btn btn-primary btn-sm uj-nav-tombol', 'Daftar bagian');
  tombol.type = 'button';
  tombol.addEventListener('click', () => nav.classList.toggle('uj-nav-buka'));

  const kartu = [...isi.querySelectorAll(':scope > [data-ujian]')].map((sec) => {
    const u = daftar.find((x) => x.id === sec.dataset.ujian);
    const nama = u.latihan ? 'Simulasi' : u.remidiDari ? `${u.jenis} Remidi` : u.jenis;

    const lipat = el('button', 'btn btn-sm uj-lipat');
    lipat.type = 'button';
    const atur = (tutup) => {
      tertutup.set(u.id, tutup);
      sec.classList.toggle('uj-tutup', tutup);
      lipat.textContent = tutup ? 'Buka' : 'Perkecil';
      lipat.setAttribute('aria-expanded', String(!tutup));
    };
    lipat.addEventListener('click', () => atur(!sec.classList.contains('uj-tutup')));
    sec.querySelector('.task-head').append(lipat);
    atur(tertutup.has(u.id) ? tertutup.get(u.id) : true);

    const ke = (target) => () => { atur(false); nav.classList.remove('uj-nav-buka'); gulirKe(target); };
    const judul = el('button', 'uj-nav-ujian', nama);
    judul.type = 'button';
    judul.addEventListener('click', ke(sec));
    const sub = el('div', 'uj-nav-sub');
    const bagian = lipatBagian(sec, u.id).map(({ x, nama: judulBagian }) => {
      const b = el('button', '', judulBagian);
      b.type = 'button';
      b.addEventListener('click', () => { x.open = true; ke(x)(); });
      sub.append(b);
      return { x, b };
    });
    nav.append(judul, sub);
    return { sec, judul, sub, bagian };
  });
  isi.append(nav, tombol);

  // Tandai yang sedang dilihat; hanya ujian itu yang menampilkan sub-bagiannya.
  const tandai = () => {
    if (!isi.isConnected) { lepas(); return; }
    const lewat = (x) => x.getClientRects().length > 0 && x.getBoundingClientRect().top < 160;
    const kini = [...kartu].reverse().find((k) => lewat(k.sec)) || kartu[0];
    for (const k of kartu) {
      k.judul.classList.toggle('aktif', k === kini);
      k.sub.hidden = k !== kini;
      const b = [...k.bagian].reverse().find((s) => lewat(s.x));
      k.bagian.forEach((s) => s.b.classList.toggle('aktif', s === b));
    }
  };
  addEventListener('scroll', tandai, { passive: true });
  isi.addEventListener('click', tandai);
  lepas = () => removeEventListener('scroll', tandai);
  tandai();
}
