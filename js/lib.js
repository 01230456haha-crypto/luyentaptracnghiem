// ============================================================
// lib.js — các hàm THUẦN (không đụng tới trình duyệt/Firebase), đã có test.
// ============================================================
export const KEYS = ['A', 'B', 'C', 'D', 'E', 'F']; // tối đa 6 đáp án; thường dùng A–D, E–F khi cần
export const MODES = { practice: 'Luyện tập', step: 'Thi từng câu', scroll: 'Thi trải dài' };
export const HEADERS = ['STT', 'Mã câu', 'Loại', 'Câu hỏi', 'A', 'B', 'C', 'D', 'E', 'F', 'Đáp án', 'Sai số', 'Giải thích'];
export const USERNAME_DOMAIN = 'quiz.local';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const byName = (a, b) => String(a.name || a.title || '').localeCompare(String(b.name || b.title || ''), 'vi', { numeric: true });

export function removeDiacritics(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}
/** Tên đăng nhập hoặc email → email dùng cho Firebase. Trả '' nếu không hợp lệ. */
export function toLoginEmail(input) {
  const s = String(input || '').trim().toLowerCase();
  if (!s) return '';
  if (s.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
  const u = removeDiacritics(s).replace(/\s+/g, '').replace(/[^a-z0-9._-]/g, '');
  return u ? `${u}@${USERNAME_DOMAIN}` : '';
}
export const isUsernameEmail = (e) => String(e || '').endsWith('@' + USERNAME_DOMAIN);
export const displayLogin = (u) => (isUsernameEmail(u.email) ? String(u.email).split('@')[0] : u.email || u.username || '');
export const sanitizeId = (s) => String(s ?? '').trim().replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40);

