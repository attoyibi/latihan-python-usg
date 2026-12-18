// Navigasi tab Ujian instruktur: daftar melayang (ujian dan bagiannya) dan tombol Perkecil/Buka per kartu ujian.
// Dipasang ulang setiap kali tab digambar; keadaan perkecil disimpan selama halaman terbuka.
const tertutup = new Map(); // id ujian -> true/false (bawaan: simulasi diperkecil)
let lepas = () => {};

const el = (tag, cls, teks) => Object.assign(document.createElement(tag), { className: cls || '', textContent: teks || '' });
const gulirKe = (x) => x.scrollIntoView({ behavior: 'smooth', block: 'start' });
// Judul bagian = teks pertama h3 (tanpa hitungan di dalam <span>). Wadah remidi diisi belakangan, jadi namanya tetap.
const namaBagian = (x) => (x.matches('[data-remidi]') ? 'Remidi & Susulan' : x.firstChild.textContent.trim().replace(/ peserta$| waktu$/, ''));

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
    atur(tertutup.has(u.id) ? tertutup.get(u.id) : !!u.latihan);

    const ke = (target) => () => { atur(false); nav.classList.remove('uj-nav-buka'); gulirKe(target); };
    const judul = el('button', 'uj-nav-ujian', nama);
    judul.type = 'button';
    judul.addEventListener('click', ke(sec));
    const sub = el('div', 'uj-nav-sub');
    const bagian = [...sec.querySelectorAll(':scope > h3, :scope > [data-remidi]')].map((x) => {
      const b = el('button', '', namaBagian(x));
      b.type = 'button';
      b.addEventListener('click', ke(x));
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
