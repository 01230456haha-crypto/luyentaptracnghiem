// Trình soạn đề (2 tab): Câu hỏi · Giao bài & cài đặt
import { db, F } from './fb.js';
import { go } from './state.js';
import { esc, KEYS, finalize, mergeQuestions, newQuestionId, toLocalInput, fromLocalInput, audienceOf, isOn, richText, isValidQuestion, questionProblem, dupKey, foldText, stripImages, parseAnswerString } from './lib.js';
import { getQuiz, getContentFull, saveContent, saveImages, deleteQuizContent, getClasses, getAll, pathOf, getFolders } from './data.js';
import { parseFile, parseMany, imageFileToDataUri, exportAnswersXlsx, exportQuestionsXlsx, exportQuestionsWord, exportQuestionsPdf, downloadTemplate, downloadWordTemplate } from './importer.js';
import { mountResults } from './admin-results.js';
import { ic } from './icons.js';
import { toast, modal, confirmBox, promptBox, loading, empty, renderMath, withProgress } from './ui.js';
import { mountAssignPicker, applyAssign, audienceChips, copyQuizLink } from './adminui.js';

const TABS = [['results', 'Kết quả', 'chart'], ['questions', 'Câu hỏi', 'list'], ['settings', 'Giao bài & cài đặt', 'send']];

export async function renderQuizEditor(root, p, q) {
  const id = p.id;
  let tab = q.tab || 'results'; // bấm vào đề → thấy ngay ai đang làm / ai đã làm
  if (tab === 'live') tab = 'results';
  if (tab === 'assign') tab = 'settings';
  root.innerHTML = loading();
  const [quiz, folders] = await Promise.all([getQuiz(id), getFolders()]);
  if (!quiz) { root.innerHTML = `<div class="card pad">${empty('alert', 'Không tìm thấy đề')}<a class="btn" href="#/admin/exams">Quay lại</a></div>`; return; }
  const back = quiz.folderId ? '#/admin/f/' + quiz.folderId : '#/admin/exams';
  const crumbs = pathOf(folders, quiz.folderId);

  const kind = quiz.mode === 'practice' ? 'Luyện tập' : 'Kiểm tra';
  root.innerHTML = `
    <a class="back" href="${back}">${ic('left', 16)} ${crumbs.length ? esc(crumbs[crumbs.length - 1].name) : 'Danh sách đề'}</a>
    <div class="qe-head card pad">
      <div class="qe-t"><span class="qc-ic mode-${quiz.mode} lg">${ic('file', 24)}</span><div><h1>${esc(quiz.title)}</h1>
        <div class="chips-inline"><span class="tag">${quiz.count || 0} câu</span><span class="tag">${quiz.minutes > 0 ? quiz.minutes + ' phút' : 'Không giới hạn giờ'}</span><span class="tag mode-${quiz.mode}">${kind}</span>${audienceChips(quiz, folders)}${quiz.hidden ? '<span class="tag warn">Đang ẩn</span>' : ''}</div></div>
        <div class="row qe-act"><button class="btn sm" id="copyLink">${ic('link', 15)} Sao chép link</button></div></div>
      ${quiz.incomplete > 0 ? `<div class="note warn" style="margin-bottom:0">${ic('alert', 16)}<span>Có <b>${quiz.incomplete}</b> câu chưa hoàn chỉnh (thiếu đáp án đúng hoặc đáp án). Học viên sẽ <b>không thấy</b> các câu này cho đến khi bạn bổ sung.</span><a class="btn sm" href="#/admin/quiz/${id}?tab=questions">Sửa ngay</a></div>` : ''}
      ${audienceOf(quiz) === 'none' ? `<div class="note warn" style="margin-bottom:0">${ic('lock', 16)}<span>Đề này <b>chưa giao</b> nên học viên chưa thấy.</span><a class="btn primary sm" href="#/admin/quiz/${id}?tab=settings">${ic('send', 15)} Giao bài ngay</a></div>` : ''}
    </div>
    <nav class="tabs sub">${TABS.map(([k, n, i]) => `<a href="#/admin/quiz/${id}?tab=${k}" class="${k === tab ? 'on' : ''}">${ic(i, 16)}<span>${n}</span></a>`).join('')}</nav>
    <div id="tab"></div>`;
  root.querySelector('#copyLink').onclick = () => copyQuizLink(id);
  const box = root.querySelector('#tab');
  const ctx = { id, quiz, box, root };
  const fn = { results: ({ id, box }) => mountResults(box, { quizId: id, fixed: true }), questions: tabQuestions, settings: tabSettings }[tab] || tabQuestions;
  const cleanup = await fn(ctx);
  return () => { root.onclick = null; box.onclick = null; if (typeof cleanup === 'function') cleanup(); };
}

