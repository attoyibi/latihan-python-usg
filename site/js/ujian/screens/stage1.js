import * as store from '../store.js';
import { getExam, examSession, stage1EndsAt, kunciTahap1, simpanSekarang, contohJawaban } from '../data.js';
import * as Anticopas from '../../anticopas.js';
import { getRunner } from '../runner.js';
import { bahasa } from '../bahasa.js';
import { workbenchMarkup, examplesMarkup, mountWorkbench, renderResults } from '../workbench.js';
import { runTests, passCount, s1Of } from '../logic/tests.js';
import { scoreTheory } from '../logic/theory.js';
import { isOpen } from '../logic/open.js';
import { evaluateSubmission } from '../submission.js';
import { html, show, $, $$, sha256, ask, wordCount, mmss } from '../ui.js';

// Tahap 1 = empat soal, satu per layar (maju/mundur bebas, satu batas waktu untuk seluruh tahap): soal teori (esai singkat) dan soal praktik (koding).
//  - Praktik: dinilai tes. BENAR bila semua tes (contoh + tersembunyi) lulus.
//  - Teori: dinilai otomatis dari poin kunci (kata kunci); skor = poin tertangkap / need. Dosen bisa menimpa.
// Peserta boleh memeriksa dan memperbaiki berulang kali sebelum mengunci.

const draft = () => store.get().demo?.stage1?.draft || {};
function saveDraft(fn) {
  store.update((s) => {
    const d = ((s.demo ||= {}).stage1 ||= {});
    fn((d.draft ||= { code: {}, theory: {}, checks: {}, ai: {}, idx: 0 }));
  });
}
const timers = {};
const debounce = (key, fn, ms = 300) => { clearTimeout(timers[key]); timers[key] = setTimeout(fn, ms); };

// Urutan soal dari konfigurasi: id "Qn" = teori, selain itu = praktik.
function stepsOf(exam) {
  return exam.config.tahap1Order.map((id) => {
    const q = exam.theory.find((x) => x.id === id);
    return q ? { kind: 'theory', id, q } : { kind: 'task', id, t: exam.tasks.find((x) => x.id === id) };
  });
}

const verdictBadge = (c) => {
  if (!c) return html`<span class="badge">belum diperiksa</span>`;
  if (c.kind === 'theory') return c.correct ? html`<span class="badge ok">✓ Lengkap</span>` : html`<span class="badge bad">✗ ${c.count}/${c.need} poin</span>`;
  if (c.contohSaja) return c.correct ? html`<span class="badge ok">✓ Contoh lulus</span>` : html`<span class="badge bad">✗ ${c.passed}/${c.total} contoh</span>`;
  return c.correct ? html`<span class="badge ok">✓ Benar</span>` : html`<span class="badge bad">✗ ${c.passed}/${c.total} tes lulus</span>`;
};

function verdictCard(c, stale, q) {
  const staleNote = stale ? html`<br><span class="small">Jawabanmu sudah berubah sejak diperiksa. Periksa lagi untuk hasil terbaru.</span>` : '';
  if (c.kind === 'theory') {
    if (c.tooShort) return html`<div class="callout warn" role="status"><strong>Jawaban terlalu pendek.</strong> Tulis minimal ${c.minWords} kata dengan penjelasanmu sendiri.${staleNote}</div>`;
    return html`<div class="callout ${c.correct ? 'ok' : 'warn'}" role="status">
      <strong>${c.correct ? '✓ Cakupan lengkap' : '✗ Belum lengkap'}</strong> · ${c.count} poin kunci tertangkap (nilai penuh bila minimal ${c.need}).
      ${c.matched.length ? html`<ul class="small" style="margin:6px 0 0">${c.matched.map((id) => html`<li>✓ ${q.keyPoints.find((k) => k.id === id).label}</li>`)}</ul>` : ''}
      ${c.correct ? '' : html`<span class="small">Masih ada poin yang belum tertangkap: lengkapi jawabanmu lalu periksa lagi.</span>`}
      <br><span class="small muted">Penilaian otomatis berdasarkan kata kunci; dosen dapat menimpa nilainya. Diperiksa ${c.attempts}×.</span>${staleNote}</div>`;
  }
  return html`<div class="callout ${c.correct ? 'ok' : 'warn'}" role="status">
    ${c.contohSaja
      ? html`<strong>${c.correct ? '✓ Semua contoh lulus' : '✗ Belum tepat'}</strong> · ${c.passed} dari ${c.total} contoh lulus. Tes tersembunyi dinilai saat Tahap 1 dikumpulkan.`
      : html`<strong>${c.correct ? '✓ Benar' : '✗ Belum tepat'}</strong> · ${c.passed} dari ${c.total} tes lulus${c.correct ? '.' : ' (tes tersembunyi tidak dirinci).'}`}
    <span class="small muted"> · diperiksa ${c.attempts}×</span>${staleNote}</div>`;
}

