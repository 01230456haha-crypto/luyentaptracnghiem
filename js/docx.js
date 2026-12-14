// Tạo file Word (.docx) thật ngay trong trình duyệt, không cần thư viện ngoài: gói ZIP (không nén) + XML.
// Đáp án đúng được GẠCH CHÂN chữ cái (A./B./…) → nhập lại vào hệ thống đọc được đúng như đề giáo viên soạn.
import { KEYS, TEXSYM, latexToText, optCols, qtype, QTYPES, answerText } from './lib.js';

const enc = new TextEncoder();
const xesc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let crcTable;
function crc32(buf) {
  if (!crcTable) { crcTable = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** files: [{name, data: Uint8Array}] → Uint8Array (ZIP, method "store"). */
export function makeZip(files) {
  const chunks = [], central = []; let offset = 0;
  const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  const time = 0, date = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
    const local = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(time), ...u16(date), ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), ...u16(0)]);
    chunks.push(local, name, f.data);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(time), ...u16(date), ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), name);
    offset += local.length + name.length + size;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(offset), ...u16(0)]);
  const all = [...chunks, ...central, end], out = new Uint8Array(all.reduce((s, c) => s + c.length, 0));
  let p = 0; for (const c of all) { out.set(c, p); p += c.length; }
  return out;
}

// ---------- Công thức LaTeX → công thức Word (OMML) ----------
const xe = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FUNCS = ['sin', 'cos', 'tan', 'cot', 'log', 'ln', 'lim', 'max', 'min', 'exp', 'arcsin', 'arccos', 'arctan'];
const NARY = { sum: '∑', prod: '∏', int: '∫', oint: '∮' };
export function latexToOmml(src) {
  const S = String(src ?? ''); let i = 0;
  const run = (t, plain) => `<m:r>${plain ? '<m:rPr><m:sty m:val="p"/></m:rPr>' : ''}<m:t xml:space="preserve">${xe(t)}</m:t></m:r>`;
  const ws = () => { while (i < S.length && /\s/.test(S[i])) i++; };
  const xmlOf = (a) => (a ? (a.x ?? run(a.ch)) : '');
  function raw() { ws(); if (S[i] === '{') { let d = 1, j = i + 1; while (j < S.length && d) { if (S[j] === '{') d++; else if (S[j] === '}') d--; j++; } const t = S.slice(i + 1, j - 1); i = j; return t; } return S[i++] || ''; }
  function group() { ws(); if (S[i] === '{') { i++; const x = seq('}'); i++; return x; } return xmlOf(atom()); }
  function atom() {
    ws(); const c = S[i]; if (c === undefined) return null;
    if (c === '{') { i++; const x = seq('}'); i++; return { x: x || run('') }; }
    if (c !== '\\') { i++; return { ch: c }; }
    i++; let n = '';
    if (/[A-Za-z]/.test(S[i] || '')) { while (/[A-Za-z]/.test(S[i] || '')) n += S[i++]; } else n = S[i++] || '';
    if (n === 'frac') { const a = group(), b = group(); return { x: `<m:f><m:num>${a}</m:num><m:den>${b}</m:den></m:f>` }; }
    if (n === 'sqrt') {
      ws(); let deg = '';
      if (S[i] === '[') { const j = S.indexOf(']', i); deg = latexToOmml(S.slice(i + 1, j)); i = j + 1; }
      const e = group();
      return { x: deg ? `<m:rad><m:deg>${deg}</m:deg><m:e>${e}</m:e></m:rad>` : `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${e}</m:e></m:rad>` };
    }
    if (n === 'left') { const d = S[i++] || '('; const inner = seq(null, true); let e = ')'; if (S.startsWith('\\right', i)) { i += 6; e = S[i++] || ')'; } return { x: `<m:d><m:dPr><m:begChr m:val="${xe(d === '.' ? '' : d)}"/><m:endChr m:val="${xe(e === '.' ? '' : e)}"/></m:dPr><m:e>${inner}</m:e></m:d>` }; }
    if (['mathrm', 'text', 'mathbf', 'operatorname', 'mathit'].includes(n)) return { x: run(raw(), true) };
    if (NARY[n]) {
      let sub = '', sup = '';
      for (let k = 0; k < 2; k++) { ws(); if (S[i] === '_') { i++; sub = group(); } else if (S[i] === '^') { i++; sup = group(); } }
      const e = xmlOf(atom());
      return { x: `<m:nary><m:naryPr><m:chr m:val="${NARY[n]}"/>${sub ? '' : '<m:subHide m:val="1"/>'}${sup ? '' : '<m:supHide m:val="1"/>'}</m:naryPr><m:sub>${sub}</m:sub><m:sup>${sup}</m:sup><m:e>${e}</m:e></m:nary>` };
    }
    if (FUNCS.includes(n)) return { x: run(n, true) };
    if (TEXSYM[n] !== undefined) return { x: run(TEXSYM[n]) };
    if ([',', ';', ' ', '\\', ':', '!'].includes(n)) return { x: run(' ') };
    if (['{', '}', '%', '&', '#', '$', '_'].includes(n)) return { ch: n };
    return { x: run(n) };
  }
  function scripts(a) {
    let sub = null, sup = null;
    for (;;) { ws(); if (S[i] === '^' && sup === null) { i++; sup = group(); } else if (S[i] === '_' && sub === null) { i++; sub = group(); } else break; }
    if (sub === null && sup === null) return a;
    const b = xmlOf(a);
    const x = sub !== null && sup !== null ? `<m:sSubSup><m:e>${b}</m:e><m:sub>${sub}</m:sub><m:sup>${sup}</m:sup></m:sSubSup>` : sup !== null ? `<m:sSup><m:e>${b}</m:e><m:sup>${sup}</m:sup></m:sSup>` : `<m:sSub><m:e>${b}</m:e><m:sub>${sub}</m:sub></m:sSub>`;
    return { x, scripted: true };
  }
  function seq(stop, stopRight) {
    const parts = [];
    for (;;) {
      ws(); if (i >= S.length || (stop && S[i] === stop) || (stopRight && S.startsWith('\\right', i))) break;
      const a = atom(); if (!a) break; parts.push(scripts(a));
    }
    let out = '', buf = '';
    for (const p of parts) { if (p.ch !== undefined && !p.scripted) buf += p.ch; else { if (buf) { out += run(buf); buf = ''; } out += xmlOf(p); } }
    return buf ? out + run(buf) : out;
  }
  return seq(null);
}