// ====================== TAB: CÂU HỎI ======================
async function tabQuestions({ id, quiz, box }) {
  box.innerHTML = loading();
  const full = await getContentFull(id);
  let qs = full.questions, imgs = full.imgs, shown = 50, editing = null, isNew = false, search = '', filter = 'all', pending = {}, fileTarget = '';
  const persist = async () => { await saveContent(id, qs); };
  /** Lưu có thanh tiến trình %: ảnh (0–80%) rồi câu hỏi (80–100%). */
  const saveWithProgress = (label, { images = false } = {}) => withProgress(label, async (set) => {
    if (images) { set(3, 'Đang chuẩn bị hình ảnh…'); await saveImages(id, imgs, (d, n) => set(3 + (77 * d) / n, `Đang lưu hình ảnh ${d}/${n}…`)); }
    set(images ? 82 : 20, `Đang lưu ${qs.length} câu hỏi…`); await saveContent(id, qs); set(100, 'Đã lưu xong');
  });
  const allImgs = () => ({ ...imgs, ...pending });
  const textOf = (x) => [x.q, x.A, x.B, x.C, x.D, x.exp].map((v) => stripImages(v || '')).join(' ');
  const hasImg = (x) => /!\[[^\]]*\]\(img:/.test([x.q, x.A, x.B, x.C, x.D, x.exp].join(' '));

  // ---------- Lọc / tìm ----------
  const FILTERS = [['all', 'Tất cả câu'], ['bad', 'Chưa hoàn chỉnh'], ['img', 'Có hình ảnh'], ['code', 'Có đoạn mã'], ['noexp', 'Chưa có lời giải'], ['dup', 'Câu trùng nhau'], ['A', 'Đáp án đúng là A'], ['B', 'Đáp án đúng là B'], ['C', 'Đáp án đúng là C'], ['D', 'Đáp án đúng là D']];
  function visible() {
    const t = foldText(search.trim()), cnt = new Map(); qs.forEach((x) => cnt.set(dupKey(x), (cnt.get(dupKey(x)) || 0) + 1));
    return qs.map((x, i) => [x, i]).filter(([x]) => {
      if (t && !foldText(textOf(x)).includes(t)) return false;
      if (filter === 'bad') return !isValidQuestion(x);
      if (filter === 'img') return hasImg(x);
      if (filter === 'code') return /```/.test([x.q, x.A, x.B, x.C, x.D].join(' '));
      if (filter === 'noexp') return !String(x.exp || '').trim();
      if (filter === 'dup') return cnt.get(dupKey(x)) > 1;
      return filter === 'all' || x.ans === filter;
    });
  }

  // ---------- Form sửa câu (có chèn ảnh) ----------
  const tools = (fid) => `<div class="fld-tools"><button type="button" class="btn sm" data-act="pickimg" data-f="${fid}">${ic('upload', 14)} Chèn ảnh</button><span class="muted s">hoặc dán (Ctrl+V) / kéo thả ảnh vào ô</span></div><div class="img-prev" id="pv-${fid}"></div>`;
  function editForm(x) {
    return `<div class="qedit"><label class="field"><span>Nội dung câu hỏi <small>(công thức: $x^2$ · mã: đặt trong dòng \`\`\`)</small></span><textarea class="input" id="e-q" rows="3">${esc(x.q)}</textarea></label>${tools('e-q')}
      <div class="opt-edit">${KEYS.map((k) => `<div class="oe2"><label class="oe"><input type="radio" name="e-ans" value="${k}" ${x.ans === k ? 'checked' : ''}><b>${k}</b><textarea class="input" id="e-${k}" rows="1" placeholder="Đáp án ${k}">${esc(x[k])}</textarea></label>${tools('e-' + k)}</div>`).join('')}</div>
      <p class="muted s">Bấm vào nút tròn bên cạnh đáp án đúng.</p>
      <label class="field"><span>Giải thích <small>(không bắt buộc)</small></span><textarea class="input" id="e-exp" rows="2">${esc(x.exp || '')}</textarea></label>${tools('e-exp')}
      <input type="file" id="e-file" accept="image/*" multiple hidden>
      <div class="row"><button class="btn primary" data-act="save">${ic('check', 16)} Lưu câu</button><button class="btn" data-act="cancel">Hủy</button></div></div>`;
  }
  function renderPrev(fid) {
    const el = box.querySelector('#' + fid), pv = box.querySelector('#pv-' + fid); if (!el || !pv) return;
    const all = allImgs();
    pv.innerHTML = [...el.value.matchAll(/!\[([^\]]*)\]\(img:([\w-]+)\)/g)].map((m) => `<span class="thumb"><img src="${all[m[2]] || ''}" alt="hình"><button type="button" class="x" data-act="rmimg" data-f="${fid}" data-id="${m[2]}" title="Gỡ ảnh này">✕</button></span>`).join('');
  }
  const renderAllPrev = () => box.querySelectorAll('.qedit textarea').forEach((t) => renderPrev(t.id));
  function insertAtCaret(el, text) {
    const v = el.value, a = el.selectionStart ?? v.length, b = el.selectionEnd ?? v.length, before = v.slice(0, a), after = v.slice(b);
    const pre = before && !before.endsWith('\n') ? '\n' : '', post = after && !after.startsWith('\n') ? '\n' : '';
    el.value = before + pre + text + post + after; el.focus();
    const pos = (before + pre + text).length; el.setSelectionRange(pos, pos);
  }
  async function addImageFile(file, fid) {
    if (!/^image\//.test(file.type)) return toast('Chỉ chèn được file ảnh.', 'error');
    const { id: iid, uri, w } = await imageFileToDataUri(file);
    if (uri.length > 600000) return toast('Ảnh quá lớn (trên ~450KB sau khi nén). Hãy dùng ảnh nhỏ hơn.', 'error');
    pending[iid] = uri; insertAtCaret(box.querySelector('#' + fid), `![${w ? Math.min(w, 480) : ''}](img:${iid})`); renderPrev(fid);
  }

  // ---------- Thẻ câu hỏi ----------
  function card(x, i) {
    if (editing === x.id) return `<div class="qrow editing" data-id="${x.id}"><div class="qr-n">${i + 1}</div><div class="qr-b">${editForm(x)}</div></div>`;
    const prob = questionProblem(x), im = allImgs();
    return `<div class="qrow ${prob ? 'incomplete' : ''}" data-id="${x.id}"><div class="qr-n">${i + 1}${x.srcNo && x.srcNo !== i + 1 ? `<small title="Số câu trong file gốc">gốc ${x.srcNo}</small>` : ''}</div><div class="qr-b">${prob ? `<span class="tag bad" style="margin-bottom:6px">${ic('alert', 13)} Chưa hoàn chỉnh: ${esc(prob)}</span>` : ''}
      <div class="qr-q rt">${richText(x.q, im)}</div>
      <div class="qr-o">${KEYS.filter((k) => x[k]).map((k) => { const ml = /\n|```|!\[[^\]]*\]\(img:/.test(x[k]); return `<span class="${k === x.ans ? 'ok' : ''} ${ml ? 'ml' : ''}"><b>${k}</b> ${ml ? richText(x[k], im) : esc(x[k])}</span>`; }).join('')}</div>
      <div class="setans"><span class="muted s">Đáp án đúng:</span>${KEYS.filter((k) => x[k]).map((k) => `<button class="sa ${x.ans === k ? 'on' : ''}" data-act="setans" data-k="${k}" title="Đặt ${k} là đáp án đúng">${k}</button>`).join('')}</div>
      ${x.exp ? `<div class="qr-e">${ic('sparkle', 13)} ${richText(x.exp, im)}</div>` : ''}</div>
      <div class="qr-a"><button class="btn icon ghost sm" data-act="up" title="Lên một câu" ${i === 0 ? 'disabled' : ''}>${ic('left', 15).replace('<svg', '<svg style="transform:rotate(90deg)"')}</button>
        <button class="btn icon ghost sm" data-act="down" title="Xuống một câu" ${i === qs.length - 1 ? 'disabled' : ''}>${ic('left', 15).replace('<svg', '<svg style="transform:rotate(-90deg)"')}</button>
        <button class="btn icon ghost sm" data-act="moveto" title="Chuyển tới vị trí số…">${ic('move', 16)}</button>
        <button class="btn icon ghost sm" data-act="dup" title="Nhân bản câu này">${ic('copy', 16)}</button>
        <button class="btn icon ghost sm" data-act="edit" title="Sửa (kể cả chèn ảnh)">${ic('edit', 16)}</button><button class="btn icon ghost sm" data-act="del" title="Xóa">${ic('trash', 16)}</button></div></div>`;
  }
  function listHtml() {
    const vis = visible();
    return `<div class="muted s qcount">Hiện <b>${vis.length}</b>/${qs.length} câu${filter !== 'all' || search ? ' (đang lọc)' : ''}</div>${vis.length ? vis.slice(0, shown).map(([x, i]) => card(x, i)).join('') : `<div class="card pad">${empty('search', 'Không có câu nào khớp bộ lọc', 'Thử xóa từ khóa hoặc chọn "Tất cả câu".')}</div>`}
      ${vis.length > shown ? `<div class="row center"><button class="btn" data-act="more">Hiện thêm (${vis.length - shown} câu nữa)</button></div>` : ''}`;
  }
  function drawList() { box.querySelector('#qlist').innerHTML = listHtml(); renderMath(box.querySelector('#qlist')); renderAllPrev(); }
  function draw() {
    const nBad = qs.filter((x) => !isValidQuestion(x)).length;
    box.innerHTML = `<div class="toolbar">
        <button class="btn primary" data-act="add">${ic('plus', 16)} Thêm câu</button>
        <button class="btn" data-act="import">${ic('upload', 16)} Nhập từ file / dán văn bản</button>
        <button class="btn" data-act="sort" ${qs.length > 1 ? '' : 'disabled'}>${ic('list', 16)} Sắp xếp & đánh số</button>
        <button class="btn ${qs.some((x) => !x.ans) ? 'cta' : ''}" data-act="fastans" ${qs.length ? '' : 'disabled'}>${ic('check', 16)} Nhập đáp án nhanh</button>
        <button class="btn" data-act="export" ${qs.length ? '' : 'disabled'}>${ic('download', 16)} Tải file về</button></div>
      ${qs.length ? `<div class="toolbar"><div class="search grow">${ic('search', 16)}<input class="input" id="qsearch" placeholder="Tìm trong câu hỏi, đáp án, lời giải (không cần gõ dấu)…" value="${esc(search)}"></div>
        <select class="input w-auto" id="qfilter">${FILTERS.map(([k, t]) => `<option value="${k}" ${filter === k ? 'selected' : ''}>${t}${k === 'bad' && nBad ? ` (${nBad})` : ''}</option>`).join('')}</select></div>` : `<div class="card pad">${empty('file', 'Đề chưa có câu hỏi nào', 'Bấm "Thêm câu" để soạn trực tiếp hoặc "Nhập từ file" để tải lên Excel/Word/PDF.')}</div>`}
      <div class="qlist" id="qlist">${listHtml()}</div>`;
    renderMath(box); renderAllPrev();
  }
  const rowId = (e) => e.target.closest('.qrow')?.dataset.id;
  /** Lưu ảnh nếu có thay đổi: chỉ giữ ảnh còn được dùng. */
  async function syncImages(extraUsed = true, quiet = false) {
    const used = new Set(qs.flatMap((x) => [x.q, x.A, x.B, x.C, x.D, x.exp].flatMap((t) => [...String(t || '').matchAll(/\(img:([\w-]+)\)/g)].map((m) => m[1]))));
    const next = {}; for (const [k, v] of Object.entries({ ...imgs, ...(extraUsed ? pending : {}) })) if (used.has(k)) next[k] = v;
    const changed = Object.keys(next).length !== Object.keys(imgs).length || Object.keys(next).some((k) => !(k in imgs));
    imgs = next; pending = {};
    return changed;
  }
  const moveTo = (i, j) => { const [x] = qs.splice(i, 1); qs.splice(j, 0, x); };

  box.onclick = async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, qid = rowId(e), i = qs.findIndex((x) => x.id === qid);
    try {
      if (act === 'add') {
        const nq = { id: newQuestionId(qs), q: '', A: '', B: '', C: '', D: '', ans: '', exp: '' };
        qs.push(nq); editing = nq.id; isNew = true; filter = 'all'; search = ''; shown = Math.max(shown, qs.length); draw();
        box.querySelector('.qrow.editing')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (act === 'edit') { editing = qid; isNew = false; pending = {}; draw(); }
      else if (act === 'dup') {
        const c = { ...qs[i], id: newQuestionId(qs) }; delete c.srcNo; qs.splice(i + 1, 0, c); editing = c.id; isNew = true; filter = 'all'; search = ''; draw();
        box.querySelector('.qrow.editing')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      else if (act === 'cancel') { if (isNew) qs = qs.filter((x) => x.id !== editing); editing = null; isNew = false; pending = {}; draw(); }
      else if (act === 'pickimg') { fileTarget = b.dataset.f; box.querySelector('#e-file').click(); }
      else if (act === 'rmimg') {
        const el = box.querySelector('#' + b.dataset.f); el.value = el.value.replace(new RegExp(`!\\[[^\\]]*\\]\\(img:${b.dataset.id}\\)\\n?`, 'g'), '').replace(/^\n+/, ''); renderPrev(b.dataset.f);
      }
      else if (act === 'save') {
        const g = (s) => box.querySelector(s).value;
        const r = finalize([{ id: qid, q: g('#e-q'), A: g('#e-A'), B: g('#e-B'), C: g('#e-C'), D: g('#e-D'), ans: box.querySelector('input[name=e-ans]:checked')?.value, exp: g('#e-exp'), num: qs[i].srcNo }]);
        if (!r.questions.length) return toast(r.errors[0] || 'Câu hỏi chưa hợp lệ.', 'error');
        qs[i] = { ...r.questions[0], id: qid }; editing = null; isNew = false;
        const imgChanged = await syncImages(); await saveWithProgress('Đang lưu câu hỏi', { images: imgChanged }); draw();
        const pr = questionProblem(qs[i]); if (pr) toast(`Đã lưu, nhưng câu này chưa hoàn chỉnh (${pr}) nên học viên chưa làm được.`, 'info', 6000); else toast('Đã lưu câu hỏi.', 'success');
      } else if (act === 'del') {
        if (!(await confirmBox(`Xóa câu ${i + 1}?`, 'Xóa', true))) return;
        qs.splice(i, 1); const ch = await syncImages(false); await saveWithProgress('Đang xóa câu hỏi', { images: ch }); draw();
      } else if (act === 'up' || act === 'down') {
        const j = act === 'up' ? i - 1 : i + 1; if (j < 0 || j >= qs.length) return;
        moveTo(i, j); await persist(); drawList();
      } else if (act === 'moveto') {
        const v = await promptBox(`Chuyển câu ${i + 1}`, `Vị trí mới (từ 1 đến ${qs.length})`, String(i + 1), 'Chuyển');
        const j = Math.round(+v) - 1; if (!v || !(j >= 0 && j < qs.length) || j === i) return;
        moveTo(i, j); await persist(); drawList(); toast(`Đã chuyển tới vị trí ${j + 1}.`, 'success');
      } else if (act === 'more') { shown += 50; drawList(); }
      else if (act === 'setans') { if (i >= 0) { qs[i] = { ...qs[i], ans: b.dataset.k }; await persist(); drawList(); } }
      else if (act === 'sort') {
        const hasSrc = qs.some((x) => x.srcNo);
        const v = await modal({
          title: 'Sắp xếp & đánh số lại', okText: 'Áp dụng',
          html: `<p class="muted" style="margin-top:0">Số thứ tự câu (1, 2, 3…) luôn tự cập nhật theo vị trí. Chọn cách sắp xếp lại:</p>
            <label class="check"><input type="radio" name="so" value="src" ${hasSrc ? 'checked' : 'disabled'}> Theo <b>số câu gốc</b> trong file (vd Câu 151, 152…) ${hasSrc ? '' : '<small class="muted">(đề này chưa có số gốc)</small>'}</label>
            <label class="check"><input type="radio" name="so" value="shuffle" ${hasSrc ? '' : 'checked'}> <b>Xáo trộn</b> ngẫu nhiên</label>
            <label class="check"><input type="radio" name="so" value="reverse"> <b>Đảo ngược</b> thứ tự (câu cuối lên đầu)</label>
            <label class="check"><input type="radio" name="so" value="clear" ${hasSrc ? '' : 'disabled'}> <b>Bỏ số gốc</b>, chỉ dùng số 1, 2, 3… (không đổi vị trí)</label>`,
          onOk: (m) => m.querySelector('input[name=so]:checked')?.value,
        });
        if (!v) return;
        if (v === 'src') qs.sort((a, b2) => (a.srcNo || 1e9) - (b2.srcNo || 1e9));
        else if (v === 'shuffle') for (let k = qs.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [qs[k], qs[r]] = [qs[r], qs[k]]; }
        else if (v === 'reverse') qs.reverse();
        else if (v === 'clear') qs = qs.map(({ srcNo, ...rest }) => rest);
        await saveWithProgress('Đang sắp xếp lại câu hỏi'); draw(); toast('Đã sắp xếp lại và đánh số lại câu hỏi.', 'success');
      }
      else if (act === 'fastans') {
        const noAns = qs.filter((x) => !x.ans).length;
        const res = await modal({
          title: 'Nhập đáp án nhanh', okText: 'Áp dụng đáp án', wide: true,
          html: `<p class="muted" style="margin-top:0">Hiện có <b>${qs.length}</b> câu, trong đó <b>${noAns}</b> câu chưa có đáp án đúng. Dán hoặc gõ đáp án theo một trong các cách:</p>
            <ul class="plain s"><li><b>Chuỗi theo thứ tự câu:</b> <code>CDBAABCDDA…</code> (có dấu cách hoặc phẩy cũng được)</li><li><b>Theo số câu:</b> <code>151.C 152.D 153.B</code> hoặc mỗi dòng <code>151 C</code> (số trong file gốc hoặc số thứ tự)</li></ul>
            <textarea class="input" id="fa" rows="5" placeholder="Ví dụ: CDBAABCDDABCDABC…"></textarea>
            <div class="stack" style="margin-top:8px"><label class="check"><input type="radio" name="fm" value="blank" checked> Chỉ điền các câu <b>chưa có đáp án</b></label><label class="check"><input type="radio" name="fm" value="all"> <b>Ghi đè</b> cả những câu đã có đáp án</label></div>
            <div class="note" id="fapv" style="margin-top:10px">${ic('info', 16)}<span>Chưa nhập gì.</span></div>`,
          onOpen: (m) => {
            const calc = () => {
              const r = parseAnswerString(m.querySelector('#fa').value, qs), all = m.querySelector('input[name=fm]:checked').value === 'all';
              let ok = 0, skipHas = 0, noOpt = 0; Object.entries(r.map).forEach(([i, c]) => { const x = qs[+i]; if (!x[c]) noOpt++; else if (x.ans && !all) skipHas++; else ok++; });
              m.querySelector('#fapv').innerHTML = `${ic('info', 16)}<span>${r.total ? `Đọc được <b>${r.total}</b> đáp án (${r.mode === 'num' ? 'theo số câu' : 'theo thứ tự'}). Sẽ gán cho <b>${ok}</b> câu${skipHas ? `, giữ nguyên ${skipHas} câu đã có đáp án` : ''}${noOpt ? `, bỏ qua ${noOpt} câu vì đáp án đó đang trống` : ''}${r.mode === 'seq' && r.total > qs.length ? `. Thừa ${r.total - qs.length} đáp án (đề chỉ có ${qs.length} câu)` : ''}${r.mode === 'seq' && r.total < qs.length ? `. Còn ${qs.length - r.total} câu cuối chưa có đáp án` : ''}.</span>` : 'Chưa nhập gì.'}</span>`;
            };
            m.addEventListener('input', calc); m.addEventListener('change', calc);
          },
          onOk: (m) => { const r = parseAnswerString(m.querySelector('#fa').value, qs); if (!r.total) throw new Error('Hãy nhập đáp án trước (vd CDBAAB… hoặc 151.C 152.D).'); return { map: r.map, all: m.querySelector('input[name=fm]:checked').value === 'all' }; },
        });
        if (!res) return;
        let n = 0; qs = qs.map((x, k) => { const c = res.map[k]; if (!c || !x[c] || (x.ans && !res.all)) return x; n++; return { ...x, ans: c }; });
        await saveWithProgress('Đang lưu đáp án'); draw(); toast(`Đã gán đáp án cho ${n} câu.`, 'success');
      }
      else if (act === 'export') exportDialog(quiz.title, qs, imgs);
      else if (act === 'import') {
        const r = await importModal(qs.length);
        if (!r) return;
        const nImg = Object.keys(r.images || {}).length;
        imgs = r.replace ? { ...(r.images || {}) } : { ...imgs, ...(r.images || {}) };
        qs = r.replace ? r.questions : mergeQuestions(qs, r.questions);
        await saveWithProgress(`Đang lưu ${r.questions.length} câu${nImg ? ` và ${nImg} hình` : ''}`, { images: !!(nImg || r.replace) }); draw(); toast(`Đã nhập ${r.questions.length} câu${nImg ? ` và ${nImg} hình ảnh` : ''}.`, 'success');
      }
    } catch (err) { toast(err.message, 'error'); }
  };
  box.oninput = (e) => {
    if (e.target.id === 'qsearch') { search = e.target.value; shown = 50; drawList(); }
    else if (e.target.closest?.('.qedit') && e.target.tagName === 'TEXTAREA') renderPrev(e.target.id);
  };
  box.onchange = async (e) => {
    if (e.target.id === 'qfilter') { filter = e.target.value; shown = 50; drawList(); }
    else if (e.target.id === 'e-file') { const files = [...e.target.files]; e.target.value = ''; for (const f of files) await addImageFile(f, fileTarget).catch((err) => toast(err.message, 'error')); }
  };
  box.addEventListener('paste', (e) => {
    const t = e.target; if (!t.id || !t.id.startsWith('e-')) return;
    const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); addImageFile(f, t.id).catch((err) => toast(err.message, 'error')); }
  });
  box.addEventListener('dragover', (e) => { if (e.target.id?.startsWith('e-') && [...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  box.addEventListener('drop', (e) => {
    const t = e.target; if (!t.id || !t.id.startsWith('e-')) return;
    const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); addImageFile(f, t.id).catch((err) => toast(err.message, 'error')); }
  });
  draw();
}

/** Chọn định dạng tải về: Excel, Word (.docx), PDF. */
function exportDialog(title, qs, imgs) {
  const hasImg = qs.some((x) => /\(img:/.test([x.q, x.A, x.B, x.C, x.D, x.exp].join(' ')));
  const hasMath = qs.some((x) => /\$[^$]+\$/.test([x.q, x.A, x.B, x.C, x.D, x.exp].join(' ')));
  const opts = [['word', 'Word (.docx)', `Ảnh được nhúng vào file${hasMath ? '; công thức thành Equation của Word' : ''}. Đáp án đúng được gạch chân`, 'file'],
    ...(hasMath ? [['wordtxt', 'Word — công thức dạng chữ', 'Dùng khi bản Word cũ không hiện công thức (x², √, a/b…)', 'file']] : []),
    ['pdfa', 'PDF có đáp án', 'Hộp thoại in → chọn "Lưu dưới dạng PDF". Có ảnh và công thức', 'download'], ['pdf', 'PDF đề thi', 'Không có đáp án, để phát cho học viên', 'download'],
    ['xlsx', 'Excel — câu hỏi', `Để lưu trữ/chỉnh sửa${hasImg || hasMath ? '. Hình ghi "[hình]", công thức viết bằng chữ' : ''}`, 'file'],
    ['ans', 'Excel — chỉ bảng đáp án', 'Cột: Câu, Số câu gốc, Đáp án đúng, Nội dung đáp án', 'file']];
  return modal({
    title: 'Tải file về', hideOk: true, cancelText: 'Đóng',
    html: `<div class="stack">${opts.map(([k, t, d, i]) => `<button class="btn block left exp-opt" data-x="${k}">${ic(i, 18)}<span><b>${t}</b><small class="muted">${d}</small></span></button>`).join('')}</div>`,
    onOpen: (box) => box.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-x]'); if (!b) return; box.close(null);
      const k = b.dataset.x;
      try {
        if (k === 'xlsx') exportQuestionsXlsx(title, qs); else if (k === 'ans') exportAnswersXlsx(title, qs);
        else if (k === 'word' || k === 'wordtxt') await withProgress('Đang tạo file Word', async (set) => { set(null, hasImg ? 'Đang nhúng hình ảnh…' : 'Đang tạo file…'); await exportQuestionsWord(title, qs, imgs, k === 'wordtxt'); });
        else { exportQuestionsPdf(title, qs, k === 'pdfa', imgs); toast('Chọn "Lưu dưới dạng PDF" trong hộp thoại in.', 'info', 5000); }
      } catch (err) { toast('Không xuất được: ' + err.message, 'error'); }
    }),
  });
}

function importModal(existing) {
  let res = null, reading = false;
  return modal({
    title: 'Nhập câu hỏi', wide: true, okText: 'Áp dụng',
    html: `<div class="seg"><button class="on" data-t="file">Tải file lên</button><button data-t="paste">Dán văn bản từ Word</button></div>
      <div id="p-file"><label class="drop">${ic('upload', 30)}<b>Chọn hoặc kéo thả file vào đây (chọn được nhiều file)</b><span>.xlsx · .docx · .pdf · .csv · .json · .txt</span><input type="file" id="fi" hidden multiple accept=".xlsx,.xls,.csv,.json,.docx,.pdf,.txt"></label>
        <p class="muted s">Excel: cột STT, Mã câu, Câu hỏi, A, B, C, D, Đáp án, Giải thích. Word: gạch chân đáp án đúng hoặc ghi dòng "Đáp án: A". PDF cần có dòng "Đáp án: …" (PDF không lưu được gạch chân).</p>
        <div class="row"><button class="btn sm" type="button" id="tplX">Tải Excel mẫu</button><button class="btn sm" type="button" id="tplW">Tải Word mẫu</button></div></div>
      <div id="p-paste" class="hide"><textarea class="input" id="tx" rows="9" placeholder="Câu 1: Thủ đô của Việt Nam?&#10;A. Hà Nội&#10;B. Huế&#10;C. Đà Nẵng&#10;D. Cần Thơ&#10;Đáp án: A&#10;Giải thích: …"></textarea><button class="btn" id="parse" style="margin-top:8px">Phân tích văn bản</button></div>
      <div id="pv"></div>
      ${existing ? `<div class="field" style="margin-top:12px"><span>Cách nhập</span><label class="check"><input type="radio" name="md" value="add" checked> Thêm vào cuối đề (đang có ${existing} câu)</label><label class="check"><input type="radio" name="md" value="rep"> Thay thế toàn bộ câu hỏi hiện có</label></div>` : ''}`,
    onOpen: (m) => {
      const show = (r) => {
        res = r;
        const n = r.questions.length, bad = r.warnings.length, skip = r.errors.length, ni = Object.keys(r.images || {}).length;
        m.querySelector('#pv').innerHTML = `<div class="note ${n && !bad ? 'ok' : 'warn'}" style="margin-top:12px">${ic(n && !bad ? 'check' : 'alert', 16)}<span>Đọc được <b>${n}</b> câu${ni ? ` và <b>${ni}</b> hình ảnh` : ''}${bad ? `, trong đó <b>${bad}</b> câu chưa hoàn chỉnh (thiếu đáp án đúng hoặc chưa đủ 2 đáp án). <b>Vẫn nhập</b> để bạn bổ sung sau` : ''}${skip ? `. Bỏ qua <b>${skip}</b> mục không có nội dung` : ''}.</span></div>
          ${bad || skip ? `<ul class="errs">${[...r.warnings, ...r.errors].slice(0, 8).map((x) => `<li>${esc(x)}</li>`).join('')}${bad + skip > 8 ? `<li>… và ${bad + skip - 8} mục khác</li>` : ''}</ul>` : ''}`;
      };
      m.querySelector('#tplX').onclick = downloadTemplate; m.querySelector('#tplW').onclick = downloadWordTemplate;
      m.querySelectorAll('.seg [data-t]').forEach((b) => (b.onclick = () => {
        m.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('on', x === b));
        m.querySelector('#p-file').classList.toggle('hide', b.dataset.t !== 'file');
        m.querySelector('#p-paste').classList.toggle('hide', b.dataset.t !== 'paste');
      }));
      const loadFiles = async (files) => {
        if (!files.length) return;
        reading = true; res = null;
        m.querySelector('#pv').innerHTML = `<div class="note" style="margin-top:12px">${ic('refresh', 16)}<span>Đang đọc ${files.length} file…</span></div>`;
        try { show(await parseMany(files)); reading = false; } catch (err) { reading = false; res = null; m.querySelector('#pv').innerHTML = `<div class="note warn" style="margin-top:12px">${ic('alert', 16)}<span>${esc(err.message)}</span></div>`; }
      };
      m.querySelector('#fi').onchange = (e) => loadFiles([...e.target.files]);
      const dz = m.querySelector('.drop');
      ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('over'); }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('over'); }));
      dz.addEventListener('drop', (e) => loadFiles([...(e.dataTransfer?.files || [])]));
      m.querySelector('#parse').onclick = async () => {
        const { parseQuestionText } = await import('./lib.js');
        show(parseQuestionText(m.querySelector('#tx').value));
      };
    },
    onOk: (m) => {
      if (reading) throw new Error('Đang đọc file, vui lòng đợi vài giây rồi bấm Áp dụng.');
      if (!res || !res.questions.length) throw new Error('Chưa có câu hỏi hợp lệ để nhập.');
      return { questions: res.questions, images: res.images || {}, replace: m.querySelector('input[name=md]:checked')?.value === 'rep' };
    },
  });
}

// ====================== TAB: GIAO BÀI & CÀI ĐẶT (một trang) ======================
async function tabSettings({ id, quiz, box }) {
  box.innerHTML = loading();
  const [classes, users] = await Promise.all([getClasses(), getAll('users')]);
  const students = users.filter((u) => u.role === 'user' && u.status !== 'blocked').sort((a, b) => String(a.displayName).localeCompare(String(b.displayName), 'vi'));
  const sw = (i, t, d, on) => `<label class="sw-row"><div><b>${t}</b><span class="muted">${d}</span></div><span class="switch"><input type="checkbox" id="${i}" ${on ? 'checked' : ''}><i></i></span></label>`;
  const practice = quiz.mode === 'practice';
  const desc = { exam: 'Làm xong nộp bài mới thấy đáp án và điểm. Học viên tự chọn xem từng câu hoặc cả trang.', practice: 'Chọn đáp án, bấm Kiểm tra mới hiện đúng/sai kèm lời giải.' };
  box.innerHTML = `<div class="card pad"><h3>${ic('send', 18)} Giao đề cho ai?</h3><div id="ap"></div></div>
    <div class="card pad" style="margin-top:14px"><h3>Cài đặt đề</h3>
      <div class="cfg-row"><div><b>Loại đề</b><p class="muted" id="kdesc" style="margin:2px 0 0">${practice ? desc.practice : desc.exam}</p></div>
        <div class="bigseg"><label><input type="radio" name="kind" value="practice" ${practice ? 'checked' : ''}><span>Luyện tập</span></label><label><input type="radio" name="kind" value="exam" ${!practice ? 'checked' : ''}><span>Kiểm tra</span></label></div></div>
      <label class="field" style="margin-top:14px"><span>Tên đề</span><input class="input" id="title" value="${esc(quiz.title)}"></label>
      <div class="two"><label class="field"><span>Thời gian (phút)</span><input class="input" type="number" min="0" id="minutes" value="${quiz.minutes ?? 0}"><small class="muted">0 = không giới hạn</small></label>
        <label class="field"><span>Số câu mỗi lần làm</span><input class="input" type="number" min="0" id="pick" value="${quiz.pickCount || 0}"><small class="muted">0 = làm hết. Số khác = bốc ngẫu nhiên</small></label></div>
      ${sw('shuf', 'Đảo câu hỏi và đáp án', 'Mỗi lần làm, thứ tự câu hỏi và đáp án A, B, C, D được xáo trộn.', isOn(quiz.shuffleQ) || isOn(quiz.shuffleA))}</div>
    <details class="adv"><summary>${ic('settings', 17)} Nâng cao</summary><div class="adv-b">
      ${sw('review', 'Cho xem lại đáp án sau khi nộp', 'Tắt thì học viên chỉ thấy điểm.', !quiz.lockReview)}
      ${sw('hidden', 'Ẩn đề', 'Học viên không thấy đề, chỉ xem được điểm đã làm.', quiz.hidden)}
      <div class="two" style="margin-top:12px"><label class="field"><span>Điểm đạt (thang 10)</span><input class="input" type="number" min="0" max="10" step="0.5" id="pass" value="${quiz.passScore ?? 5}"></label>
        <label class="field"><span>Số lần làm tối đa</span><input class="input" type="number" min="0" id="max" value="${quiz.maxAttempts || 0}"><small class="muted">0 = không giới hạn</small></label></div>
      <div class="two"><label class="field"><span>Mở đề lúc</span><input class="input" type="datetime-local" id="openAt" value="${toLocalInput(quiz.openAt)}"></label>
        <label class="field"><span>Đóng đề lúc</span><input class="input" type="datetime-local" id="closeAt" value="${toLocalInput(quiz.closeAt)}"></label></div>
      <label class="field"><span>Lời nhắn cho học viên</span><textarea class="input" id="desc" rows="2">${esc(quiz.description || '')}</textarea></label>
      <button class="btn danger-o" id="del">${ic('trash', 16)} Xóa đề này</button></div></details>
    <div class="row" style="margin-top:16px"><button class="btn primary lg" id="save">${ic('save', 16)} Lưu</button></div>`;
  const picker = mountAssignPicker(box.querySelector('#ap'), { classes, students, value: { audience: audienceOf(quiz), allowedClasses: quiz.allowedClasses, allowedUsers: quiz.allowedUsers, guest: quiz.guest } });
  box.addEventListener('change', (e) => {
    if (e.target.name === 'kind') box.querySelector('#kdesc').textContent = desc[e.target.value];
  });
  box.querySelector('#save').onclick = async (e) => {
    const g = (s) => box.querySelector(s);
    const title = g('#title').value.trim(); if (!title) return toast('Tên đề không được để trống.', 'error');
    const v = picker.get(), err = picker.check(v); if (err) return toast(err, 'error');
    e.currentTarget.disabled = true;
    try {
      const mode = g('input[name=kind]:checked').value === 'practice' ? 'practice' : 'exam'; // cách hiển thị do học viên chọn
      await applyAssign([id], v, {
        title, description: g('#desc').value.trim(), minutes: Math.max(0, +g('#minutes').value || 0), pickCount: Math.max(0, parseInt(g('#pick').value) || 0),
        passScore: Math.min(10, Math.max(0, +g('#pass').value || 0)), maxAttempts: Math.max(0, parseInt(g('#max').value) || 0),
        openAt: fromLocalInput(g('#openAt').value), closeAt: fromLocalInput(g('#closeAt').value),
        mode, shuffleQ: g('#shuf').checked, shuffleA: g('#shuf').checked, lockReview: !g('#review').checked, hidden: g('#hidden').checked,
      });
      toast(v.audience === 'none' ? 'Đã lưu. Đề đang ở dạng nháp (chưa giao).' : 'Đã lưu và giao bài.', 'success'); go('/admin/quiz/' + id + '?tab=settings');
    } catch (er) { toast(er.message, 'error'); e.currentTarget.disabled = false; }
  };
  box.querySelector('#del').onclick = async () => {
    if (!(await confirmBox(`Xóa đề "${quiz.title}"? Lịch sử làm bài của học viên vẫn được giữ.`, 'Xóa đề', true))) return;
    await F.deleteDoc(F.doc(db, 'quizzes', id)); await deleteQuizContent(id);
    toast('Đã xóa đề.', 'success'); go(quiz.folderId ? '/admin/f/' + quiz.folderId : '/admin/exams');
  };
}