export function render(root, ctx) {
  const exam = getExam();
  const contoh = contohJawaban(); // hanya simulasi; null di UTS dan UAS
  const runner = getRunner();
  const koding = exam.tasks.length > 0; // ujian esai tidak memakai penjalan
  if (koding) runner.start();
  const endsAt = stage1EndsAt();
  const totalMs = endsAt - examSession().startedAt;
  const dr = draft();
  const steps = stepsOf(exam);
  const n = steps.length;
  const idx = Math.min(Math.max(dr.idx ?? 0, 0), n);
  const minWords = exam.config.theory.minWords;
  const [wMin, wMax] = exam.config.theory.wordRange;
  const goto = (i) => { saveDraft((d) => { d.idx = i; }); ctx.rerender(); };
  const titleOf = (st) => (st.kind === 'theory' ? st.q.title : st.t.title);

  const dots = html`<div class="dots" role="tablist" aria-label="Soal">${steps.map((st, i) => {
    const c = dr.checks?.[st.id];
    return html`<button type="button" class="dot ${i === idx ? 'cur' : ''} ${c ? (c.correct ? 'ok' : 'warn') : ''}" data-goto="${i}" role="tab" aria-selected="${String(i === idx)}" aria-label="${titleOf(st)}">${i + 1}</button>`;
  })}<button type="button" class="dot ${idx === n ? 'cur' : ''}" data-goto="${n}" role="tab" aria-selected="${String(idx === n)}" aria-label="Ringkasan dan kumpulkan">✓</button></div>`;

  const head = html`
    <div class="timerbar" id="timerbar" role="timer" aria-live="off"><span>Sisa waktu Tahap 1</span><span class="clock" id="clock">--:--</span></div>
    <div class="page-head">
      <h1>Tahap 1 · ${exam.title}</h1>
      <p>${exam.intro}</p>
      <div class="row" ${koding ? '' : 'hidden'}><span class="runner-chip" id="runner-chip"><i></i><span>Penjalan ${bahasa().nama}: memuat…</span></span><button class="btn btn-sm" id="runner-retry" type="button" hidden>Coba lagi</button></div>
    </div>
    ${exam.kasus.length ? html`<section class="card"><h2>Kasus</h2>${exam.kasus.map((p) => html`<p>${p}</p>`)}</section>` : ''}
    ${dots}`;

  const nav = (i) => html`<div class="row between">
    ${i > 0 ? html`<button class="btn" type="button" data-goto="${i - 1}">← Soal ${i}</button>` : html`<span></span>`}
    <button class="btn btn-primary" type="button" data-goto="${i + 1}">${i + 1 < n ? `Soal ${i + 2} →` : 'Ringkasan →'}</button></div>`;

  let body;
  if (idx < n && steps[idx].kind === 'theory') {
    const { q, id } = steps[idx];
    const c = dr.checks?.[id];
    const text = dr.theory?.[id] ?? '';
    const stale = c && text !== c.text;
    body = html`
      <section class="card task" data-step="${id}">
        <div class="task-head"><div><span class="badge info">Soal ${idx + 1} dari ${n}</span> <span class="badge warn">Teori</span> <h2 style="display:inline">${q.title}</h2> <span class="badge">${q.topic}</span></div><span id="verdict-badge">${verdictBadge(c)}</span></div>
        ${q.prompt.map((p) => html`<p>${p}</p>`)}
        <div class="callout" style="margin:8px 0"><strong>Pakai kata-katamu sendiri.</strong> Jelaskan dengan parafrase dan contohmu sendiri, jangan salin dari buku, catatan, atau AI.${koding ? ' Jawabanmu akan ditanyakan lagi di Tahap 2, dan tempel dimatikan.' : ' Tempel dimatikan.'}</div>
        <label class="field"><span>Jawabanmu <span class="hint">(${wMin}–${wMax} kata; tulis cukup lengkap)</span></span>
          <textarea rows="11" id="theory-text" placeholder="Tulis dengan kata-katamu sendiri.">${text}</textarea></label>
        <div class="small muted" id="theory-wc">${wordCount(text)} kata</div>
        ${contoh?.theory?.[id] ? html`<div class="row" style="margin-top:8px"><button class="btn btn-sm" type="button" id="isi-contoh">Isi dengan contoh jawaban benar</button><span class="small muted">Khusus simulasi, supaya kamu tahu bentuk jawaban yang benar.</span></div>` : ''}
        ${q.keyPoints ? html`<div class="row" style="margin-top:10px">
          <button class="btn btn-primary" type="button" id="check">✓ Periksa jawaban</button>
          <span class="small muted">Menampilkan poin kunci yang tertangkap. Boleh diulang setelah melengkapi jawaban.</span>
        </div>
        <div id="verdict">${c ? verdictCard(c, stale, q) : ''}</div>` : html`<p class="small muted" style="margin-top:10px">Jawaban tersimpan otomatis. Poin kuncinya dinilai setelah Tahap 1 dikumpulkan; pastikan penjelasanmu lengkap dengan kata-katamu sendiri.</p>`}
      </section>
      ${nav(idx)}`;
  } else if (idx < n) {
    const { t, id } = steps[idx];
    const c = dr.checks?.[id];
    const stale = c && (dr.code?.[id] ?? t.starter) !== c.code;
    body = html`
      <section class="card task" data-task="${id}">
        <div class="task-head"><div><span class="badge info">Soal ${idx + 1} dari ${n}</span> <span class="badge ok">Praktik</span> <h2 style="display:inline">${t.title}</h2> <span class="badge">${t.topic}</span></div><span id="verdict-badge">${verdictBadge(c)}</span></div>
        ${t.statement.map((p) => html`<p>${p}</p>`)}
        <h3>Contoh</h3>
        ${examplesMarkup(t.visible)}
        <h3 style="margin-top:14px">Kodemu</h3>
        ${workbenchMarkup(id, `Kode · ${t.title}`, { brief: html`<h3>${t.title}</h3>${t.statement.map((p) => html`<p>${p}</p>`)}${examplesMarkup(t.visible)}`, resetLabel: 'Kode awal' })}
        ${contoh?.code?.[id] ? html`<div class="row" style="margin-top:8px"><button class="btn btn-sm" type="button" id="isi-contoh">Isi dengan contoh jawaban benar</button><span class="small muted">Khusus simulasi, supaya kamu tahu bentuk jawaban yang benar. Menimpa kodemu sekarang.</span></div>` : ''}
        <div class="row" style="margin-top:10px">
          <button class="btn btn-primary" type="button" id="check">✓ Periksa jawaban</button>
          <span class="small muted">${t.hidden ? 'Menjalankan semua tes (contoh + tersembunyi).' : 'Menjalankan contoh yang terlihat; tes tersembunyi dinilai saat Tahap 1 dikumpulkan.'} Boleh diulang setelah memperbaiki.</span>
        </div>
        <div id="verdict">${c ? verdictCard(c, stale) : ''}</div>
      </section>
      ${nav(idx)}`;
  } else {
    const ai = dr.ai || {};
    body = html`
      <section class="card">
        <h2>Ringkasan jawabanmu</h2>
        <div class="tablewrap"><table><tbody>${steps.map((st, i) => {
          const c = dr.checks?.[st.id];
          return html`<tr><td><strong>${titleOf(st)}</strong> <span class="badge ${st.kind === 'theory' ? 'warn' : 'ok'}">${st.kind === 'theory' ? 'Teori' : 'Praktik'}</span></td><td>${verdictBadge(c)}</td><td><button class="btn btn-sm" type="button" data-goto="${i}">${c ? 'Buka lagi' : 'Kerjakan'}</button></td></tr>`;
        })}</tbody></table></div>
        <p class="small muted">${koding ? `Nilai Tahap 1 (S1) = ${Math.round(exam.config.s1.practice * 100)}% praktik (tes) + ${Math.round(exam.config.s1.theory * 100)}% teori (poin kunci, boleh ditimpa dosen). Kodingmu tidak harus benar semua: bila sudah yakin, kumpulkan; apa pun hasil tesnya kamu tetap lanjut ke Tahap 2. Kembali dulu hanya bila masih ingin memperbaiki.` : 'Jawaban esai diperiksa dosen. Periksa lagi kelengkapannya sebelum mengumpulkan.'}</p>
      </section>
      <form id="s1form" novalidate>
        <section class="card">
          <h2>Deklarasi penggunaan AI</h2>
          <p class="small muted">AI boleh dipakai asal dideklarasikan di sini; mengaku memakai AI tidak mengurangi nilai Tahap 1.</p>
          <div class="opts">${exam.aiDeclarationOptions.map((o) => html`
            <label class="opt ${ai.level === o.id ? 'checked' : ''}"><input type="radio" name="ai-level" value="${o.id}" ${ai.level === o.id ? 'checked' : ''}> <span>${o.label}</span></label>`)}</div>
          <div class="grid g2">
            <label class="field"><span>Alat yang dipakai <span class="hint">(opsional)</span></span><input type="text" name="ai-tools" value="${ai.tools || ''}"></label>
            <label class="field"><span>Bagian mana dan bagaimana <span class="hint">(opsional)</span></span><input type="text" name="ai-how" value="${ai.how || ''}"></label>
          </div>
        </section>
        <div id="s1errors"></div>
        <div class="row">
          <button class="btn btn-primary" type="submit">Kumpulkan dan kunci jawaban</button>
          <button class="btn btn-ghost" type="button" data-goto="${n - 1}">← Kembali ke soal</button>
        </div>
        <p class="muted small">Draf tersimpan otomatis di perangkat ini. Setelah dikumpulkan, jawaban dikunci dan tidak bisa diubah.</p>
      </form>`;
  }

  show(root, html`${head}${body}`);

  // Salin dan tempel dimatikan seperti di halaman latihan; jumlah percobaan tempel dicatat (bukan isinya).
  const jagaTempel = { lokasi: 'ujian', saatTempel: () => saveDraft((d) => { d.tempel = (d.tempel || 0) + 1; }) };
  ctx.onLeave(Anticopas.blokirSalinTempel(root, jagaTempel));

  // ---- status penjalan ----
  const chip = $('#runner-chip', root);
  const retry = $('#runner-retry', root);
  const unsub = runner.subscribe(({ ready, failed }) => {
    chip.className = `runner-chip ${ready ? 'ready' : failed ? 'fail' : ''}`;
    chip.lastElementChild.textContent = ready ? `Penjalan ${bahasa().nama}: siap` : failed ? `Penjalan gagal: ${failed}` : `Penjalan ${bahasa().nama}: memuat (sekali, ${bahasa().unduh}; berikutnya lebih cepat)…`;
    retry.hidden = !failed;
  });
  ctx.onLeave(unsub);
  retry.addEventListener('click', () => runner.retry());

  let flush = () => {};

  // ---- hitung mundur; saat habis, jawaban terkunci otomatis ----
  const bar = $('#timerbar', root);
  const clock = $('#clock', root);
  const tick = () => {
    const left = endsAt - Date.now();
    clock.textContent = mmss(left / 1000);
    bar.classList.toggle('low', left < totalMs * 0.2 && left >= totalMs * 0.07);
    bar.classList.toggle('crit', left < totalMs * 0.07);
    if (left <= 0 && !locking) {
      // Interval tidak dihentikan di sini: bila penguncian gagal (mis. penjalan belum siap), dicoba lagi tiap detik.
      flush();
      lockStage1({ exam, runner, ctx, auto: true }).catch((err) => console.error('Penguncian otomatis gagal:', err));
    }
  };
  const iv = setInterval(tick, 1000);
  ctx.onLeave(() => clearInterval(iv));
  tick();

  $$('[data-goto]', root).forEach((b) => b.addEventListener('click', () => { flush(); goto(Number(b.dataset.goto)); }));

  if (idx < n && steps[idx].kind === 'theory') {
    const { q, id } = steps[idx];
    const ta = $('#theory-text', root);
    flush = () => saveDraft((d) => { (d.theory ||= {})[id] = ta.value; });
    ta.addEventListener('input', () => {
      $('#theory-wc', root).textContent = `${wordCount(ta.value)} kata`;
      debounce(`theory-${id}`, flush);
      const c = draft().checks?.[id];
      if (c && q.keyPoints) show($('#verdict', root), verdictCard(c, ta.value !== c.text, q));
    });
    $('#isi-contoh', root)?.addEventListener('click', async () => {
      if (ta.value.trim() && !(await ask('Isi dengan contoh jawaban? Tulisanmu sekarang akan terganti.', 'Isi contoh'))) return;
      ta.value = contoh.theory[id];
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      saveDraft((d) => { (d.contoh ||= {})[id] = true; });
    });
    $('#check', root)?.addEventListener('click', () => {
      flush();
      const text = ta.value;
      const r = scoreTheory(text, q, { minWords });
      saveDraft((d) => {
        const prev = d.checks?.[id];
        (d.checks ||= {})[id] = { kind: 'theory', correct: r.score >= 1, score: r.score, count: r.count, need: r.need, matched: r.matched, tooShort: r.tooShort, minWords, text, attempts: (prev?.attempts || 0) + 1 };
      });
      const c = draft().checks[id];
      show($('#verdict', root), verdictCard(c, false, q));
      show($('#verdict-badge', root), verdictBadge(c));
    });
  } else if (idx < n) {
    const { t, id } = steps[idx];
    const editor = mountWorkbench(root, id, {
      runner, tests: t.visible, value: dr.code?.[id] ?? t.starter, resetValue: t.starter,
      onChange: (v) => {
        debounce(`code-${id}`, () => saveDraft((d) => { (d.code ||= {})[id] = v; }));
        const c = draft().checks?.[id];
        if (c) show($('#verdict', root), verdictCard(c, v !== c.code));
      },
    }).editor;
    if (editor.cm) Anticopas.blokirDiCodeMirror(editor.cm, jagaTempel);
    $('#isi-contoh', root)?.addEventListener('click', async () => {
      if (editor.getValue() !== t.starter && !(await ask('Isi dengan contoh jawaban? Kodemu sekarang akan terganti (tombol Urungkan bisa mengembalikannya).', 'Isi contoh'))) return;
      editor.setValue(contoh.code[id]);
      saveDraft((d) => { (d.contoh ||= {})[id] = true; });
    });
    flush = () => saveDraft((d) => { (d.code ||= {})[id] = editor.getValue(); });

    const checkBtn = $('#check', root);
    checkBtn.addEventListener('click', async () => {
      const code = editor.getValue();
      checkBtn.disabled = true;
      checkBtn.textContent = 'Memeriksa…';
      const tests = [...t.visible, ...(t.hidden || [])];
      const results = await runTests(code, tests, (c, i) => runner.run(c, i));
      const passed = passCount(results);
      saveDraft((d) => {
        (d.code ||= {})[id] = code;
        const prev = d.checks?.[id];
        (d.checks ||= {})[id] = { kind: 'task', passed, total: tests.length, correct: passed === tests.length, contohSaja: !t.hidden, code, attempts: (prev?.attempts || 0) + 1 };
      });
      const c = draft().checks[id];
      show($('#verdict', root), html`${verdictCard(c, false)}${c.correct ? '' : html`<details open style="margin-top:8px"><summary>Selisih pada contoh yang terlihat</summary>${renderResults(results.slice(0, t.visible.length))}</details>`}`);
      show($('#verdict-badge', root), verdictBadge(c));
      checkBtn.disabled = false;
      checkBtn.textContent = '✓ Periksa jawaban';
    });
  } else {
    const form = $('#s1form', root);
    form.addEventListener('input', (e) => {
      const { name, value } = e.target;
      if (name === 'ai-tools') saveDraft((d) => { d.ai.tools = value; });
      else if (name === 'ai-how') saveDraft((d) => { d.ai.how = value; });
    });
    form.addEventListener('change', (e) => {
      if (e.target.name !== 'ai-level') return;
      saveDraft((d) => { d.ai.level = e.target.value; });
      $$('input[name="ai-level"]', form).forEach((r) => r.closest('.opt').classList.toggle('checked', r.checked));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const dr2 = draft();
      const { codes, theory } = collect(exam, dr2);
      const problems = [];
      exam.tasks.forEach((t) => { if (!codes[t.id].trim() || codes[t.id].trim() === t.starter.trim()) problems.push(`${t.title}: kode belum ditulis.`); });
      exam.theory.forEach((q) => { if (wordCount(theory[q.id]) < minWords) problems.push(`${q.title}: jawaban minimal ${minWords} kata.`); });
      if (!dr2.ai?.level) problems.push('Pilih salah satu deklarasi penggunaan AI.');
      const box = $('#s1errors', root);
      if (problems.length) {
        show(box, html`<div class="callout bad" role="alert"><strong>Belum lengkap:</strong><ul>${problems.map((p) => html`<li>${p}</li>`)}</ul></div>`);
        box.scrollIntoView({ block: 'center' });
        return;
      }
      show(box, html``);
      if (!(await ask('Kumpulkan dan kunci jawaban Tahap 1? Setelah ini jawaban tidak bisa diubah.', 'Kumpulkan'))) return;

      try { await lockStage1({ exam, runner, ctx, auto: false }); } catch (err) {
        show(box, html`<div class="callout bad" role="alert"><strong>Jawaban belum terkunci.</strong> ${err.jenis === 'kunci' ? 'Kunci ujian belum dipasang oleh pengajar. Beri tahu pengajarmu; jawabanmu tetap tersimpan.' : err.jenis === 'jaringan' ? 'Koneksi ke server terputus. Periksa internet lalu tekan Kumpulkan lagi; jawabanmu tetap tersimpan.' : err.message}</div>`);
      }
    });
  }
}