// ---------- Đoạn văn ----------
function run(t, o = {}) {
  const rpr = `${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}${o.u ? '<w:u w:val="single"/>' : ''}${o.mono ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>' : ''}<w:sz w:val="${o.sz || 22}"/>`;
  const parts = String(t).split('\t').map((seg) => `<w:t xml:space="preserve">${xesc(seg)}</w:t>`).join('<w:tab/>');
  return `<w:r><w:rPr>${rpr}</w:rPr>${parts}</w:r>`;
}
function para(inner, { center = false, keep = false, tabs = null, ind = 0, after = 30 } = {}) {
  return `<w:p><w:pPr>${keep ? '<w:keepNext/>' : ''}${tabs ? `<w:tabs>${tabs.map((p) => `<w:tab w:val="left" w:pos="${p}"/>`).join('')}</w:tabs>` : ''}<w:spacing w:after="${after}" w:line="247" w:lineRule="auto"/>${ind ? `<w:ind w:left="${ind}"/>` : ''}${center ? '<w:jc w:val="center"/>' : ''}</w:pPr>${inner}</w:p>`;
}
/** Hình (inline). Kích thước: theo gợi ý trong token (px) hoặc cỡ gốc, tối đa 480px, giữ tỉ lệ. */
function imgRun(id, hint, ctx) {
  const im = ctx.images[id]; if (!im) return run('[hình]');
  let ref = ctx.used.get(id); if (!ref) { ref = { rid: 'rIdImg' + (ctx.used.size + 1), file: `image${ctx.used.size + 1}.${im.ext}`, ext: im.ext }; ctx.used.set(id, ref); ctx.media.push({ ref, data: im.data }); }
  const nat = im.w || 300, natH = im.h || 100;
  const wpx = Math.max(16, Math.min(+hint > 0 ? +hint * 0.85 : nat * 0.6, ctx.cap || 480)), hpx = Math.max(8, Math.round(natH * (wpx / nat)));
  const cx = wpx * 9525, cy = hpx * 9525, n = ctx.nextId++;
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Picture ${n}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="${ref.file}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${ref.rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}
/** Chữ + công thức $…$ (→ Equation của Word) + hình ![w](img:ID). */
function segs(text, ctx, o = {}) {
  let out = '', last = 0, m; const re = /\$\$([^$]+)\$\$|\$([^$\n]+)\$|!\[([^\]]*)\]\(img:([\w-]+)\)/g;
  while ((m = re.exec(text))) {
    if (m.index > last) out += run(text.slice(last, m.index), o);
    out += m[4] ? imgRun(m[4], m[3], ctx) : ctx.mathText ? run(latexToText(m[1] ?? m[2]), o) : `<m:oMath>${latexToOmml(m[1] ?? m[2])}</m:oMath>`; // mathText: công thức viết bằng chữ thường
    last = re.lastIndex;
  }
  return last < text.length ? out + run(text.slice(last), o) : out || run('', o);
}
/** Văn bản (có khối mã ```…```) → các đoạn. firstXml: phần mở đầu trên dòng chữ đầu tiên (vd "Câu 1."). */
function textParas(text, ctx, firstXml = '', o = {}) {
  const out = []; let inCode = false, first = true;
  for (const line of String(text ?? '').split('\n')) {
    if (/^\s*```/.test(line)) { inCode = !inCode; continue; }
    if (inCode) { out.push(para(run(line.replace(/^ +/, (m) => '\u00a0'.repeat(m.length)), { mono: true, sz: 22 }))); continue; }
    out.push(para((first ? firstXml : '') + segs(line, ctx, o))); first = false;
  }
  if (first) out.push(para(firstXml));
  return out;
}
function optionParas(k, text, isAns, ctx) {
  const label = run(`${k}.`, { b: true, u: isAns }) + run('\t');
  if (/```/.test(text)) return [para(label), ...textParas(text, ctx)];
  const ls = String(text).split('\n');
  return [para(label + segs(ls[0], ctx)), ...ls.slice(1).map((l) => para(run('\t') + segs(l, ctx)))];
}
/** Các đáp án trắc nghiệm của một câu: xếp 1–4 đáp án trên một dòng bằng tab (đề thi gọn). */
function mcOptionParas(q, ctx, colW) {
  const ks = KEYS.filter((k) => String(q[k] || '').trim()), n = optCols(q, colW / 15);
  if (n === 1) return ks.flatMap((k) => optionParas(k, q[k], k === q.ans, ctx));
  const cw = Math.floor(colW / n), tabs = Array.from({ length: n - 1 }, (_, i) => 360 + (i + 1) * cw), out = [];
  const saveCap = ctx.cap; ctx.cap = Math.max(40, Math.floor(cw / 15) - 26);
  for (let r = 0; r < ks.length; r += n) {
    const row = ks.slice(r, r + n);
    out.push(para(row.map((k, i) => (i ? run('\t') : '') + run(`${k}.`, { b: true, u: k === q.ans }) + run(' ') + segs(q[k], ctx)).join(''), { tabs, ind: 360 }));
  }
  ctx.cap = saveCap; return out;
}

export function buildQuestionsDocx(title, qs, { intro = [], images = {}, mathText = false, cols = 1 } = {}) {
  const ctx = { images, used: new Map(), media: [], nextId: 1, mathText, cap: 480 };
  const PAGE_W = 11906 - 2 * 850, GAP = 454, colW = cols === 2 ? Math.floor((PAGE_W - GAP) / 2) : PAGE_W;
  ctx.cap = Math.min(480, Math.floor(colW / 15) - 40);
  const sect = (n, last) => `<w:sectPr>${last && cols === 2 ? '<w:type w:val="continuous"/>' : ''}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="500" w:footer="500" w:gutter="0"/><w:cols ${n === 2 ? `w:num="2" w:space="${GAP}"` : 'w:num="1"'}/></w:sectPr>`;
  const body = [para(run(title, { b: true, sz: 28 }), { center: true, after: 60 })];
  intro.forEach((l) => body.push(para(run(l, { i: true, sz: 20 }))));
  if (cols === 2) body.push(`<w:p><w:pPr>${sect(1, false)}</w:pPr></w:p>`); // tiêu đề 1 cột, nội dung 2 cột
  qs.forEach((q, i) => {
    const t = qtype(q), tag = t === 'mc' ? '' : run(`[${QTYPES[t]}] `, { b: true });
    const qp = textParas(q.q, ctx, run(`Câu ${i + 1}. `, { b: true }) + tag);
    qp[0] = qp[0].replace('<w:pPr>', '<w:pPr><w:keepNext/>'); body.push(...qp);
    if (t === 'mc') body.push(...mcOptionParas(q, ctx, colW));
    else if (t === 'tf') {
      KEYS.filter((k) => String(q[k] || '').trim()).forEach((k) => body.push(para(run(`${k.toLowerCase()}) `, { b: true }) + segs(q[k], ctx), { ind: 360 })));
      body.push(para(run('Đáp án: ', { i: true }) + run([...String(q.ans || '')].map((c) => (c === 'T' ? 'Đ' : c === 'F' ? 'S' : '')).join(''), { b: true }), { ind: 360 }));
    } else {
      body.push(para(run('Đáp án: ', { i: true }) + run(answerText(q).replace(/\s*\(± .*\)$/, '').replace(/\s+\|\s+/g, '|'), { b: true }), { ind: 360 }));
      if (t === 'num' && +q.tol) body.push(para(run(`Sai số: ${q.tol}`, { i: true }), { ind: 360 }));
    }
    if (q.exp) body.push(...textParas(q.exp, ctx, run('Lời giải: ', { i: true })));
    body.push(para(run('', { sz: 8 }), { after: 20 }));
  });
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body.join('')}${sect(cols, true)}</w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`;
  const exts = [...new Set(ctx.media.map((m) => m.ref.ext))];
  const MT = { png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg', gif: 'image/gif' };
  const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${exts.map((e) => `<Default Extension="${e}" ContentType="${MT[e] || 'image/png'}"/>`).join('')}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`;
  const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${ctx.media.map((m) => `<Relationship Id="${m.ref.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.ref.file}"/>`).join('')}</Relationships>`;
  const f = (name, x) => ({ name, data: enc.encode(x) });
  return makeZip([f('[Content_Types].xml', types), f('_rels/.rels', rels), f('word/document.xml', doc), f('word/styles.xml', styles), f('word/_rels/document.xml.rels', docRels), ...ctx.media.map((m) => ({ name: 'word/media/' + m.ref.file, data: m.data }))]);
}
export const WORD_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** File Word mẫu: hướng dẫn cách soạn + 3 câu ví dụ (có cả câu có mã C++). */
export function buildTemplateDocx() {
  const qs = [
    { q: 'Thủ đô của Việt Nam là gì?', A: 'Hà Nội', B: 'Huế', C: 'Đà Nẵng', D: 'TP. Hồ Chí Minh', ans: 'A', exp: 'Hà Nội là thủ đô của Việt Nam.' },
    { q: 'Đoạn chương trình sau in ra giá trị nào?\n```\n#include <iostream>\nusing namespace std;\nint main() {\n    int a = 5, b = 3;\n    cout << a - b;\n    return 0;\n}\n```', A: '2', B: '8', C: '15', D: 'Lỗi biên dịch', ans: 'A', exp: 'a - b = 5 - 3 = 2.' },
    { q: 'Câu chỉ có hai đáp án (Đúng/Sai): Trái Đất quay quanh Mặt Trời.', A: 'Đúng', B: 'Sai', C: '', D: '', ans: 'A', exp: '' },
  ];
  return buildQuestionsDocx('MẪU ĐỀ THI', qs, { intro: ['Cách soạn: mỗi câu bắt đầu bằng "Câu 1.", "Câu 2."… Đáp án A, B, C, D mỗi đáp án một dòng.', 'Báo đáp án đúng bằng cách GẠCH CHÂN chữ cái đáp án đúng (A., B., C. hoặc D.), hoặc thêm dòng "Đáp án: A".', 'Lời giải ghi sau chữ "Lời giải:" (không bắt buộc). Đoạn mã C++ nên đặt trong khung mã hoặc để nguyên thụt lề.'] });
}