/** Màu (hue) ổn định theo tên lớp để mỗi lớp có một màu riêng. */
export function hueOf(name) {
  let h = 0;
  for (const c of String(name || '')) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export function shuffle(arr, rnd = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function normalizeAnswer(v) {
  const s = String(v ?? '').trim().toUpperCase();
  if (!s) return '';
  let m = s.match(/^[(\[]?([A-F])[)\].]?$/);
  if (m) return m[1];
  if (/^[1-6]$/.test(s)) return KEYS[+s - 1];
  m = s.match(/^(?:ĐÁP ÁN|DAP AN|ANSWER)\s*[:：]?\s*([A-F])\b/);
  return m ? m[1] : '';
}


// ---------- Chuẩn hóa văn bản dán từ Word / PDF ----------
/** Bỏ ký tự ẩn, đổi khoảng trắng lạ, chuẩn hóa dấu tiếng Việt (NFC), chữ nghiêng toán học 𝑥 → x. */
export function normalizeText(s) {
  let t = String(s ?? '');
  t = t.replace(/[\u200b\u200c\u200d\u2060\ufeff\u00ad]/g, '').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/\r/g, '');
  try { t = t.normalize('NFC'); } catch (e) { /* bỏ qua */ }
  return t.replace(/[\u{1D400}-\u{1D7FF}]/gu, (ch) => ch.normalize('NFKC'));
}

/** Dòng này trông giống mã nguồn (C++, Python…)? Dùng để tự đóng khung mã khi nhập từ Word/PDF. */
export function looksLikeCode(line) {
  const t = String(line || '').trim();
  if (!t) return false;
  if (/^[{}]\s*;?$/.test(t)) return true;
  if (/^#\s*(include|define|ifdef|ifndef|endif|pragma)\b/.test(t)) return true;
  if (/^using\s+namespace\b/.test(t)) return true;
  if (/^(int|long|float|double|char|bool|string|void|auto|const|unsigned|vector|struct|class|return|cout|cin|printf|scanf|for|while|if|else|do|switch|case|break|continue)\b/.test(t) && /[;{}()=<>:]/.test(t)) return true;
  if (/;\s*$/.test(t) && /[(){}\[\]=<>+\-*\/&|]/.test(t)) return true;
  return false;
}
/** Bọc các dòng mã liên tiếp (sau dòng đầu của đề) bằng ``` để hiển thị đúng thụt lề, không bị KaTeX/định dạng làm hỏng. */
/** Cắt bớt phần thụt lề chung của các dòng (giữ thụt lề tương đối giữa các dòng). */
export function dedent(text) {
  const ls = String(text).split('\n'), ind = Math.min(...ls.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  return ind > 0 && isFinite(ind) ? ls.map((l) => l.slice(Math.min(ind, l.match(/^ */)[0].length))).join('\n') : String(text);
}
export function autoFenceCode(text) {
  const t = String(text || '');
  if (t.includes('```')) return t;
  const lines = t.split('\n'); if (lines.length < 2) return t;
  const out = [lines[0]]; let run = [];
  const flush = () => { if (run.length) { out.push('```', ...dedent(run.join('\n')).split('\n'), '```'); run = []; } };
  for (const l of lines.slice(1)) { if (looksLikeCode(l)) run.push(l); else { flush(); out.push(l); } }
  flush();
  return out.join('\n');
}

/** Đáp án gồm nhiều dòng mã (vd các đoạn for/if) → đóng khung mã để hiện đẹp, giữ thụt lề. */
export function autoFenceBlock(text) {
  const t = String(text || '');
  if (t.includes('```') || !t.includes('\n')) return t;
  const ls = t.split('\n').filter((l) => l.trim());
  return ls.length >= 2 && ls.every(looksLikeCode) ? '```\n' + dedent(t.replace(/^\n+|\s+$/g, '')) + '\n```' : t;
}

// ---------- Hình ảnh trong câu hỏi: ![](img:ID); ảnh lưu riêng, hiển thị khi biết ảnh ----------
const IMG_RE = /!\[([^\]]*)\]\(img:([\w-]+)\)/g;
export const stripImages = (t) => String(t ?? '').replace(IMG_RE, '[hình]');
export const imageIds = (t) => [...String(t ?? '').matchAll(IMG_RE)].map((m) => m[2]);
const withImages = (html, imgs) => html.replace(IMG_RE, (m, alt, id) => (imgs && imgs[id] ? `<img class="qimg"${/^\d+$/.test(alt) ? ` style="width:${Math.min(Math.round(alt * 0.8), 460)}px"` : ''} alt="hình" loading="lazy" src="${imgs[id]}">` : '<span class="tag">[hình]</span>'));

/** Văn bản → HTML an toàn: khối mã ```...``` và `mã nội dòng`; còn lại giữ xuống dòng. */
export function richText(s, imgs) {
  const raw = String(s ?? '').replace(/\t/g, '    ');
  const inline = (x) => withImages(esc(x).replace(/`([^`\n]+)`/g, '<code>$1</code>'), imgs);
  const parts = raw.split('```');
  if (parts.length < 3) return inline(raw);
  let out = '';
  parts.forEach((part, i) => {
    const isCode = i % 2 === 1 && i < parts.length - 1;
    if (isCode) {
      let code = part.replace(/^[ \t]*\n/, '').replace(/\s+$/, '');
      const first = code.split('\n')[0];
      if (code.includes('\n') && /^[A-Za-z+#]{1,10}$/.test(first.trim())) code = code.slice(first.length + 1);
      out += `<pre class="code"><code>${esc(code)}</code></pre>`;
    } else {
      let t = part;
      if (i > 0) t = t.replace(/^\n/, '');
      if (i < parts.length - 1) t = t.replace(/\n$/, '');
      out += inline(t);
    }
  });
  return out;
}

// ---------- Lớp học (một học viên có thể thuộc nhiều lớp) ----------
export const userClasses = (u) => (u && Array.isArray(u.classes) && u.classes.length ? u.classes : u && u.className ? [u.className] : []);
export const attemptClasses = (a) => (a && Array.isArray(a.classes) && a.classes.length ? a.classes : a && a.className ? [a.className] : []);

// ---------- PDF: ghép các mảnh chữ thành dòng ----------
export function pdfItemsToLines(items) {
  const rows = [];
  for (const it of items || []) {
    if (!it || typeof it.str !== 'string' || !it.transform) continue;
    const x = it.transform[4], y = it.transform[5];
    let row = rows.find((r) => Math.abs(r.y - y) <= 2.5);
    if (!row) { row = { y, parts: [] }; rows.push(row); }
    row.parts.push({ x, str: it.str, w: it.width || 0 });
  }
  rows.sort((a, b) => b.y - a.y);
  rows.forEach((r) => r.parts.sort((a, b) => a.x - b.x));
  const live = rows.filter((r) => r.parts.some((p) => p.str.trim()));
  const base = Math.min(...live.map((r) => r.parts.find((p) => p.str.trim()).x));
  return live.map((r) => {
    const first = r.parts.find((p) => p.str.trim());
    const cw = first.w && first.str.length ? first.w / first.str.length : 5; // độ rộng 1 ký tự
    let s = ' '.repeat(Math.max(0, Math.round((first.x - base) / cw)) >= 2 ? Math.round((first.x - base) / cw) : 0), end = null; // thụt lề (mã nguồn)
    for (const p of r.parts) {
      if (end !== null && p.str) { const gap = p.x - end; if (gap > 24) s += '   '; else if (gap > 1.2 && !s.endsWith(' ') && !p.str.startsWith(' ')) s += ' '; }
      s += p.str; if (p.str) end = p.x + p.w;
    }
    return s.replace(/\s+$/, '');
  }).filter((l) => l.trim() !== '');
}

// ---------- Nhập câu hỏi ----------
const ALIAS = {
  id: ['mã câu', 'ma cau', 'mã', 'ma', 'id', 'code'],
  q: ['câu hỏi', 'cau hoi', 'question', 'q', 'nội dung', 'noi dung'],
  A: ['a'], B: ['b'], C: ['c'], D: ['d'], E: ['e'], F: ['f'],
  ans: ['đáp án', 'dap an', 'answer', 'ans', 'đ/a', 'đáp án đúng'],
  type: ['loại', 'loai', 'dạng', 'dang', 'loại câu', 'type'],
  tol: ['sai số', 'sai so', 'tolerance', 'tol'],
  exp: ['giải thích', 'giai thich', 'lời giải', 'loi giai', 'explanation', 'exp'],
};
function pick(row, names) {
  for (const k of Object.keys(row)) if (names.includes(String(k).trim().toLowerCase())) return row[k];
  return '';
}

/** Câu hỏi đã hoàn chỉnh (làm bài được): có nội dung, ít nhất 2 đáp án, và đáp án đúng trỏ vào một đáp án có chữ/ảnh. */
export function isValidQuestion(q) {
  return !!(q && String(q.q || '').trim() && !questionProblem(q));
}
/** Lý do câu hỏi chưa hoàn chỉnh (rỗng nếu đã đủ). */
export function questionProblem(q) {
  const t = qtype(q), filled = KEYS.filter((k) => String(q[k] || '').trim()), p = [];
  if (t === 'tf') {
    if (!filled.length) p.push('cần ít nhất 1 ý (a, b, c, d)');
    const miss = filled.filter((k) => !['T', 'F'].includes(String(q.ans || '')[KEYS.indexOf(k)]));
    if (filled.length && miss.length) p.push(`chưa chọn Đúng/Sai cho ý ${miss.map((k) => k.toLowerCase()).join(', ')}`);
    return p.join('; ');
  }
  if (t === 'fill') return acceptedAnswers(q).length ? '' : 'chưa có đáp án';
  if (t === 'num') { const v = acceptedAnswers(q); return v.length && v.every((x) => Number.isFinite(parseNum(x))) ? '' : v.length ? 'đáp án phải là số' : 'chưa có đáp án'; }
  if (filled.length < 2) p.push('cần ít nhất 2 đáp án');
  if (!q.ans) p.push('chưa có đáp án đúng');
  else if (!String(q[q.ans] || '').trim()) p.push(`đáp án ${q.ans} đang để trống`);
  return p.join('; ');
}

/** Kiểm tra + gán id duy nhất. Trả {questions, errors, warnings}.
 *  Mặc định NHẬP HẾT: câu thiếu đáp án đúng / thiếu đáp án vẫn được nhập (kèm cảnh báo) để giáo viên bổ sung sau.
 *  Chỉ bỏ câu không có nội dung. strict:true → câu chưa hoàn chỉnh bị loại (kiểu cũ). */
export function finalize(items, { strict = false } = {}) {
  const questions = [], errors = [], warnings = [], used = new Set();
  items.forEach((it, i) => {
    const label = it._row ? `Dòng ${it._row}` : `Câu ${it.num || i + 1}`;
    const q = autoFenceCode(normalizeText(it.q).trim());
    const o = {};
    KEYS.forEach((k) => (o[k] = autoFenceBlock(normalizeText(it[k]).replace(/^\n+/, '').replace(/\s+$/, ''))));
    const type = QTYPES[it.type] ? it.type : 'mc';
    if (type === 'fill' || type === 'num') KEYS.forEach((k) => (o[k] = '')); // điền từ/số không có phương án
    const filled = KEYS.filter((k) => o[k]);
    if (!q && !filled.length) return; // dòng trống
    if (!q) return errors.push(`${label}: thiếu nội dung câu hỏi`);
    const ans = type === 'mc' ? normalizeAnswer(it.ans) : type === 'tf' ? normalizeTf(it.rawAns ?? it.ans, o) : String(it.rawAns ?? it.ans ?? '').trim();
    const tol = type === 'num' ? Math.max(0, parseNum(it.tol) || 0) : 0;
    ['E', 'F'].forEach((k) => { if (!o[k]) delete o[k]; }); // đáp án E, F chỉ lưu khi có nội dung
    const prob = questionProblem({ q, ...o, type, ans, tol });
    const hint = type === 'mc' && !ans ? ' — trong Word hãy gạch chân chữ cái đáp án đúng, hoặc thêm dòng "Đáp án: A"' : '';
    if (prob && strict) return errors.push(`${label}: ${prob}${hint}`);
    if (prob) warnings.push(`${label} ("${stripImages(q).replace(/\s+/g, ' ').slice(0, 28)}"): ${prob}${hint}`);
    let id = sanitizeId(it.id) || 'q' + (questions.length + 1);
    const base = id; let n = 2;
    while (used.has(id)) id = `${base}_${n++}`;
    used.add(id);
    const sn = +it.num > 0 ? { srcNo: +it.num } : {}; // số câu ghi trong file gốc (vd 151) — để sắp xếp / đối chiếu
    questions.push({ id, q, ...o, ...(type !== 'mc' ? { type } : {}), ans, ...(tol ? { tol } : {}), exp: normalizeText(it.exp).trim(), ...sn });
  });
  return { questions, errors, warnings };
}

/** "Đúng/Sai", "điền số", "tf"… → mc | tf | fill | num (rỗng = trắc nghiệm). */
export function typeFromLabel(v) {
  const t = String(v ?? '').toLowerCase().trim(); if (!t) return 'mc';
  if (/đúng|dung|đ\/s|d\/s|^tf$|true/.test(t)) return 'tf';
  if (/số|so\b|^num/.test(t)) return 'num';
  if (/điền|dien|từ|tu\b|fill|ngắn|text/.test(t)) return 'fill';
  return 'mc';
}
export function rowsToQuestions(rows, opts) {
  return finalize(rows.map((r, i) => ({
    _row: i + 2,
    id: pick(r, ALIAS.id), q: pick(r, ALIAS.q),
    A: pick(r, ALIAS.A), B: pick(r, ALIAS.B), C: pick(r, ALIAS.C), D: pick(r, ALIAS.D), E: pick(r, ALIAS.E), F: pick(r, ALIAS.F),
    ans: pick(r, ALIAS.ans), exp: pick(r, ALIAS.exp), type: typeFromLabel(pick(r, ALIAS.type)), tol: pick(r, ALIAS.tol),
  })), opts);
}

/** Tách một dòng có nhiều đáp án ("A. xxx   B. yyy") thành từng đáp án. Dòng phải bắt đầu bằng nhãn A/B/C/D. */
function splitOptions(line) {
  const re = /(^|\s)(\*?)([A-Fa-f])[.)]\s*/g; const hits = []; let m;
  while ((m = re.exec(line))) hits.push({ start: m.index + m[1].length, end: re.lastIndex, key: m[3].toUpperCase(), star: m[2] === '*' });
  if (!hits.length || hits[0].start !== line.search(/\S/)) return null;
  const chain = [hits[0]]; // chỉ giữ chuỗi liên tiếp A, B, C, D, E, F
  for (const h of hits.slice(1)) if (h.key.charCodeAt(0) === chain[chain.length - 1].key.charCodeAt(0) + 1) chain.push(h);
  return chain.map((h, i) => ({ key: h.key, star: h.star, text: line.slice(h.end, i + 1 < chain.length ? chain[i + 1].start : line.length).trim() }));
}

/** HTML từ Word (mammoth) → văn bản. Chữ cái đáp án được GẠCH CHÂN sẽ thành đáp án đúng (*A.). */
export function htmlToQuestionText(html) {
  const dec = (t) => t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  let h = String(html || '').replace(/<u>([\s\S]*?)<\/u>/gi, (m, inner) => {
    const t = inner.replace(/<[^>]+>/g, '');
    return /^\s*[A-Fa-f]\s*[.)]/.test(t) ? '*' + t.replace(/^\s+/, '') : t;
  });
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ' };
  const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', o: 'ₒ', x: 'ₓ', i: 'ᵢ', j: 'ⱼ', n: 'ₙ' };
  const script = (map, mark) => (m, inner) => { const t = inner.replace(/<[^>]+>/g, ''); return [...t].every((c) => map[c]) && t ? [...t].map((c) => map[c]).join('') : (t.length > 1 ? `${mark}(${t})` : mark + t); };
  h = h.replace(/<sup>([\s\S]*?)<\/sup>/gi, script(SUP, '^')).replace(/<sub>([\s\S]*?)<\/sub>/gi, script(SUB, '_'));
  h = h.replace(/>\s*\n\s*</g, '><').replace(/\s*\n\s*/g, ' '); // xuống dòng trong mã HTML chỉ là khoảng trắng (khác với </p>, <br>)
  h = h.replace(/<\/(p|li|tr|h\d|div)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(td|th)>/gi, '\t').replace(/<[^>]+>/g, '');
  return dec(h);
}

/** Phân tích văn bản dán từ Word: "Câu 1: … / A. … / Đáp án: B / Giải thích: …". Giữ nguyên thụt lề của mã nguồn (C++…). */
export function parseQuestionText(text, opts) {
  const out = []; let cur = null, field = null, inFence = false, keyMode = false, finished = false; const keyPairs = [];
  const reQ = /^\s*(?:câu|cau|question)\s*(\d+)\s*[:.)\-]?\s*(.*)$/i;
  const reNum = /^\s*(\d+)\s*[.)]\s+(.*)$/;
  const reAns = /^\s*(?:đáp án|dap an|đ\/a|answer)(?:\s*đúng)?\s*[:：]?\s*(.*)$/i;
  const reExp = /^\s*(?:giải thích|giai thich|lời giải|loi giai|hướng dẫn giải|explanation)\s*[:：]?\s*(.*)$/i;
  const rePart = /^\s*PH[ẦA]N\s+[IVXLC\d]+\b/i;
  let lines = normalizeText(text).split('\n');
  { // bảng đáp án ở cuối tài liệu (mỗi dòng "151 C" hoặc "151\tC", có thể có dòng tiêu đề "Câu | Đáp án")
    const keyRe = /^\s*(?:câu\s*)?(\d{1,4})\s*[.\-:)\t ]+\s*([A-Fa-f])\s*$/i, hdrRe = /^\s*(?:(?:stt|số câu|câu)\s*[\t ]*)?(?:đáp án|dap an|answer)\s*$/i;
    let cut = lines.length, cnt = 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i].trim();
      if (!l) continue;
      if (keyRe.test(l)) { cnt++; cut = i; } else if (hdrRe.test(l) || /^\s*(?:stt|câu)\s*[\t ]+(?:đáp án|dap an)\s*$/i.test(l)) cut = i; else break;
    }
    if (cnt >= 3) { lines.slice(cut).forEach((l) => { const m = l.trim().match(keyRe); if (m) keyPairs.push([+m[1], m[2].toUpperCase()]); }); lines = lines.slice(0, cut); }
  }
  const hasPrefix = lines.some((l) => reQ.test(l));
  const reTag = /^\s*[\[(]\s*(đúng\s*\/?\s*sai|đ\s*\/\s*s|điền\s*từ|điền\s*số|trả\s*lời\s*ngắn)\s*[\])]\s*[:.\-]?\s*/i;
  const start = (t, num) => {
    let type = '';
    const tg = t.match(reTag); if (tg) { type = /đúng|đ\s*\/|sai/i.test(tg[1]) ? 'tf' : /số/i.test(tg[1]) ? 'num' : 'fill'; t = t.slice(tg[0].length); } // nhãn [Đúng/Sai] [Điền từ] [Điền số] ở đầu câu
    cur = { q: t, A: '', B: '', C: '', D: '', E: '', F: '', ans: '', exp: '', num: num ? +num : 0, type }; out.push(cur); field = 'q';
  };
  const add = (txt) => { cur[field] = (cur[field] ? cur[field] + '\n' : '') + txt; };
  for (const raw of lines) {
    const line = raw.trim();
    // khối mã ``` ... ```: giữ nguyên mọi dòng (kể cả dòng trống, thụt lề, "A." trong mã)
    if (cur && /^```/.test(line)) { inFence = !inFence; if (field === 'ans') field = 'exp'; add(line); continue; }
    if (cur && inFence) { add(raw.replace(/\t/g, '    ').replace(/\s+$/, '')); continue; }
    if (!line) continue;
    let m;
    // bảng đáp án cuối đề, mỗi đáp án một dòng: "ĐÁP ÁN" / "252. D" / "257. B" (số = số câu trong đề)
    if (keyMode && cur && !cur.ans && /^[A-Fa-f]$/.test(line)) { cur.ans = line.toUpperCase(); keyMode = false; continue; } // "Đáp án:" rồi đáp án ở dòng dưới
    if (finished || keyMode) {
      const ps = [...line.matchAll(/(?:câu\s*)?(\d{1,4})\s*[.\-:)]?\s*([A-Fa-f])(?![A-Za-z\u00C0-\u1EF9])/gi)];
      if (ps.length) { ps.forEach((p) => keyPairs.push([+p[1], p[2].toUpperCase()])); continue; }
      if (finished) continue; // sau "HẾT": bỏ qua mọi thứ khác
      keyMode = false;
    }
    if (/^\s*(?:hết|het|-{3,}|_{3,}|={3,})\s*$/i.test(line)) { finished = true; continue; }
    if (/^\s*(?:bảng\s+)?(?:đáp án|dap an)\s*[:：]?\s*$/i.test(line)) { keyMode = true; continue; }
    if (rePart.test(line)) { cur = null; field = null; continue; } // tiêu đề phần: bỏ qua
    if (/đáp án|dap an|answer/i.test(line)) { // bảng đáp án cuối đề: "Đáp án: 1.A 2.B 3.C ..."
      const ps = [...line.matchAll(/(\d{1,3})\s*[.\-:)]?\s*([A-Fa-f])(?![A-Za-z\u00C0-\u1EF9])/g)];
      if (ps.length >= 3) { ps.forEach((p) => keyPairs.push([+p[1], p[2].toUpperCase()])); continue; }
    }
    if (cur && (m = line.match(reExp))) { cur.exp = m[1]; field = 'exp'; continue; }
    if (cur && (m = line.match(/^\s*sai\s*số\s*[:：]\s*(.+)$/i))) { cur.tol = m[1].trim(); continue; }
    if (cur && (m = line.match(reAns))) { cur.ans = normalizeAnswer(m[1]); cur.rawAns = m[1].trim(); field = 'ans'; continue; }
    if (cur) {
      const opts = splitOptions(line);
      if (opts) { opts.forEach((o) => { cur[o.key] = o.text; if (o.star) cur.ans = o.key; }); field = opts[opts.length - 1].key; continue; }
    }
    if ((m = line.match(reQ))) { start(m[2], m[1]); continue; }
    if ((m = line.match(reNum)) && (!hasPrefix || (cur && cur.ans && field === 'ans'))) { start(m[2], m[1]); continue; }
    if (!cur) { if (!hasPrefix) start(line); continue; } // trước câu đầu tiên: bỏ qua lời dẫn nếu đề có "Câu N"
    if (field === 'ans') { if (!hasPrefix) start(line); continue; }
    add(looksLikeCode(line) ? raw.replace(/\t/g, '    ').replace(/\s+$/, '') : line); // dòng nối tiếp (mã nguồn giữ thụt lề)
  }
  out.forEach((x) => { if (!x.type && !KEYS.some((k) => x[k]) && x.rawAns) x.type = Number.isFinite(parseNum(x.rawAns)) ? 'num' : 'fill'; }); // không có phương án + có đáp án: điền số / điền từ
  keyPairs.forEach(([n, a]) => { const t = out.find((x) => x.num === n) || out[n - 1]; if (t && !t.ans) t.ans = a; }); // ưu tiên khớp số câu thật, không có thì theo thứ tự
  return finalize(out, opts);
}

export function sampleQuestions() {
  return [
    { id: 'q1', q: 'Thủ đô của Việt Nam là gì?', A: 'Hà Nội', B: 'Huế', C: 'Đà Nẵng', D: 'TP. Hồ Chí Minh', ans: 'A', exp: 'Hà Nội là thủ đô của Việt Nam.' },
    { id: 'q2', q: 'Giải phương trình $x^2 - 5x + 6 = 0$. Tổng hai nghiệm là:', A: '5', B: '6', C: '-5', D: '1', ans: 'A', exp: 'Theo Vi-ét: $x_1 + x_2 = 5$.' },
    { id: 'q3', q: 'Nước sôi ở bao nhiêu độ C (áp suất thường)?', A: '90', B: '100', C: '110', D: '', ans: 'B', exp: '' },
  ];
}
export function questionsToRows(qs) {
  return qs.map((q, i) => ({ 'STT': i + 1, 'Mã câu': q.id, 'Loại': QTYPES[qtype(q)], 'Câu hỏi': q.q, A: q.A, B: q.B, C: q.C, D: q.D, E: q.E || '', F: q.F || '', 'Đáp án': qtype(q) === 'tf' ? [...String(q.ans || '')].map((c) => (c === 'T' ? 'Đ' : c === 'F' ? 'S' : '')).join('') : q.ans, 'Sai số': q.tol || '', 'Giải thích': q.exp || '' }));
}
export function questionsToWordHtml(title, qs) {
  const p = (s) => esc(s).replace(/\n/g, '<br>');
  const body = qs.map((q, i) =>
    `<p><b>Câu ${i + 1}:</b> ${p(q.q)}</p>` +
    KEYS.filter((k) => q[k]).map((k) => `<p>${k}. ${p(q[k])}</p>`).join('') +
    `<p><b>Đáp án:</b> ${q.ans}</p>` + (q.exp ? `<p><b>Giải thích:</b> ${p(q.exp)}</p>` : '') + '<p>&nbsp;</p>').join('');
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(title)}</title></head><body style="font-family:Arial;font-size:12pt"><h2>${esc(title)}</h2>${body}</body></html>`;
}
/** Gộp câu mới vào danh sách cũ, tránh trùng id. */
export function mergeQuestions(base, incoming) {
  const used = new Set(base.map((q) => q.id));
  const add = incoming.map((q) => {
    let id = q.id; const b = id; let n = 2;
    while (used.has(id)) id = `${b}_${n++}`;
    used.add(id);
    return { ...q, id };
  });
  return [...base, ...add];
}
export function newQuestionId(qs) {
  const used = new Set(qs.map((q) => q.id)); let n = qs.length + 1;
  while (used.has('q' + n)) n++;
  return 'q' + n;
}

// ---------- Làm bài ----------
// ---------- Dạng câu hỏi: trắc nghiệm (mc), Đúng/Sai (tf), điền từ (fill), điền số (num) ----------
export const QTYPES = { mc: 'Trắc nghiệm', tf: 'Đúng/Sai', fill: 'Điền từ', num: 'Điền số' };
export const qtype = (q) => (q && QTYPES[q.type] ? q.type : 'mc');
/** Số thực từ chuỗi người dùng gõ (chấp nhận dấu phẩy thập phân, bỏ khoảng trắng). NaN nếu không phải số. */
export function parseNum(s) {
  const t = String(s ?? '').trim().replace(/\s+/g, '').replace(',', '.');
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? Number(t) : NaN;
}
const normFill = (s) => String(s ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
/** Các đáp án chấp nhận của câu điền từ/điền số (ngăn cách bằng | hoặc xuống dòng). */
export const acceptedAnswers = (q) => String(q.ans ?? '').split(/\||\n/).map((x) => x.trim()).filter(Boolean);
/** Đúng/Sai: đáp án dạng chuỗi ký tự theo vị trí a–f: T (đúng) / F (sai) / - (không có ý). Nhận "ĐSĐS", "DSDS", "TFTT", "a-Đ b-S c-Đ d-S"… */
export function normalizeTf(raw, o) {
  const has = (k) => String(o[k] || '').trim() !== '', r = String(raw ?? '').trim();
  if (new RegExp(`^[TF-]{${KEYS.length}}$`).test(r)) return KEYS.map((k, i) => (has(k) ? (r[i] === '-' ? '-' : r[i]) : '-')).join('');
  const val = (c) => ('ĐDTY1'.includes(c.toUpperCase()) ? 'T' : 'F');
  const lab = [...r.matchAll(/([A-Fa-f])\s*[-:=.)]\s*([ĐđSsDdTtFf01])/g)];
  if (lab.length >= 2) { const m = {}; lab.forEach((x) => (m[x[1].toUpperCase()] = val(x[2]))); return KEYS.map((k) => (has(k) ? m[k] || '-' : '-')).join(''); }
  const chars = [...r.toUpperCase().replace(/[^ĐSDTF01YN]/g, '')]; let i = 0;
  return KEYS.map((k) => (has(k) ? (i < chars.length ? val(chars[i++]) : '-') : '-')).join('');
}
/** Điểm một câu (0..1). Đúng/Sai: thang đề thi 1 ý = 0,1 · 2 ý = 0,25 · 3 ý = 0,5 · 4 ý = 1 (đề có số ý khác: theo tỉ lệ). */
export function gradeQuestion(q, a) {
  const t = qtype(q);
  if (t === 'tf') {
    let answered = false, right = 0, total = 0;
    KEYS.forEach((k, i) => { if (!String(q[k] || '').trim()) return; total++; const m = String(a || '')[i]; if (m === 'T' || m === 'F') { answered = true; if (m === String(q.ans || '')[i]) right++; } });
    return { answered, credit: !total ? 0 : total === 4 ? [0, 0.1, 0.25, 0.5, 1][right] : right / total };
  }
  if (a === undefined || a === null || String(a).trim() === '') return { answered: false, credit: 0 };
  if (t === 'fill') return { answered: true, credit: acceptedAnswers(q).map(normFill).includes(normFill(a)) ? 1 : 0 };
  if (t === 'num') {
    const x = parseNum(a), tol = Math.max(0, +q.tol || 0);
    return { answered: true, credit: Number.isFinite(x) && acceptedAnswers(q).map(parseNum).some((v) => Number.isFinite(v) && Math.abs(x - v) <= tol + 1e-9) ? 1 : 0 };
  }
  return { answered: true, credit: a === q.ans ? 1 : 0 };
}
/** Mô tả đáp án đúng dạng chữ (cho xuất file / xem lại). */
export function answerText(q) {
  const t = qtype(q);
  if (t === 'tf') return KEYS.filter((k) => String(q[k] || '').trim()).map((k) => `${k.toLowerCase()}) ${q.ans?.[KEYS.indexOf(k)] === 'T' ? 'Đúng' : q.ans?.[KEYS.indexOf(k)] === 'F' ? 'Sai' : '?'}`).join(' · ');
  if (t === 'fill') return acceptedAnswers(q).join('  |  ');
  if (t === 'num') return acceptedAnswers(q).join('  |  ') + (+q.tol ? ` (± ${q.tol})` : '');
  return q.ans || '';
}

export function buildPlan(questions, shuffleQ, shuffleA, rnd = Math.random) {
  const ids = questions.map((q) => q.id);
  const qOrder = shuffleQ ? shuffle(ids, rnd) : ids;
  const oOrder = {};
  for (const q of questions) {
    const ks = KEYS.filter((k) => String(q[k] || '').trim() !== '');
    oOrder[q.id] = shuffleA && qtype(q) === 'mc' ? shuffle(ks, rnd) : ks; // chỉ đảo đáp án của câu trắc nghiệm
  }
  return { qOrder, oOrder };
}
export function grade(questions, answers) {
  let correct = 0, wrong = 0, partial = 0, blank = 0, sum = 0; const wrongIds = [];
  for (const q of questions) {
    const { answered, credit } = gradeQuestion(q, (answers || {})[q.id]);
    if (!answered) blank++; else if (credit >= 1) correct++; else { if (credit > 0) partial++; else wrong++; wrongIds.push(q.id); }
    sum += credit;
  }
  const total = questions.length;
  return { correct, wrong, partial, blank, total, wrongIds, score: total ? Math.round((sum / total) * 1000) / 100 : 0 };
}

// ---------- Quyền & lịch ----------
const norm = (s) => String(s || '').trim().toLowerCase();
/** Đề đang giao cho ai: none (chưa giao) | all | classes | students. Đề cũ chưa có trường này: để trống = tất cả. */
export function audienceOf(q) {
  if (q.audience) return q.audience;
  if ((q.allowedClasses || []).length || (q.allowedUsers || []).length) return 'classes';
  return 'all';
}
/** Thư mục: mặc định chưa giao (không ảnh hưởng đề bên trong). */
export const folderAudience = (f) => f.audience || 'none';
export const AUDIENCE_LABEL = { none: 'Chưa giao', all: 'Tất cả mọi người', classes: 'Theo lớp', students: 'Theo học viên' };
export const isOn = (v) => v === true || v === 'always'; // bật đảo (tương thích đề cũ)
/** Việc giao (audience + lớp + học viên) có cho phép người này xem không? */
function specAllows(aud, spec, profile, uid) {
  if (aud === 'all') return true;
  if (aud === 'none') return false;
  const us = spec.allowedUsers || [];
  if (aud === 'students') return us.includes(uid);
  const mine = userClasses(profile).map((c) => String(c).trim().toLowerCase());
  const cs = (spec.allowedClasses || []).map((c) => String(c).trim().toLowerCase());
  return us.includes(uid) || cs.some((c) => mine.includes(c));
}
/** Các thư mục cha (từ gần đến xa) của một thư mục. */
export function folderChain(folders, fid) {
  const out = []; const seen = new Set(); let cur = (folders || []).find((f) => f.id === fid);
  while (cur && !seen.has(cur.id)) { out.push(cur); seen.add(cur.id); cur = (folders || []).find((f) => f.id === cur.parentId); }
  return out;
}
/** Thư mục (đã giao) mà đề này được thừa hưởng việc giao. */
export function inheritedFolder(q, folders) {
  return folderChain(folders, q.folderId).find((f) => folderAudience(f) !== 'none') || null;
}
/** Học viên này có thấy đề không? Đề thấy được nếu chính đề được giao HOẶC thư mục chứa nó được giao. */
export function canSeeQuiz(q, folders, profile, uid) {
  if (q.hidden) return false;
  if (profile?.role === 'admin') return true;
  if (profile?.role === 'guest') return q.guest === true;
  if (specAllows(audienceOf(q), q, profile, uid)) return true;
  return folderChain(folders, q.folderId).some((f) => specAllows(folderAudience(f), f, profile, uid));
}
/** Tương thích cũ (không xét thư mục). */
export const canSee = (q, profile, uid) => canSeeQuiz(q, [], profile, uid);
export function quizAccess(q, now, used) {
  if (q.openAt && now < q.openAt) return { ok: false, reason: 'Đề chưa mở — mở lúc ' + fmtDate(q.openAt) };
  if (q.closeAt && now > q.closeAt) return { ok: false, reason: 'Đề đã đóng lúc ' + fmtDate(q.closeAt) };
  if (q.maxAttempts > 0 && used >= q.maxAttempts) return { ok: false, reason: 'Bạn đã dùng hết số lần làm' };
  return { ok: true };
}

// ---------- Định dạng ----------
const p2 = (n) => String(n).padStart(2, '0');
export function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${p2(m)}:${p2(s)}` : `${p2(m)}:${p2(s)}`;
}
export function fmtDate(ms) {
  if (!ms) return '—';
  const d = new Date(ms);
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
export function fmtClock(ms) {
  if (!ms) return '—';
  const d = new Date(ms);
  return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}
export function toLocalInput(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
export const fromLocalInput = (s) => (s ? new Date(s).getTime() : null);
export const fmtScore = (n) => (Math.round((n || 0) * 100) / 100).toString();

// ---------- Thống kê ----------
export function quizStats(attempts, questions = []) {
  const subs = attempts.filter((a) => a.status === 'submitted' && !a.retry); // bài ôn câu sai không tính thống kê
  const n = subs.length, dist = Array(10).fill(0);
  let sum = 0, pass = 0;
  subs.forEach((a) => {
    const sc = a.score || 0; sum += sc;
    dist[Math.min(9, Math.floor(sc))]++;
    if (sc >= (a.passScore ?? 5)) pass++;
  });
  const best = new Map();
  subs.forEach((a) => {
    const b = best.get(a.uid);
    if (!b || a.score > b.score || (a.score === b.score && (a.durationSec || 0) < (b.durationSec || 0))) best.set(a.uid, a);
  });
  const ranking = [...best.values()].sort((x, y) => y.score - x.score || (x.durationSec || 0) - (y.durationSec || 0));
  const cnt = {};
  subs.forEach((a) => (a.wrongIds || []).forEach((id) => (cnt[id] = (cnt[id] || 0) + 1)));
  const byId = Object.fromEntries(questions.map((q) => [q.id, q]));
  const wrongTop = Object.entries(cnt)
    .map(([id, c]) => ({ id, count: c, q: byId[id]?.q || '(câu đã bị xóa)', rate: n ? c / n : 0 }))
    .sort((a, b) => b.count - a.count).slice(0, 10);
  return { n, avg: n ? sum / n : 0, passRate: n ? pass / n : 0, dist, ranking, wrongTop };
}
export function attemptsToRows(list) {
  return list.map((a) => ({
    'Học viên': a.userName || '', 'Lớp': a.className || '', 'Đề': a.quizTitle || '', 'Dạng': MODES[a.mode] || a.mode || '',
    'Bắt đầu': fmtDate(a.startedAt), 'Nộp lúc': fmtDate(a.submittedAt),
    'Thời gian': a.durationSec != null ? fmtTime(a.durationSec) : '',
    'Đúng': a.correct ?? '', 'Sai': a.wrong ?? '', 'Chưa làm': a.blank ?? '', 'Tổng câu': a.total ?? '',
    'Điểm (/10)': a.score ?? '', 'Trạng thái': a.status === 'submitted' ? 'Đã nộp' : 'Đang làm',
  }));
}

/** Số cột để xếp các đáp án của một câu trên giấy: 4 (đáp án rất ngắn) · 3 · 2 · 1 (đáp án dài, nhiều dòng, mã nguồn). */
export function optCols(q, availPx = 680) {
  const k = 680 / availPx; // cột hẹp hơn → ít đáp án mỗi hàng hơn
  const ks = KEYS.filter((k) => String(q[k] || '').trim());
  if (ks.length < 2 || ks.some((k) => /```|\n/.test(q[k]))) return 1;
  const nmax = ks.length > 4 ? 3 : 4;
  const imgs = ks.filter((k) => /\(img:/.test(q[k]));
  if (imgs.length === ks.length) { const w = Math.max(...ks.map((k) => +((String(q[k]).match(/!\[(\d*)\]/) || [])[1]) || 300)); const w2 = w * 0.85 * k; return Math.min(nmax, w2 <= 120 ? 4 : w2 <= 200 ? 3 : w2 <= 300 ? 2 : 1); }
  if (imgs.length) return 1;
  const max = Math.max(...ks.map((x) => plainText(q[x]).length)) * k;
  return Math.min(nmax, max <= 14 ? 4 : max <= 22 ? 3 : max <= 40 ? 2 : 1);
}
const tfLetters = (ans) => [...String(ans || '')].map((c) => (c === 'T' ? 'Đ' : c === 'F' ? 'S' : '')).join('');