const collect = (exam, dr) => ({
  codes: Object.fromEntries(exam.tasks.map((t) => [t.id, ((dr.code?.[t.id] ?? t.starter) || '').trimEnd() + '\n'])),
  theory: Object.fromEntries(exam.theory.map((q) => [q.id, (dr.theory?.[q.id] || '').trim()])),
});

let locking = false;
// Mengunci Tahap 1: snapshot + hash, memeriksa kode (tes + kandidat butir Tahap 2), lalu pindah ke Tahap 2.
// auto = waktu habis: tidak ada validasi atau konfirmasi, dan yang belum diisi dinilai apa adanya.
async function lockStage1({ exam, runner, ctx, auto }) {
  if (locking) return;
  locking = true;
  const dr = draft();
  const { codes, theory } = collect(exam, dr);
  const overlay = document.createElement('div');
  overlay.className = 'uj-overlay';
  overlay.innerHTML = `<div role="status"><div class="spinner"></div><div id="ov-text">${auto ? 'Waktu Tahap 1 habis. ' : ''}Menyiapkan penjalan ${bahasa().nama}…</div></div>`;
  document.body.append(overlay);
  try {
    // 1. Jawaban dikunci di SERVER lebih dulu (jam server, sekali saja); baru setelah itu kunci ujian turun.
    const snapshot = { code: codes, theory, ai: { level: dr.ai?.level || 'tidak-diisi', tools: dr.ai?.tools || '', how: dr.ai?.how || '' }, submittedAt: new Date().toISOString(), auto, tempelDiblokir: dr.tempel || 0, contohDiisi: Object.keys(dr.contoh || {}) };
    const hash = await sha256(JSON.stringify(snapshot));
    overlay.querySelector('#ov-text').textContent = 'Mengunci jawaban di server…';
    await kunciTahap1(snapshot, hash);
    const lengkap = getExam(); // kini dengan tes tersembunyi, varian, dan ketentuan berubah
    // 2. Kode dinilai dan butir Tahap 2 disusun di browser.
    let ev;
    try {
      overlay.querySelector('#ov-text').textContent = `Menyiapkan penjalan ${bahasa().nama}…`;
      if (lengkap.tasks.length) await runner.whenReady();
      ev = await evaluateSubmission({
        tasks: lengkap.tasks, codes, run: (c, i) => runner.run(c, i), language: bahasa().id, terbuka: isOpen(exam),
        onProgress: (t) => { overlay.querySelector('#ov-text').textContent = t; },
      });
    } catch (err) {
      // Jawaban sudah terkunci di server, jadi tidak bisa dibatalkan: pakai hasil pemeriksaan terakhir di draf,
      // tanpa butir dari kodenya (pemeriksaan ulang oleh dosen bisa menyusul).
      const ratios = Object.fromEntries(lengkap.tasks.map((t) => { const c = dr.checks?.[t.id]; return [t.id, c ? c.passed / c.total : 0]; }));
      ev = { taskResults: Object.fromEntries(lengkap.tasks.map((t) => { const c = dr.checks?.[t.id]; return [t.id, { passed: c?.passed ?? 0, total: c?.total ?? t.visible.length + (t.hidden || []).length }]; })), traceCandidates: {}, debugCandidates: {}, changeCandidates: {}, s1Practice: s1Of(ratios), evalFailed: true, evalError: String(err.message || err) };
    }
    store.update((s) => { (((s.demo ||= {}).stage1 ||= {})).submitted = { ...snapshot, hash, ...ev }; });
    // Ujian tanpa praktik tidak punya Tahap 2: dicatat sebagai percobaan kosong yang sudah selesai.
    if (!lengkap.tasks.length) {
      const kini = Date.now();
      store.update((s) => { s.demo.stage2 = { attempts: [{ n: 1, items: [], answers: {}, idx: 0, shownAt: kini, beginAt: kini, skipped: [], finishedAt: kini }] }; });
    }
    simpanSekarang().catch(() => {});
    ctx.rerender();
  } finally {
    overlay.remove();
    locking = false;
  }
}
