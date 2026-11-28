// Penayang materi presentasi (#k/<mk>/presentasi/bab-N): mode tayang untuk dibagikan di layar (panah, layar penuh, daftar
// slide, muncul bertahap), mode baca untuk peserta, dan unduhan PDF (lewat cetak browser) atau HTML yang bisa dibuka offline.
import { htmlSlide, judulSlide, labelRps } from './slide.js';
import { esc } from './svg.js';
import { htmlLab, pasangLab } from './lab.js';

let lepas = () => {};
export function tinggalkan() { lepas(); lepas = () => {}; }

const LEBAR = 1280;
const TINGGI = 720;

export async function renderPresentasi(main, kuliah, bab) {
  tinggalkan();
  const m = kuliah.materi.find((x) => x.bab === bab);
  const root = document.createElement('div');
  root.className = 'pr';
  main.replaceChildren(root);
  const kembali = `#k/${kuliah.id}/bab-${bab}`;
  let data;
  try {
    const r = await fetch(`data/kuliah/${kuliah.id}/presentasi/bab-${String(bab).padStart(2, '0')}.json`, { cache: 'no-cache' });
    if (!r.ok) throw new Error(String(r.status));
    data = await r.json();
  } catch {
    root.innerHTML = `<section class="card"><h2>Materi presentasi belum tersedia</h2><a class="btn btn-primary" href="${kembali}">Kembali ke bab</a></section>`;
    return;
  }
  const jadwal = labelRps(m);
  const konteks = { mataKuliah: kuliah.nama, bab, sumber: kuliah.sumber, jadwal };
  const slides = data.slide;
  const n = slides.length;
  const buat = (s, i) => `<article class="pr-slide jenis-${s.jenis}" data-i="${i}" aria-label="Slide ${i + 1} dari ${n}: ${esc(judulSlide(s))}"><div class="pr-isi">${htmlSlide(s, konteks)}</div><footer><span>${esc(kuliah.nama)} · Bab ${bab}${jadwal ? ` · ${esc(jadwal)}` : ''}</span><span>${i + 1} / ${n}</span></footer></article>`;

  root.innerHTML = `
    <div class="pr-bilah">
      <a class="btn btn-sm btn-ghost" href="${kembali}">← Bab ${bab}</a>
      <strong class="pr-judul">${esc(m ? m.judul : data.judul)}</strong>
      <span class="pr-alat">
        <select class="pr-pilih-bab" aria-label="Pindah ke bab lain">${kuliah.materi.map((x) => `<option value="${x.bab}" ${x.bab === bab ? 'selected' : ''}>Bab ${x.bab}${x.rps && x.rps.sifat === 'utama' ? ` · Minggu ${x.rps.minggu.join(', ')}` : ''}</option>`).join('')}</select>
        <button type="button" class="btn btn-sm" data-mode>Mode baca</button>
        <button type="button" class="btn btn-sm" data-pdf>Unduh PDF</button>
        <button type="button" class="btn btn-sm" data-html>Unduh offline</button>
        <button type="button" class="btn btn-sm btn-primary" data-penuh>Layar penuh</button>
      </span>
    </div>
    <div class="pr-panggung" tabindex="0" aria-label="Panggung presentasi"><div class="pr-skala">${slides.map(buat).join('')}</div></div>
    <div class="pr-kendali">
      <button type="button" class="btn" data-mundur aria-label="Sebelumnya">‹ Sebelumnya</button>
      <button type="button" class="btn btn-ghost" data-daftar aria-expanded="false"><span data-posisi></span> · Daftar slide</button>
      <button type="button" class="btn btn-primary" data-maju aria-label="Berikutnya">Berikutnya ›</button>
    </div>
    <ol class="pr-daftar" hidden>${slides.map((s, i) => `<li><button type="button" data-ke="${i}"><b>${i + 1}</b> ${esc(judulSlide(s))}</button></li>`).join('')}</ol>`;

  const q = (sel, el = root) => el.querySelector(sel);
  const qa = (sel, el = root) => [...el.querySelectorAll(sel)];
  const panggung = q('.pr-panggung');
  const skala = q('.pr-skala');
  const lembar = qa('.pr-slide');
  let i = 0;
  let langkah = 0;
  let baca = false;
  const kunciSimpan = `latihan:presentasi:${kuliah.id}:${bab}`;
  try { i = Math.min(n - 1, Math.max(0, Number(sessionStorage.getItem(kunciSimpan)) || 0)); } catch { /* tanpa simpanan */ }

  const maksLangkah = (el) => Math.max(0, ...qa('[data-l]', el).map((x) => Number(x.dataset.l)));
  // Slide dibuka dengan butir pertama sudah terlihat, supaya layar tidak kosong saat ditayangkan.
  const langkahAwal = (el) => Math.min(1, maksLangkah(el));
  function tampilkan() {
    lembar.forEach((el, k) => el.classList.toggle('aktif', k === i));
    const el = lembar[i];
    qa('[data-l]', el).forEach((x) => x.classList.toggle('tunda', !baca && Number(x.dataset.l) > langkah));
    q('[data-posisi]').textContent = `Slide ${i + 1} / ${n}`;
    q('[data-mundur]').disabled = i === 0 && langkah <= langkahAwal(el);
    q('[data-maju]').disabled = i === n - 1 && langkah >= maksLangkah(el);
    qa('[data-ke]').forEach((b) => b.classList.toggle('on', Number(b.dataset.ke) === i));
    try { sessionStorage.setItem(kunciSimpan, String(i)); } catch { /* tanpa simpanan */ }
  }
  const ke = (k, penuh = false) => { i = Math.min(n - 1, Math.max(0, k)); langkah = penuh ? maksLangkah(lembar[i]) : langkahAwal(lembar[i]); tampilkan(); };
  const maju = () => { if (langkah < maksLangkah(lembar[i])) { langkah += 1; tampilkan(); } else if (i < n - 1) ke(i + 1); };
  const mundur = () => { if (langkah > langkahAwal(lembar[i])) { langkah -= 1; tampilkan(); } else if (i > 0) ke(i - 1, true); };

  function ukur() {
    if (baca) { skala.style.transform = ''; panggung.style.height = ''; return; }
    const penuh = document.fullscreenElement === root || root.classList.contains('pr-penuh');
    const lebar = panggung.clientWidth;
    const tinggi = penuh ? panggung.clientHeight : Math.max(200, window.innerHeight - panggung.getBoundingClientRect().top - 78);
    const s = Math.min(lebar / LEBAR, tinggi / TINGGI);
    skala.style.transform = `translate(${Math.max(0, (lebar - LEBAR * s) / 2)}px, ${penuh ? Math.max(0, (tinggi - TINGGI * s) / 2) : 0}px) scale(${s})`;
    panggung.style.height = penuh ? '' : `${TINGGI * s}px`;
  }

  function setMode(b) {
    baca = b;
    root.classList.toggle('pr-baca', baca);
    q('[data-mode]').textContent = baca ? 'Mode tayang' : 'Mode baca';
    lembar.forEach((el) => qa('[data-l]', el).forEach((x) => x.classList.remove('tunda')));
    if (!baca) { langkah = maksLangkah(lembar[i]); tampilkan(); }
    ukur();
    window.scrollTo(0, 0);
  }

  // ---------- isi slide yang bisa dimainkan ----------
  const lepasLab = pasangLab(root);
  let pilihanKartu = null;
  const hitungMundur = new Set();
  root.addEventListener('click', (e) => {
    const t = e.target.closest('button, [data-slot], .d-butir');
    if (!t || !root.contains(t)) return;
    const slide = t.closest('.pr-slide');
    if (t.matches('[data-mundur]')) return mundur();
    if (t.matches('[data-maju]')) return maju();
    if (t.matches('[data-ke]')) { q('.pr-daftar').hidden = true; q('[data-daftar]').setAttribute('aria-expanded', 'false'); return ke(Number(t.dataset.ke), true); }
    if (t.matches('[data-daftar]')) { const d = q('.pr-daftar'); d.hidden = !d.hidden; t.setAttribute('aria-expanded', String(!d.hidden)); if (!d.hidden) d.scrollIntoView({ block: 'nearest' }); return; }
    if (t.matches('[data-mode]')) return setMode(!baca);
    if (t.matches('[data-penuh]')) return layarPenuh();
    if (t.matches('[data-pdf]')) return cetak();
    if (t.matches('[data-html]')) return unduhHtml(t);
    if (t.classList.contains('d-butir')) {
      const ket = t.closest('.pr-gambar').querySelector('.pr-ket');
      const nyala = t.classList.contains('terpilih');
      qa('.d-butir', slide).forEach((x) => x.classList.remove('terpilih'));
      if (!nyala) t.classList.add('terpilih');
      ket.hidden = nyala;
      ket.textContent = t.dataset.ket;
      return;
    }
    if (t.matches('[data-opsi]')) {
      const kotak = t.closest('[data-kuis]');
      const banyak = kotak.dataset.kuis.includes(',');
      if (!banyak) qa('[data-opsi]', kotak).forEach((x) => x.setAttribute('aria-pressed', 'false'));
      t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true'));
      return;
    }
    if (t.matches('[data-buka]')) {
      const benar = q('[data-kuis]', slide).dataset.kuis.split(',');
      qa('[data-opsi]', slide).forEach((x) => { const ok = benar.includes(x.dataset.opsi); x.classList.toggle('benar', ok); x.classList.toggle('salah', !ok && x.getAttribute('aria-pressed') === 'true'); });
      q('.pr-jelas', slide).hidden = false;
      return;
    }
    if (t.matches('[data-kartu]')) {
      e.stopPropagation();
      if (t.parentElement.classList.contains('pr-kolam')) {
        qa('[data-kartu]', slide).forEach((x) => x.classList.toggle('dipilih', x === t && !t.classList.contains('dipilih')));
        pilihanKartu = t.classList.contains('dipilih') ? t : null;
      } else { t.classList.remove('benar', 'salah'); q('.pr-kolam', slide).append(t); }
      return;
    }
    if (t.matches('[data-slot]') && pilihanKartu && slide.contains(pilihanKartu)) {
      t.lastElementChild.append(pilihanKartu);
      pilihanKartu.classList.remove('dipilih');
      pilihanKartu.classList.add(pilihanKartu.dataset.wadah === t.dataset.slot ? 'benar' : 'salah');
      pilihanKartu = null;
      return;
    }
    if (t.matches('[data-susun], [data-ulang]')) {
      const susun = t.matches('[data-susun]');
      qa('[data-kartu]', slide).forEach((k) => {
        k.classList.remove('benar', 'salah', 'dipilih');
        if (susun) { qa('[data-slot]', slide)[Number(k.dataset.wadah)].lastElementChild.append(k); k.classList.add('benar'); } else q('.pr-kolam', slide).append(k);
      });
      pilihanKartu = null;
      return;
    }
    if (t.matches('[data-balik]')) return t.setAttribute('aria-expanded', String(t.getAttribute('aria-expanded') !== 'true'));
    if (t.matches('[data-waktu]')) {
      let sisa = Number(t.dataset.waktu);
      t.disabled = true;
      const jalan = () => {
        t.textContent = sisa > 0 ? `Sisa waktu ${String(Math.floor(sisa / 60)).padStart(2, '0')}:${String(sisa % 60).padStart(2, '0')}` : 'Waktu habis. Saatnya berbagi jawaban.';
        if (sisa <= 0) { clearInterval(id); t.disabled = false; }
        sisa -= 1;
      };
      const id = setInterval(jalan, 1000);
      hitungMundur.add(id);
      jalan();
    }
  });
  q('.pr-pilih-bab').addEventListener('change', (e) => { location.hash = `#k/${kuliah.id}/presentasi/bab-${e.target.value}`; });

  function layarPenuh() {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (root.classList.contains('pr-penuh')) { root.classList.remove('pr-penuh'); ukur(); return; }
    if (baca) setMode(false);
    // Bila browser menolak layar penuh (mis. iPhone), tayangan tetap dilebarkan memenuhi jendela.
    const cadangan = () => { root.classList.add('pr-penuh'); ukur(); };
    if (!root.requestFullscreen) return cadangan();
    root.requestFullscreen().then(() => panggung.focus()).catch(cadangan);
    // Sebagian penampil tidak menjawab permintaan layar penuh sama sekali.
    setTimeout(() => { if (!document.fullscreenElement && root.isConnected && !root.classList.contains('pr-penuh')) cadangan(); }, 700);
  }

  const tombol = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { if (root.classList.contains('pr-penuh')) { root.classList.remove('pr-penuh'); ukur(); } return; }
    if (baca) return;
    // Spasi dan Enter pada tombol di dalam slide menekan tombol itu, bukan pindah slide.
    if ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('button, a, [role="button"], .d-butir')) {
      if (e.target.closest('[data-slot], .d-butir')) { e.preventDefault(); e.target.click ? e.target.click() : e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
      return;
    }
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); maju(); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); mundur(); }
    else if (e.key === 'Home') { e.preventDefault(); ke(0); }
    else if (e.key === 'End') { e.preventDefault(); ke(n - 1, true); }
    else if (e.key.toLowerCase() === 'f') layarPenuh();
  };

  // ---------- unduh ----------
  function cetak() {
    const dulu = baca;
    document.body.classList.add('pr-cetak');
    setMode(true);
    const judul = document.title;
    document.title = `Bab ${bab} - ${m ? m.judul : data.judul} (${kuliah.nama})`;
    const selesai = () => { document.body.classList.remove('pr-cetak'); document.title = judul; setMode(dulu); window.removeEventListener('afterprint', selesai); };
    window.addEventListener('afterprint', selesai);
    setTimeout(() => window.print(), 150);
  }

  async function unduhHtml(t) {
    t.disabled = true;
    try {
      const css = await (await fetch('css/presentasi.css', { cache: 'no-cache' })).text();
      const salinan = skala.cloneNode(true);
      salinan.removeAttribute('style');
      qa('.pr-slide', salinan).forEach((el) => el.classList.remove('aktif'));
      qa('.tunda', salinan).forEach((el) => el.classList.remove('tunda'));
      // Berkas offline tidak bisa dimainkan: jawaban kuis, pilah, dan kartu kesalahan langsung terlihat.
      qa('.pr-jelas', salinan).forEach((el) => { el.hidden = false; });
      qa('[data-balik]', salinan).forEach((el) => el.setAttribute('aria-expanded', 'true'));
      qa('.pr-aksi', salinan).forEach((el) => el.remove());
      // Simulasi tetap bisa dimainkan di berkas offline: kembalikan ke keadaan awal lalu sertakan skripnya.
      qa('.lab[data-lab]', salinan).forEach((el) => { el.outerHTML = htmlLab(el.dataset.lab); });
      let skrip = '';
      if (salinan.querySelector('.lab')) {
        const sumber = await (await fetch('js/presentasi/lab.js', { cache: 'no-cache' })).text();
        skrip = `<script>(() => {\n${sumber.replace(/^export /gm, '')}\npasangLab(document.body);\n})();</` + 'script>';
      }
      const judul = `Bab ${bab}: ${m ? m.judul : data.judul} · ${kuliah.nama}`;
      const dok = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(judul)}</title><style>:root{--line:#dbe6e5}body{margin:0;background:#eef3f2;font-family:system-ui,"Segoe UI",Roboto,sans-serif}\n${css}</style></head><body class="pr-cetak"><div class="layout"><div class="pr pr-baca pr-offline"><div class="pr-panggung">${salinan.outerHTML}</div></div></div>${skrip}</body></html>`;
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([dok], { type: 'text/html;charset=utf-8' })), download: `materi-bab-${String(bab).padStart(2, '0')}-${kuliah.id}.html` });
      document.body.append(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } finally {
      t.disabled = false;
    }
  }

  const saatUkur = () => requestAnimationFrame(ukur);
  window.addEventListener('resize', saatUkur);
  document.addEventListener('keydown', tombol);
  document.addEventListener('fullscreenchange', saatUkur);
  lepas = () => {
    lepasLab();
    window.removeEventListener('resize', saatUkur);
    document.removeEventListener('keydown', tombol);
    document.removeEventListener('fullscreenchange', saatUkur);
    hitungMundur.forEach(clearInterval);
    document.body.classList.remove('pr-cetak');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };

  // Geser jari di ponsel.
  let mulaiX = null;
  panggung.addEventListener('touchstart', (e) => { mulaiX = e.touches[0].clientX; }, { passive: true });
  panggung.addEventListener('touchend', (e) => {
    if (mulaiX === null || baca) return;
    const d = e.changedTouches[0].clientX - mulaiX;
    mulaiX = null;
    if (Math.abs(d) > 60) (d < 0 ? maju : mundur)();
  }, { passive: true });

  langkah = langkahAwal(lembar[i]);
  tampilkan();
  // Layar sempit: mulai dari mode baca supaya huruf terbaca.
  if (window.innerWidth < 700) setMode(true); else saatUkur();
}
