// Giao diện làm bài (3 dạng) và màn hình kết quả / xem lại.
import { db, F } from './fb.js';
import { state, go, isAdmin } from './state.js';
import { esc, KEYS, MODES, grade, fmtTime, fmtDate, fmtScore, canSee, buildPlan, richText, attemptClasses, isValidQuestion, canSeeQuiz, qtype, QTYPES, gradeQuestion, answerText } from './lib.js';
import { confirmBox } from './ui.js';
import { getContent, getContentFull, getQuiz, getFolders } from './data.js';
import { ic } from './icons.js';
import { toast, modal, loading, empty, renderMath, beep, isSoundOn, setSound, store, themeBtn } from './ui.js';

const letter = (pos) => String.fromCharCode(65 + pos);

/** HTML xem lại một câu (dùng ở trang kết quả). keys = thứ tự đáp án đã hiển thị. */
const fmtCredit = (c) => String(Math.round(c * 100) / 100).replace('.', ',');
export function reviewQuestionHtml(q, idx, keys, chosen, imgs) {
  const t = qtype(q), { answered, credit } = gradeQuestion(q, chosen);
  const status = !answered ? 'blank' : credit >= 1 ? 'ok' : credit > 0 ? 'part' : 'no';
  const label = { blank: 'Chưa làm', ok: 'Đúng', part: `Đúng một phần · ${fmtCredit(credit)} điểm`, no: 'Sai' }[status];
  let body = '';
  if (t === 'tf') {
    body = `<div class="tf-list">${KEYS.filter((k) => String(q[k] || '').trim()).map((k) => {
      const i = KEYS.indexOf(k), mine = String(chosen || '')[i], right = String(q.ans || '')[i], c = mine === right ? 'ok' : mine === 'T' || mine === 'F' ? 'no' : 'blank';
      return `<div class="tf-row static ${c}"><span class="ol">${k.toLowerCase()}</span><div class="ot rt">${richText(q[k], imgs)}</div><div class="tf-res"><small>${mine === 'T' ? 'Bạn chọn: Đúng' : mine === 'F' ? 'Bạn chọn: Sai' : 'Chưa chọn'}</small><b class="${right === 'T' ? 'ok' : 'no'}">Đáp án: ${right === 'T' ? 'Đúng' : 'Sai'}</b></div></div>`;
    }).join('')}</div>`;
  } else if (t === 'fill' || t === 'num') {
    body = `<div class="ans-review"><div class="ar ${status === 'ok' ? 'ok' : status === 'blank' ? 'blank' : 'no'}"><small>Bạn trả lời</small><b>${answered ? esc(chosen) : '—'}</b></div><div class="ar ok"><small>Đáp án đúng</small><b>${esc(answerText(q))}</b></div></div>`;
  } else {
    body = `<div class="opts">${keys.map((k, pos) => {
      let c = 'opt static';
      if (k === q.ans) c += ' correct'; else if (k === chosen) c += ' wrong';
      const tag = k === q.ans ? '<em class="otag ok">Đáp án đúng</em>' : k === chosen ? '<em class="otag no">Bạn chọn</em>' : '';
      return `<div class="${c}"><span class="ol">${letter(pos)}</span><span class="ot rt">${richText(q[k], imgs)}</span>${tag}</div>`;
    }).join('')}</div>`;
  }
  return `<article class="qcard review ${status}"><div class="qhead"><span class="qno">Câu ${idx + 1}${t !== 'mc' ? `<em class="qtype">${QTYPES[t]}</em>` : ''}</span><span class="rstat ${status}">${status === 'ok' ? ic('check', 14) : status === 'no' ? ic('x', 14) : ic('alert', 14)} ${label}</span></div>
    <div class="qtext rt">${richText(q.q, imgs)}</div>${body}
    ${q.exp ? `<div class="explain"><b>${ic('sparkle', 15)} Lời giải</b><div class="rt">${richText(q.exp, imgs)}</div></div>` : ''}</article>`;
}