/** Trang HTML để in/lưu PDF theo bố cục đề thi gọn (chữ 11,5pt, đáp án xếp 2–4 cột, tùy chọn 2 cột/trang).
 *  withAnswers=true: đáp án đúng đậm + gạch chân, có lời giải và BẢNG ĐÁP ÁN cuối bài. math: 'katex' | 'text'. cols: 1 | 2 (số cột trên trang). */
export function questionsToPrintHtml(title, qs, { withAnswers = true, imgs, math = 'text', cols = 1 } = {}) {
  const T = (x) => (math === 'text' ? mathToText(x) : x);
  const R = (x) => richText(T(x), imgs);
  const body = qs.map((q, i) => {
    const t = qtype(q), ks = KEYS.filter((k) => String(q[k] || '').trim());
    let inner;
    if (t === 'mc') inner = `<div class="opts c${optCols(q)}">${ks.map((k) => `<div class="o"><b${withAnswers && k === q.ans ? ' class="ok"' : ''}>${k}.</b> ${R(q[k])}</div>`).join('')}</div>`;
    else if (t === 'tf') inner = `<div class="opts c1">${ks.map((k) => `<div class="o"><b>${k.toLowerCase()})</b> ${R(q[k])}${withAnswers ? ` <span class="tfa">(${tfLetters(q.ans)[KEYS.indexOf(k)] === 'Đ' ? 'Đúng' : 'Sai'})</span>` : ''}</div>`).join('')}</div>`;
    else inner = withAnswers ? `<div class="o">Đáp án: <b class="ok">${esc(answerText(q))}</b></div>` : '<div class="o dots">Đáp án: …………………………………</div>';
    return `<div class="q"><div class="qt"><b>Câu ${i + 1}.</b>${t !== 'mc' ? ` <em>[${QTYPES[t]}]</em>` : ''} ${R(q.q)}</div>${inner}${withAnswers && q.exp ? `<div class="e"><i>Lời giải:</i> ${R(q.exp)}</div>` : ''}</div>`;
  }).join('');
  const key = withAnswers ? `<div class="key"><b>BẢNG ĐÁP ÁN</b><div class="keys">${qs.map((q, i) => `<span><b>${i + 1}</b> ${qtype(q) === 'mc' ? esc(q.ans || '?') : qtype(q) === 'tf' ? tfLetters(q.ans) : esc(answerText(q))}</span>`).join('')}</div></div>` : '';
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page{size:A4;margin:12mm 13mm}*{box-sizing:border-box}body{font:11.5pt/1.32 "Times New Roman",Times,serif;color:#000;margin:0}
h1{text-align:center;font-size:14pt;margin:0 0 5pt;text-transform:uppercase}
.qs{column-count:${cols === 2 ? 2 : 1};column-gap:9mm}
.q{break-inside:avoid;margin:0 0 5pt}.qt{margin:0 0 1.5pt;white-space:pre-wrap;word-break:break-word}.qt em{font-style:normal;font-size:9.5pt;color:#555}
.opts{display:grid;column-gap:10pt;row-gap:0;padding-left:11pt}.opts.c1{grid-template-columns:1fr}.opts.c2{grid-template-columns:repeat(2,minmax(0,1fr))}.opts.c3{grid-template-columns:repeat(3,minmax(0,1fr))}.opts.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
.o{white-space:pre-wrap;word-break:break-word}.o b.ok{text-decoration:underline;font-weight:700}.tfa{font-size:10pt;color:#075;font-weight:700}.dots{padding-left:11pt;color:#444}
.e{font-size:10pt;padding-left:11pt;margin-top:1.5pt;color:#333}
.key{break-inside:avoid;margin-top:8pt;border-top:1px solid #000;padding-top:4pt;column-span:all}.keys{display:flex;flex-wrap:wrap;gap:2pt 12pt;font-size:10.5pt}.keys span b{margin-right:2pt}
pre.code{font:9.5pt/1.3 Consolas,"DejaVu Sans Mono",monospace;background:#f5f5f5;border:1px solid #ccc;padding:3pt 5pt;margin:2pt 0;white-space:pre;break-inside:avoid;overflow:hidden}code{font-family:Consolas,"DejaVu Sans Mono",monospace}
.qimg{max-width:100%;max-height:34mm;vertical-align:middle;border:0;padding:0;border-radius:0}
</style>${math === 'katex' ? '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css"><script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js"></script><script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/contrib/auto-render.min.js"></script>' : ''}</head><body><h1>${esc(title)}</h1><div class="qs">${body}${key}</div></body></html>`;
}

/** Khóa để phát hiện câu trùng: nội dung đề + các đáp án (bỏ khác biệt hoa/thường, khoảng trắng). */
export const dupKey = (q) => [q.q, ...KEYS.map((k) => q[k])].map((x) => String(x || '').toLowerCase().replace(/!\[[^\]]*\]/g, '![]').replace(/\s+/g, ' ').trim()).join('|'); // ảnh so theo mã nội dung (không theo cỡ hiển thị)
/** Bỏ dấu tiếng Việt + chữ thường, để tìm kiếm không cần gõ đúng dấu. */
export const foldText = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// ---------- Công thức → chữ dễ đọc (dùng khi xuất Excel hoặc khi không có KaTeX) ----------
const SUPM = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ' };
const SUBM = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', o: 'ₒ', x: 'ₓ', i: 'ᵢ', j: 'ⱼ', n: 'ₙ' };
const scr = (map, mark) => (x) => { x = String(x).trim(); return x && [...x].every((c) => map[c]) ? [...x].map((c) => map[c]).join('') : x.length > 1 ? `${mark}(${x})` : mark + x; };
const paren = (x) => (/^[\w.]+$/.test(String(x).trim()) ? String(x).trim() : `(${String(x).trim()})`);
export const TEXSYM = { le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', times: '×', div: '÷', cdot: '·', pm: '±', mp: '∓', approx: '≈', infty: '∞', ldots: '…', cdots: '⋯', to: '→', leftarrow: '←', Rightarrow: '⇒', Leftrightarrow: '⇔', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃', surd: '√', sum: '∑', prod: '∏', int: '∫', pi: 'π', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', theta: 'θ', lambda: 'λ', mu: 'μ', sigma: 'σ', varphi: 'φ', omega: 'ω', Omega: 'Ω', circ: '°' };
export function latexToText(src) {
  let t = String(src ?? '');
  for (let k = 0; k < 14; k++) {
    const before = t;
    t = t.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (m, a, b) => `${paren(a)}/${paren(b)}`)
      .replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, (m, n, x) => `${scr(SUPM, '^')(n)}√${paren(x)}`)
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, (m, x) => `√${paren(x)}`)
      .replace(/\\(?:mathrm|text|mathbf|operatorname)\s*\{([^{}]*)\}/g, '$1')
      .replace(/\\left\s*\\?([(\[{|.])/g, (m, c) => (c === '.' ? '' : c)).replace(/\\right\s*\\?([)\]}|.])/g, (m, c) => (c === '.' ? '' : c))
      .replace(/\{([^{}]*)\}\s*\^\s*\{([^{}]*)\}/g, (m, a, b) => a + scr(SUPM, '^')(b)).replace(/\{([^{}]*)\}\s*_\s*\{([^{}]*)\}/g, (m, a, b) => a + scr(SUBM, '_')(b))
      .replace(/\^\s*\{([^{}]*)\}/g, (m, b) => scr(SUPM, '^')(b)).replace(/_\s*\{([^{}]*)\}/g, (m, b) => scr(SUBM, '_')(b))
      .replace(/\^\s*([A-Za-z0-9])/g, (m, b) => scr(SUPM, '^')(b)).replace(/_\s*([A-Za-z0-9])/g, (m, b) => scr(SUBM, '_')(b));
    if (t === before) break;
  }
  return t.replace(/\\([A-Za-z]+)\s*/g, (m, n) => (TEXSYM[n] !== undefined ? TEXSYM[n] : n)).replace(/\\\\/g, ' ').replace(/\\([{}%&#$_])/g, '$1').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
}
/** Thay mọi công thức $...$ bằng chữ dễ đọc. */
export const mathToText = (t) => String(t ?? '').replace(/\$\$([^$]+)\$\$|\$([^$\n]+)\$/g, (m, a, b) => latexToText(a ?? b));
/** Chữ thuần để đưa vào Excel/Word đơn giản: công thức → chữ, hình → [hình]. */
export const plainText = (t) => stripImages(mathToText(t));

/** Nhập đáp án nhanh. Hiểu: "CDBAAB…" (theo thứ tự câu), "C D B A", "1.A 2.B 3.C" / "151: C" (theo số câu), mỗi dòng một đáp án.
 *  Trả { map: {chỉ số câu → chữ cái}, mode: 'num'|'seq', total } — chưa kiểm tra đáp án có tồn tại hay không. */
export function parseAnswerString(text, qs) {
  const t = String(text ?? '').replace(/đáp án|dap an|answer/gi, ' ');
  const pairs = [...t.matchAll(/(?:câu\s*)?(\d{1,4})\s*[.\-:)=\t ]+\s*([A-Fa-f])(?![A-Za-z\u00C0-\u1EF9])/gi)];
  const map = {};
  if (pairs.length >= 2 || (pairs.length === 1 && /\d/.test(t))) {
    pairs.forEach((m) => { const n = +m[1]; let i = qs.findIndex((q) => q.srcNo === n); if (i < 0) i = n - 1; if (i >= 0 && i < qs.length) map[i] = m[2].toUpperCase(); });
    return { map, mode: 'num', total: pairs.length };
  }
  const letters = [...t.matchAll(/[A-Fa-f]/g)].map((m) => m[0].toUpperCase());
  letters.forEach((c, i) => { if (i < qs.length) map[i] = c; });
  return { map, mode: 'seq', total: letters.length };
}
