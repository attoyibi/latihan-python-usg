// Pemeriksa tata letak slide, dijalankan di console browser (atau alat uji browser) pada halaman presentasi dalam mode
// tayang. Hasilnya daftar slide yang isinya keluar bidang, teks diagram yang keluar kotaknya, atau huruf diagram terlalu kecil.
//   const { periksaTata } = await import('/__alat/periksa_tata_presentasi.js')  atau tempel isi berkas ini lalu panggil periksaTata()
window.periksaTata = function periksaTata() {
  const temuan = [];
  const lembar = [...document.querySelectorAll('.pr-slide')];
  const semula = lembar.findIndex((el) => el.classList.contains('aktif'));
  lembar.forEach((el, i) => {
    lembar.forEach((x) => x.classList.toggle('aktif', x === el));
    el.querySelectorAll('.tunda').forEach((x) => x.classList.remove('tunda'));
    const bidang = el.getBoundingClientRect();
    const s = bidang.width / 1280;
    const isi = el.querySelector('.pr-isi');
    const bawah = el.querySelector('footer').getBoundingClientRect().top;
    // Isi yang keluar dari bidang slide atau menabrak kaki.
    let lebih = 0;
    isi.querySelectorAll('*').forEach((x) => {
      if (x.closest('svg') && x.tagName !== 'svg') return;
      const r = x.getBoundingClientRect();
      if (!r.width) return;
      lebih = Math.max(lebih, (r.bottom - bawah) / s, (r.right - bidang.right) / s);
    });
    if (lebih > 2) temuan.push(`slide ${i + 1}: isi keluar bidang ${Math.round(lebih)} px`);
    el.querySelectorAll('.d-butir').forEach((g) => {
      // Diagram batang menaruh teks di luar batangnya; yang diperiksa hanya agar tidak keluar bidang gambar.
      const svg = g.ownerSVGElement;
      const batang = g.querySelector(':scope > text') === g.firstElementChild;
      const kotak = batang ? svg.viewBox.baseVal : g.querySelector(':scope > rect, :scope > path').getBBox();
      g.querySelectorAll('text').forEach((t) => {
        const b = t.getBBox();
        const luar = Math.max(kotak.x - b.x, b.x + b.width - kotak.x - kotak.width, kotak.y - b.y, b.y + b.height - kotak.y - kotak.height);
        if (luar > 3) temuan.push(`slide ${i + 1}: teks "${t.textContent.slice(0, 30)}" keluar kotak ${Math.round(luar)} px`);
        if (Number(t.getAttribute('font-size')) < 13) temuan.push(`slide ${i + 1}: huruf kecil (${t.getAttribute('font-size')}) pada "${t.textContent.slice(0, 30)}"`);
      });
    });
    // Teks komik: balon tidak boleh keluar panel.
    el.querySelectorAll('.pr-komik svg').forEach((svg) => {
      svg.querySelectorAll('text').forEach((t) => {
        const b = t.getBBox();
        if (b.x < 0 || b.x + b.width > svg.viewBox.baseVal.width || b.y + b.height > 340) temuan.push(`slide ${i + 1}: teks komik keluar panel "${t.textContent.slice(0, 30)}"`);
      });
      // Balon yang menutupi wajah tokoh (wajah berada pada y 209 ke bawah).
      svg.querySelectorAll('rect[rx="16"]').forEach((r) => { if (Number(r.getAttribute('y')) + Number(r.getAttribute('height')) > 212) temuan.push(`slide ${i + 1}: balon menutupi tokoh`); });
    });
  });
  lembar.forEach((x, i) => x.classList.toggle('aktif', i === semula));
  return temuan;
};