// ====================================================================
//                         MÀN HÌNH LÀM BÀI
// ====================================================================
export async function renderExam(root, p) {
  root.innerHTML = loading();
  const ref = F.doc(db, 'attempts', p.id);
  const snap = await F.getDoc(ref);
  if (!snap.exists() || snap.data().uid !== state.user.uid) { root.innerHTML = `<div class="card pad">${empty('alert', 'Không tìm thấy bài làm')}</div>`; return; }
  const a = { id: p.id, ...snap.data() };
  if (a.status === 'submitted') { go('/result/' + a.id); return; }
  const full = await getContentFull(a.quizId), imgs = full.imgs;
  let qs = full.questions.filter(isValidQuestion); // câu chưa có đáp án đúng/đủ đáp án không đưa vào bài
  if (a.subset) { const ids = new Set(a.plan?.qOrder || []); qs = qs.filter((q) => ids.has(q.id)); } // ôn câu sai hoặc bốc ngẫu nhiên
  if (!qs.length) { root.innerHTML = `<div class="card pad">${empty('alert', 'Đề này chưa có câu hỏi hoặc đã bị xóa')}<a class="btn" href="#/">Về trang chủ</a></div>`; return; }

  const byId = Object.fromEntries(qs.map((q) => [q.id, q]));
  const order = (a.plan?.qOrder || []).filter((id) => byId[id]);
  if (!a.subset) qs.forEach((q) => { if (!order.includes(q.id)) order.push(q.id); }); // câu mới thêm sau khi bắt đầu
  const n = order.length;
  const optKeys = (id) => {
    const q = byId[id];
    const base = (a.plan?.oOrder?.[id] || KEYS).filter((k) => String(q[k] || '').trim());
    KEYS.forEach((k) => { if (String(q[k] || '').trim() && !base.includes(k)) base.push(k); });
    return base;
  };
  const practice = a.mode === 'practice';
  let scroll = a.mode === 'scroll'; // Kiểm tra: học viên đổi từng câu ⇄ cả trang ngay trong lúc làm
  const lk = 'quiz_att_' + a.id;
  const ZOOMS = [0.9, 1, 1.15, 1.3, 1.5];
  let zi = Math.max(0, Math.min(ZOOMS.length - 1, +(store.get('quiz_zoom') ?? 1)));

  // checked = các câu đã bấm "Kiểm tra" (chỉ ở chế độ luyện tập)
  const S = { answers: { ...(a.answers || {}) }, marked: new Set(a.marked || []), checked: new Set(a.checked || []), cur: Math.min(a.cur || 0, n - 1) };
  try {
    const loc = JSON.parse(store.get(lk) || 'null');
    if (loc?.answers) for (const [k, v] of Object.entries(loc.answers)) if (!(k in S.answers) && byId[k]) S.answers[k] = v;
  } catch (e) { /* bỏ qua */ }
  if (practice) Object.keys(S.answers).forEach((id) => { if (!byId[id]) S.checked.delete(id); });

  document.body.classList.add('in-exam');
  root.innerHTML = `
  <div class="exam" id="exam" style="--z:${ZOOMS[zi]}">
    <header class="exam-top">
      <button class="btn" id="back" aria-label="Quay lại">${ic('left', 16)}<span class="hide-m">Quay lại</span></button>
      <div class="et-c"><b>${esc(a.quizTitle)}</b><span>Thí sinh: ${esc(a.userName || state.profile?.displayName || '')}</span></div>
      <div class="et-r">
        <div class="timer" id="timer">${ic('clock', 16)}<span id="tv">--:--</span></div>
        ${practice ? '' : `<div class="seg-ic" role="group" aria-label="Cách hiển thị"><button data-lay="step" class="${scroll ? '' : 'on'}" title="Từng câu" aria-label="Xem từng câu">${ic('file', 18)}</button><button data-lay="scroll" class="${scroll ? 'on' : ''}" title="Cả trang" aria-label="Xem cả trang">${ic('list', 18)}</button></div>`}
        <button class="tool" id="zout" title="Thu nhỏ chữ" aria-label="Thu nhỏ chữ">${ic('zoomout', 18)}</button>
        <button class="tool" id="zin" title="Phóng to chữ" aria-label="Phóng to chữ">${ic('zoomin', 18)}</button>
        ${practice ? `<button class="tool" id="snd" title="Bật/tắt âm thanh" aria-label="Bật/tắt âm thanh">${ic(isSoundOn() ? 'volume' : 'mute', 18)}</button>` : ''}
      </div>
    </header>
    <div class="progress"><i id="bar"></i></div>
    <main class="exam-main" id="main"></main>
    <footer class="exam-bottom" id="bottom"></footer>
    <div class="cheer" id="cheer"></div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  const main = $('#main');
  let submitting = false, warned = false, lastFail = 0, timerT, hbT, cheerT;
  const isChecked = (id) => practice && S.checked.has(id);

  // ---------- Một câu hỏi (trắc nghiệm · Đúng/Sai · điền từ · điền số) ----------
  const tfMine = (id, k) => String(S.answers[id] || '')[KEYS.indexOf(k)];
  const isAns = (id) => gradeQuestion(byId[id], S.answers[id]).answered;
  function explainHtml(id) {
    const q = byId[id], t = qtype(q), { credit } = gradeQuestion(q, S.answers[id]), ok = credit >= 1;
    let head;
    if (t === 'tf') head = ok ? `${ic('check', 15)} Chính xác cả các ý!` : credit > 0 ? `${ic('alert', 15)} Đúng một phần — được ${fmtCredit(credit)} điểm` : `${ic('x', 15)} Chưa đúng`;
    else if (t === 'mc') head = ok ? `${ic('check', 15)} Chính xác!` : `${ic('x', 15)} Chưa đúng — đáp án đúng là ${letter(optKeys(id).indexOf(q.ans))}`;
    else head = ok ? `${ic('check', 15)} Chính xác!` : `${ic('x', 15)} Chưa đúng — đáp án đúng: <code>${esc(answerText(q))}</code>`;
    return `<b>${head}</b>${q.exp ? `<div class="rt">${richText(q.exp, imgs)}</div>` : ''}`;
  }
  function bodyHtml(i) {
    const id = order[i], q = byId[id], t = qtype(q), chk = isChecked(id), chosen = S.answers[id];
    if (t === 'tf') {
      return `<div class="pick-hint">Chọn Đúng hoặc Sai cho từng ý</div><div class="tf-list">${KEYS.filter((k) => String(q[k] || '').trim()).map((k) => {
        const mine = tfMine(id, k), right = String(q.ans || '')[KEYS.indexOf(k)], rc = chk ? (mine === right ? ' ok' : mine === 'T' || mine === 'F' ? ' no' : ' blank') : '';
        const btn = (v, lab) => `<button class="tfb${mine === v ? ' sel' : ''}${chk && right === v ? ' correct' : ''}" data-i="${i}" data-k="${k}" data-tf="${v}" ${chk ? 'disabled' : ''}>${lab}</button>`;
        return `<div class="tf-row${rc}" data-k="${k}"><span class="ol">${k.toLowerCase()}</span><div class="ot rt">${richText(q[k], imgs)}</div><div class="tf-btns">${btn('T', 'Đúng')}${btn('F', 'Sai')}</div></div>`;
      }).join('')}</div>`;
    }
    if (t === 'fill' || t === 'num') {
      const rc = chk ? (gradeQuestion(q, chosen).credit >= 1 ? ' ok' : ' no') : '';
      return `<div class="pick-hint">${t === 'num' ? 'Nhập đáp án là một số' : 'Nhập đáp án'}</div><div class="ans-input${rc}"><input class="input" data-i="${i}" data-txt type="text" ${t === 'num' ? 'inputmode="decimal"' : ''} autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${t === 'num' ? 'Ví dụ: 12,5' : 'Gõ đáp án của bạn'}" value="${esc(chosen || '')}" ${chk ? 'disabled' : ''}></div>`;
    }
    const opts = optKeys(id).map((k, pos) => {
      let c = 'opt';
      if (chk) { if (k === q.ans) c += ' correct'; else if (k === chosen) c += ' wrong'; }
      else if (chosen === k) c += ' sel';
      return `<button class="${c}" data-i="${i}" data-k="${k}" ${chk ? 'disabled' : ''}><span class="ol">${letter(pos)}</span><span class="ot rt">${richText(q[k], imgs)}</span></button>`;
    }).join('');
    return `<div class="pick-hint">Chọn một đáp án đúng</div><div class="opts">${opts}</div>`;
  }
  function qHtml(i) {
    const id = order[i], q = byId[id], chk = isChecked(id), mk = S.marked.has(id), t = qtype(q), ok = gradeQuestion(q, S.answers[id]).credit >= 1;
    return `<article class="qcard" id="qc-${i}"><div class="qhead"><span class="qno">Câu ${i + 1}<small>/${n}</small>${t !== 'mc' ? `<em class="qtype">${QTYPES[t]}</em>` : ''}</span>
      <button class="flag icon${mk ? ' on' : ''}" data-act="mark" data-i="${i}" title="Đánh dấu để xem lại" aria-label="Đánh dấu câu này">${ic('flag', 18)}</button></div>
      <div class="qtext rt">${richText(q.q, imgs)}</div>${bodyHtml(i)}${chk ? `<div class="explain ${ok ? 'ok' : 'no'}">${explainHtml(id)}</div>` : ''}</article>`;
  }
  /** Cập nhật câu hỏi TẠI CHỖ (đổi class, thêm lời giải) — không dựng lại thẻ nên không bị nhảy/giật trang. */
  function paintCard(i) {
    const card = document.getElementById('qc-' + i); if (!card) return;
    const id = order[i], q = byId[id], t = qtype(q), chosen = S.answers[id], chk = isChecked(id), g = gradeQuestion(q, chosen);
    if (t === 'mc') {
      card.querySelectorAll('.opt').forEach((b) => {
        const k = b.dataset.k;
        b.classList.toggle('sel', !chk && chosen === k); b.classList.toggle('correct', chk && k === q.ans); b.classList.toggle('wrong', chk && k === chosen && k !== q.ans); b.disabled = chk;
      });
    } else if (t === 'tf') {
      card.querySelectorAll('.tf-row').forEach((row) => {
        const k = row.dataset.k, mine = tfMine(id, k), right = String(q.ans || '')[KEYS.indexOf(k)];
        row.className = 'tf-row' + (chk ? (mine === right ? ' ok' : mine === 'T' || mine === 'F' ? ' no' : ' blank') : '');
        row.querySelectorAll('.tfb').forEach((b) => { b.classList.toggle('sel', mine === b.dataset.tf); b.classList.toggle('correct', chk && right === b.dataset.tf); b.disabled = chk; });
      });
    } else {
      const inp = card.querySelector('[data-txt]'); inp.disabled = chk; inp.closest('.ans-input').className = 'ans-input' + (chk ? (g.credit >= 1 ? ' ok' : ' no') : '');
    }
    card.querySelector('.flag').classList.toggle('on', S.marked.has(id));
    let ex = card.querySelector('.explain');
    if (chk) {
      if (!ex) { ex = document.createElement('div'); card.appendChild(ex); }
      ex.className = 'explain ' + (g.credit >= 1 ? 'ok' : 'no'); ex.innerHTML = explainHtml(id); renderMath(ex);
    } else if (ex) ex.remove();
  }

  function drawAll() {
    if (scroll) main.innerHTML = order.map((_, i) => qHtml(i)).join('');
    else drawSingle(0);
    renderMath(main); drawBottom(); updateBar();
  }
  function drawSingle(dir) {
    main.innerHTML = qHtml(S.cur);
    main.querySelector('.qcard').classList.add(dir > 0 ? 'in-next' : dir < 0 ? 'in-prev' : 'in-fade');
    renderMath(main); main.scrollTop = 0; // chỉ cuộn khung câu hỏi, hai thanh trên/dưới đứng yên
  }
  const doneCount = () => order.filter(isAns).length;
  function updateBar() { $('#bar').style.width = (doneCount() / n) * 100 + '%'; }

  function setLayout(sc) {
    if (sc === scroll || practice) return;
    scroll = sc; a.mode = sc ? 'scroll' : 'step'; store.set('quiz_layout', a.mode);
    root.querySelectorAll('[data-lay]').forEach((b) => b.classList.toggle('on', (b.dataset.lay === 'scroll') === scroll));
    persist({ mode: a.mode });
    drawAll();
    if (scroll) requestAnimationFrame(() => document.getElementById('qc-' + S.cur)?.scrollIntoView({ block: 'start' }));
  }

  // ---------- Thanh dưới: chỉ biểu tượng; NỘP BÀI nằm trong hộp thoại "Tổng hợp" để khỏi bấm nhầm ----------
  function drawBottom() {
    const last = S.cur === n - 1, id = order[S.cur];
    const prev = `<button class="btn icon-lg" data-act="prev" ${S.cur === 0 ? 'disabled' : ''} aria-label="Câu trước">${ic('left', 20)}</button>`;
    let left = '', right = '';
    if (practice) {
      left = `<button class="btn ghost icon-lg" id="restart" aria-label="Làm lại từ đầu" title="Làm lại từ đầu">${ic('refresh', 18)}</button>${prev}`;
      if (!S.checked.has(id)) right = `<button class="btn cta lg" data-act="check" ${isAns(id) ? '' : 'disabled'}>${ic('check', 18)} Kiểm tra</button>`;
      else if (last) right = `<button class="btn cta lg" data-act="finish">Kết thúc</button>`;
      else right = `<button class="btn primary lg" data-act="next">Tiếp ${ic('right', 16)}</button>`;
    } else if (!scroll) {
      left = prev; right = `<button class="btn primary icon-lg" data-act="next" ${last ? 'disabled' : ''} aria-label="Câu tiếp theo">${ic('right', 20)}</button>`;
    }
    $('#bottom').innerHTML = `<div class="eb-l">${left}</div><div class="eb-c"><button class="qcount" id="qlist" aria-label="Tổng hợp bài làm" title="Tổng hợp bài làm">${ic('list', 18)} ${scroll ? `${doneCount()}/${n}` : `${S.cur + 1}/${n}`}</button></div><div class="eb-r">${right}</div>`;
  }

  // ---------- Danh sách câu hỏi (cửa sổ) ----------
  async function openList() {
    const cells = order.map((id, i) => {
      let c = 'qn';
      if (isAns(id)) { c += ' done'; if (isChecked(id)) c += gradeQuestion(byId[id], S.answers[id]).credit >= 1 ? ' ok' : ' no'; }
      if (S.marked.has(id)) c += ' flag';
      if (i === S.cur && !scroll) c += ' cur';
      return `<button class="${c}" data-go="${i}">${i + 1}</button>`;
    }).join('');
    const v = await modal({
      title: 'Tổng hợp bài làm', wide: true, okText: practice ? 'Kết thúc' : 'Nộp bài', cancelText: 'Đóng',
      html: `<div class="gb-stat"><span>Đã làm <b>${doneCount()}</b>/${n}</span><span>Đánh dấu <b>${S.marked.size}</b></span></div><div class="qgrid">${cells}</div>
        <div class="legend"><span><i class="lgd"></i>Chưa làm</span><span><i class="lgd done"></i>Đã chọn</span><span><i class="lgd flag"></i>Đánh dấu</span>${practice ? '<span><i class="lgd ok"></i>Đúng</span><span><i class="lgd no"></i>Sai</span>' : ''}</div>`,
      onOpen: (box) => box.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'); if (g) { box.close(null); goTo(+g.dataset.go); } }),
    });
    if (v) askSubmit();
  }
  function goTo(i) {
    i = Math.max(0, Math.min(n - 1, i));
    const dir = i - S.cur; S.cur = i;
    if (scroll) document.getElementById('qc-' + i)?.scrollIntoView({ block: 'start' }); // nhảy thẳng tới câu (không trượt dài gây chóng mặt)
    else drawSingle(dir);
    drawBottom();
  }

  // ---------- Thông báo nhỏ gọn "Chính xác!" / "Chưa đúng" (không che câu hỏi) ----------
  const GOOD = ['Chính xác!', 'Tuyệt vời!', 'Làm tốt lắm!', 'Quá đỉnh!'], BAD = ['Chưa đúng', 'Cố lên!', 'Xem lời giải nhé'];
  function cheer(ok, credit = 0) {
    const pool = ok ? GOOD : credit > 0 ? ['Đúng một phần'] : BAD, el = $('#cheer'); if (!el) return;
    el.className = 'cheer ' + (ok ? 'good' : 'bad');
    el.innerHTML = `${ic(ok ? 'star' : 'x', 18)}<b>${pool[Math.floor(Math.random() * pool.length)]}</b>`;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(cheerT); cheerT = setTimeout(() => el.classList.remove('show'), 1500);
  }

  // ---------- Lưu ----------
  function persist(fields) {
    store.set(lk, JSON.stringify({ answers: S.answers }));
    F.updateDoc(ref, { ...fields, cur: S.cur, lastSeen: Date.now() }).catch(() => {
      if (!warned) { warned = true; toast('Chưa lưu lên máy chủ được (mất mạng?). Bài vẫn được giữ trên thiết bị này.', 'error', 5000); }
    });
  }
  function pick(i, k) {
    const id = order[i];
    if (submitting || isChecked(id)) return;
    const same = S.answers[id] === k; // bấm lại để bỏ chọn
    if (same) delete S.answers[id]; else S.answers[id] = k;
    S.cur = i;
    if (practice) beep('tap');
    paintCard(i); drawBottom(); updateBar();
    persist(same ? { [`answers.${id}`]: F.deleteField() } : { [`answers.${id}`]: k, log: F.arrayUnion({ q: id, k, t: Date.now() }) });
  }
  /** Đúng/Sai: bấm Đúng hoặc Sai cho từng ý (bấm lại để bỏ chọn). Đáp án lưu dạng "TFT-" theo vị trí a–d. */
  function pickTf(i, k, v) {
    const id = order[i]; if (submitting || isChecked(id)) return;
    const BL = '-'.repeat(KEYS.length), cur = String(S.answers[id] || BL).padEnd(KEYS.length, '-').split(''), idx = KEYS.indexOf(k);
    cur[idx] = cur[idx] === v ? '-' : v; const val = cur.join('');
    if (val === BL) delete S.answers[id]; else S.answers[id] = val;
    S.cur = i; if (practice) beep('tap');
    paintCard(i); drawBottom(); updateBar();
    persist(val === BL ? { [`answers.${id}`]: F.deleteField() } : { [`answers.${id}`]: val, log: F.arrayUnion({ q: id, k: k + v, t: Date.now() }) });
  }
  /** Điền từ / điền số: lưu ngay trong máy, gửi lên máy chủ sau khi ngừng gõ ~0,5 giây. */
  let txtT;
  function setText(i, v) {
    const id = order[i]; if (submitting || isChecked(id)) return;
    if (String(v).trim() === '') delete S.answers[id]; else S.answers[id] = String(v);
    S.cur = i; store.set(lk, JSON.stringify({ answers: S.answers })); drawBottom(); updateBar();
    clearTimeout(txtT);
    txtT = setTimeout(() => persist(S.answers[id] === undefined ? { [`answers.${id}`]: F.deleteField() } : { [`answers.${id}`]: S.answers[id], log: F.arrayUnion({ q: id, k: String(S.answers[id]).slice(0, 40), t: Date.now() }) }), 500);
  }
  /** Luyện tập: bấm "Kiểm tra" mới hiện đúng/sai (tránh chạm nhầm). */
  function check() {
    const id = order[S.cur];
    if (!practice || submitting || S.checked.has(id)) return;
    const { answered, credit } = gradeQuestion(byId[id], S.answers[id]); if (!answered) return;
    clearTimeout(txtT); S.checked.add(id);
    const ok = credit >= 1;
    beep(ok ? 'ok' : 'bad'); cheer(ok, credit);
    paintCard(S.cur); drawBottom();
    persist({ checked: F.arrayUnion(id), [`answers.${id}`]: S.answers[id] });
  }
  function toggleMark(i) {
    const id = order[i];
    if (S.marked.has(id)) { S.marked.delete(id); persist({ marked: F.arrayRemove(id) }); }
    else { S.marked.add(id); persist({ marked: F.arrayUnion(id) }); }
    paintCard(i);
  }
  async function restart() {
    if (!(await confirmBox('Làm lại từ đầu? Các câu đã chọn sẽ bị xóa.', 'Bắt đầu lại'))) return;
    S.answers = {}; S.marked.clear(); S.checked.clear(); S.cur = 0;
    persist({ answers: {}, marked: [], checked: [] }); drawAll();
  }

  // ---------- Nộp bài ----------
  async function doSubmit(auto) {
    if (submitting) return;
    submitting = true; clearInterval(timerT); clearInterval(hbT);
    const g = grade(qs, S.answers);
    const end = a.deadline ? Math.min(Date.now(), a.deadline) : Date.now();
    try {
      await F.updateDoc(ref, {
        status: 'submitted', submittedAt: end, durationSec: Math.max(0, Math.round((end - a.startedAt) / 1000)),
        correct: g.correct, wrong: g.wrong, partial: g.partial, blank: g.blank, total: g.total, score: g.score, wrongIds: g.wrongIds,
        answers: S.answers, marked: [...S.marked], lastSeen: Date.now(),
      });
    } catch (e) {
      submitting = false; lastFail = Date.now(); startTimers();
      return toast('Nộp bài chưa được (' + (e.message || 'lỗi mạng') + '). Hãy kiểm tra mạng và thử lại.', 'error', 6000);
    }
    store.del(lk);
    if (auto) toast('Hết giờ — bài đã được tự động nộp.', 'info', 5000);
    else if (g.score >= (a.passScore ?? 5)) beep('done');
    go('/result/' + a.id);
  }
  async function askSubmit() {
    const blank = order.map((id, i) => (isAns(id) ? -1 : i)).filter((i) => i >= 0);
    const marked = order.map((id, i) => (S.marked.has(id) ? i : -1)).filter((i) => i >= 0);
    const chips = (arr, c) => arr.map((i) => `<button class="chip-n ${c}" data-j="${i}">${i + 1}</button>`).join('');
    const v = await modal({
      title: practice ? 'Kết thúc bài luyện tập' : 'Nộp bài', okText: practice ? 'Kết thúc' : 'Nộp bài', cancelText: 'Làm tiếp',
      html: `<p>Bạn đã làm <b>${n - blank.length}/${n}</b> câu.</p>
        ${blank.length ? `<div class="sub-h">${ic('alert', 15)} Chưa làm (${blank.length}) — bấm số để quay lại</div><div class="chips">${chips(blank, '')}</div>` : `<div class="note ok">${ic('check', 16)}<span>Bạn đã trả lời tất cả các câu.</span></div>`}
        ${marked.length ? `<div class="sub-h">${ic('flag', 15)} Đã đánh dấu (${marked.length})</div><div class="chips">${chips(marked, 'flag')}</div>` : ''}`,
      onOpen: (box) => box.addEventListener('click', (e) => { const b = e.target.closest('[data-j]'); if (b) { box.close(null); goTo(+b.dataset.j); } }),
    });
    if (v) doSubmit(false);
  }

  // ---------- Đồng hồ + heartbeat ----------
  function tick() {
    const el = $('#tv'); if (!el) return;
    const now = Date.now();
    if (a.deadline) {
      const rem = Math.ceil((a.deadline - now) / 1000);
      el.textContent = fmtTime(rem);
      const t = $('#timer'); t.classList.toggle('warn', rem <= 300 && rem > 60); t.classList.toggle('danger', rem <= 60);
      if (rem <= 0 && now - lastFail > 5000) doSubmit(true);
    } else el.textContent = fmtTime((now - a.startedAt) / 1000);
  }
  function startTimers() {
    clearInterval(timerT); clearInterval(hbT);
    timerT = setInterval(tick, 1000); tick();
    hbT = setInterval(() => F.updateDoc(ref, { lastSeen: Date.now(), cur: S.cur }).catch(() => {}), 20000);
  }

  // ---------- Sự kiện ----------
  main.addEventListener('click', (e) => {
    const tb = e.target.closest('.tfb'); if (tb) return pickTf(+tb.dataset.i, tb.dataset.k, tb.dataset.tf);
    const o = e.target.closest('.opt[data-k]'); if (o) return pick(+o.dataset.i, o.dataset.k);
    const m = e.target.closest('[data-act=mark]'); if (m) toggleMark(+m.dataset.i);
  });
  $('#bottom').addEventListener('click', (e) => {
    if (e.target.closest('#qlist')) return openList();
    if (e.target.closest('#restart')) return restart();
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'prev') goTo(S.cur - 1);
    else if (act === 'next') goTo(S.cur + 1);
    else if (act === 'check') check();
    else if (act === 'finish') askSubmit();
  });
  main.addEventListener('input', (e) => { const t = e.target.closest('[data-txt]'); if (t) setText(+t.dataset.i, t.value); });
  root.querySelectorAll('[data-lay]').forEach((b) => b.addEventListener('click', () => setLayout(b.dataset.lay === 'scroll')));
  let ticking = false; // chế độ cả trang: kéo tới câu nào thì dải số câu sáng câu đó
  main.addEventListener('scroll', () => {
    if (!scroll || ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false; const top = main.getBoundingClientRect().top + 24; let idx = S.cur;
      const cards = main.querySelectorAll('.qcard');
      for (let i = 0; i < cards.length; i++) { if (cards[i].getBoundingClientRect().top <= top) idx = i; else break; }
      if (main.scrollTop + main.clientHeight >= main.scrollHeight - 4) idx = cards.length - 1; // kéo hết xuống cuối = câu cuối
      if (idx !== S.cur) S.cur = idx;
    });
  });
  $('#back').onclick = () => { toast('Bài làm đã được lưu, bạn có thể tiếp tục sau.', 'info'); go('/'); };
  const setZoom = (d) => { zi = Math.max(0, Math.min(ZOOMS.length - 1, zi + d)); store.set('quiz_zoom', zi); $('#exam').style.setProperty('--z', ZOOMS[zi]); $('#zout').disabled = zi === 0; $('#zin').disabled = zi === ZOOMS.length - 1; };
  $('#zout').onclick = () => setZoom(-1); $('#zin').onclick = () => setZoom(1); setZoom(0);
  $('#snd')?.addEventListener('click', (e) => { setSound(!isSoundOn()); e.currentTarget.innerHTML = ic(isSoundOn() ? 'volume' : 'mute', 18); if (isSoundOn()) beep('ok'); });
  const onKey = (e) => {
    const inTxt = e.target.matches?.('[data-txt]');
    if ((e.target.closest('input,textarea,select') && !(inTxt && e.key === 'Enter')) || document.querySelector('.overlay') || scroll) return;
    const id = order[S.cur];
    if (e.key === 'ArrowRight') goTo(S.cur + 1);
    else if (e.key === 'ArrowLeft') goTo(S.cur - 1);
    else if (e.key === 'Enter') {
      if (practice && !S.checked.has(id)) check();
      else if (S.cur === n - 1) { practice ? askSubmit() : openList(); } else goTo(S.cur + 1);
      if (inTxt) e.target.blur?.();
    } else if (/^[a-fA-F1-6]$/.test(e.key) && qtype(byId[id]) === 'mc') {
      const pos = isNaN(e.key) ? e.key.toUpperCase().charCodeAt(0) - 65 : +e.key - 1;
      const k = optKeys(id)[pos]; if (k) pick(S.cur, k);
    }
  };
  document.addEventListener('keydown', onKey);

  drawAll(); startTimers();
  return () => { clearInterval(timerT); clearInterval(hbT); clearTimeout(cheerT); document.removeEventListener('keydown', onKey); document.body.classList.remove('in-exam'); };
}

// ====================================================================
//                        MÀN HÌNH KẾT QUẢ
// ====================================================================
export async function renderResult(root, p) {
  root.innerHTML = loading();
  const snap = await F.getDoc(F.doc(db, 'attempts', p.id));
  if (!snap.exists()) { root.innerHTML = `<div class="card pad">${empty('alert', 'Không tìm thấy bài làm')}</div>`; return; }
  const a = { id: p.id, ...snap.data() };
  const own = a.uid === state.user.uid;
  if (!own && !isAdmin()) { root.innerHTML = `<div class="card pad">${empty('lock', 'Bạn không có quyền xem bài này')}</div>`; return; }
  if (a.status !== 'submitted') {
    if (own) return go('/exam/' + a.id);
    root.innerHTML = `<div class="card pad">${empty('clock', 'Học viên chưa nộp bài này')}<a class="btn" href="#/admin/user/${a.uid}">Quay lại</a></div>`; return;
  }
  const quiz = await getQuiz(a.quizId).catch(() => null);
  const folders = isAdmin() ? [] : await getFolders().catch(() => []);
  // học viên chỉ xem lại đề khi đề còn tồn tại, không bị khóa/ẩn và còn được giao cho mình
  const gone = !isAdmin() && (!quiz || !canSeeQuiz(quiz, folders, state.profile, state.user.uid));
  const locked = !isAdmin() && (gone || quiz.lockReview);
  const pass = (a.score || 0) >= (a.passScore ?? 5);
  const pct = Math.max(0, Math.min(1, (a.score || 0) / 10)), R = 52, C = 2 * Math.PI * R;
  const backHref = own ? '#/' : `#/admin/user/${a.uid}`;

  root.innerHTML = `
  <a class="back" href="${backHref}">${ic('left', 16)} ${own ? 'Về trang chủ' : 'Quay lại học viên'}</a>
  <section class="card pad result ${pass ? 'pass' : 'fail'}">
    <div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" class="rg-bg"/><circle cx="60" cy="60" r="${R}" class="rg-fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg>
      <div class="ring-t"><b>${fmtScore(a.score)}</b><span>/ 10</span></div></div>
    <div class="res-b"><div class="verdict ${pass ? 'good' : 'bad'}">${ic(pass ? 'trophy' : 'target', 16)} ${pass ? 'Đạt yêu cầu' : 'Chưa đạt'}</div>
      <h1>${esc(a.quizTitle)}</h1>
      ${own ? '' : `<p class="muted">Học viên: <b>${esc(a.userName)}</b> ${attemptClasses(a).length ? '· ' + esc(attemptClasses(a).join(', ')) : ''}</p>`}
      <p class="muted">Nộp lúc ${fmtDate(a.submittedAt)} · ${MODES[a.mode] || ''}</p>
      ${own && !locked && a.wrong > 0 ? `<button class="btn cta" id="retry">${ic('refresh', 16)} Ôn lại ${a.wrong} câu sai</button>` : ''}</div>
  </section>
  ${a.comment ? `<div class="cmt"><b>${ic('mail', 16)} Nhận xét của giáo viên</b><div class="pre">${esc(a.comment)}</div></div>` : ''}
  ${own ? '' : `<div class="card pad" style="margin-bottom:14px"><label class="field" style="margin:0"><span>Nhận xét gửi học viên</span><textarea class="input" id="cmtBox" rows="2" placeholder="Ví dụ: Em cần xem lại chương 2…">${esc(a.comment || '')}</textarea></label><button class="btn primary sm" id="cmtSave" style="margin-top:8px">${ic('save', 15)} Lưu nhận xét</button></div>`}
  <div class="kpis">
    <div class="kpi ok"><b>${a.correct}</b><span>Câu đúng</span></div>${a.partial ? `<div class="kpi part"><b>${a.partial}</b><span>Đúng một phần</span></div>` : ''}<div class="kpi no"><b>${a.wrong}</b><span>Câu sai</span></div>
    <div class="kpi"><b>${a.blank}</b><span>Chưa làm</span></div><div class="kpi"><b>${fmtTime(a.durationSec)}</b><span>Thời gian</span></div></div>
  <div id="review"></div>
  ${own ? '' : `<div class="row center" style="margin-top:18px"><button class="btn danger-o" id="delAtt">${ic('trash', 16)} Xóa bài này (cho thi lại)</button></div>`}
  <div class="row center" style="margin:18px 0 8px">${quiz && own && canSee(quiz, state.profile, state.user.uid) ? `<a class="btn primary" href="#/quiz/${quiz.id}">${ic('refresh', 16)} Làm lại đề này</a>` : ''}<a class="btn" href="${backHref}">${own ? 'Về trang chủ' : 'Quay lại'}</a></div>`;

  root.querySelector('#cmtSave')?.addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    try { await F.updateDoc(F.doc(db, 'attempts', a.id), { comment: root.querySelector('#cmtBox').value.trim() }); toast('Đã lưu nhận xét.', 'success'); }
    catch (err) { toast(err.message, 'error'); }
    ev.currentTarget.disabled = false;
  });
  root.querySelector('#delAtt')?.addEventListener('click', async () => {
    if (!(await confirmBox('Xóa bài làm này? Học viên sẽ được làm lại.', 'Xóa', true))) return;
    await F.deleteDoc(F.doc(db, 'attempts', a.id)); toast('Đã xóa bài làm.', 'success'); go('/admin/user/' + a.uid);
  });
  root.querySelector('#retry')?.addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    try {
      const wrongIds = a.wrongIds || [];
      const qsAll = await getContent(a.quizId);
      const base = qsAll.filter((q) => wrongIds.includes(q.id));
      if (!base.length) throw new Error('Không tìm thấy các câu sai (đề có thể đã bị sửa).');
      const now = Date.now();
      const ref = await F.addDoc(F.collection(db, 'attempts'), {
        uid: state.user.uid, userName: a.userName || state.profile.displayName || 'Học viên', className: a.className || '',
        quizId: a.quizId, quizTitle: (a.quizTitle || '') + ' (ôn câu sai)', mode: 'practice', status: 'in_progress', startedAt: now,
        minutes: 0, deadline: null, passScore: a.passScore ?? 5, plan: buildPlan(base, true, false), subset: true, retry: true,
        answers: {}, marked: [], log: [], cur: 0, total: base.length, lastSeen: now, shuffleQ: true, shuffleA: false,
      });
      go('/exam/' + ref.id);
    } catch (err) { toast(err.message, 'error'); ev.currentTarget.disabled = false; }
  });
  const rv = root.querySelector('#review');
  if (locked) { rv.innerHTML = `<div class="note warn" style="margin-top:14px">${ic('lock', 16)}<span>${!quiz ? 'Đề này đã bị xóa' : gone ? 'Đề này đã bị ẩn hoặc không còn được giao cho bạn' : 'Giáo viên đã khóa xem lại đề này'}, nên bạn chỉ xem được điểm. Không xem lại được câu hỏi và đáp án.</span></div>`; return; }
  const { questions: qs, imgs } = await getContentFull(a.quizId);
  const byId = Object.fromEntries(qs.map((q) => [q.id, q]));
  const order = (a.plan?.qOrder || qs.map((q) => q.id)).filter((id) => byId[id]);
  const answers = a.answers || {};
  const keysOf = (id) => { const b = (a.plan?.oOrder?.[id] || KEYS).filter((k) => String(byId[id][k] || '').trim()); KEYS.forEach((k) => { if (String(byId[id][k] || '').trim() && !b.includes(k)) b.push(k); }); return b; };
  const st = (id) => { const g = gradeQuestion(byId[id], answers[id]); return !g.answered ? 'blank' : g.credit >= 1 ? 'ok' : g.credit > 0 ? 'part' : 'no'; };
  let filter = 'all';
  const draw = () => {
    const isNo = (id) => st(id) === 'no' || st(id) === 'part';
    const cnt = { all: order.length, no: order.filter(isNo).length, blank: order.filter((id) => st(id) === 'blank').length };
    const list = order.map((id, i) => ({ id, i })).filter((x) => filter === 'all' || (filter === 'no' ? isNo(x.id) : st(x.id) === filter));
    rv.innerHTML = `<h3 class="sec">Xem lại bài làm</h3>
      <div class="seg">${[['all', 'Tất cả'], ['no', 'Câu sai'], ['blank', 'Chưa làm']].map(([k, t]) => `<button class="${filter === k ? 'on' : ''}" data-f="${k}">${t} <small>${cnt[k]}</small></button>`).join('')}</div>
      <div class="review-list">${list.length ? list.map((x) => reviewQuestionHtml(byId[x.id], x.i, keysOf(x.id), answers[x.id], imgs)).join('') : empty('check', 'Không có câu nào ở mục này')}</div>`;
    renderMath(rv);
  };
  rv.addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { filter = b.dataset.f; draw(); } });
  draw();
}
