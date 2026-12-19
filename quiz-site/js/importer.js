// Đọc file câu hỏi: Excel / CSV / JSON / Word (.docx) / văn bản.
import { rowsToQuestions, parseQuestionText, htmlToQuestionText, pdfItemsToLines, questionsToRows, questionsToPrintHtml, sampleQuestions, imageIds, plainText, KEYS, HEADERS } from './lib.js';
import { readFile, downloadBlob, exportXlsx, safeName, toast } from './ui.js';
import { buildQuestionsDocx, buildTemplateDocx, WORD_MIME } from './docx.js';
import { docxToDoc } from './docxread.js';

const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
/** Ảnh → data URI gọn (ảnh lớn được thu nhỏ/nén WebP để nhẹ). */
async function toDataUri(mime, data) {
  if (data.length > 40000 && window.createImageBitmap && !/svg|gif/.test(mime)) {
    try {
      const bm = await createImageBitmap(new Blob([data], { type: mime })), sc = Math.min(1, 1000 / bm.width);
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * sc)); c.height = Math.max(1, Math.round(bm.height * sc));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/webp', 0.85); if (out.startsWith('data:image/webp') && out.length < data.length * 1.33) return out;
    } catch (e) { /* dùng ảnh gốc */ }
  }
  return `data:${mime};base64,${b64(data)}`;
}
/** Ảnh chọn từ máy / dán từ clipboard → { id, uri, w } (nén gọn, id theo nội dung). */
export async function imageFileToDataUri(file) {
  const data = new Uint8Array(await file.arrayBuffer());
  let w = 0; try { const bm = await createImageBitmap(file); w = bm.width; } catch (e) { /* không đọc được kích thước */ }
  const uri = await toDataUri(file.type || 'image/png', data);
  let h = 2166136261 >>> 0; for (let i = 0; i < uri.length; i += 7) { h ^= uri.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return { id: 'i' + h.toString(36) + uri.length.toString(36), uri, w };
}
/** Nhiều file cùng lúc → gộp kết quả (id câu không trùng nhau). */
export async function parseMany(files) {
  const out = { questions: [], errors: [], warnings: [], images: {} }, used = new Set(); let k = 0;
  for (const f of files) {
    const tag = files.length > 1 ? `[${f.name}] ` : '';
    try {
      const r = await parseFile(f); k++;
      r.questions.forEach((q) => { let id = q.id, n = 2; while (used.has(id)) id = `${q.id}_${n++}`; used.add(id); out.questions.push({ ...q, id }); });
      out.errors.push(...r.errors.map((x) => tag + x)); out.warnings.push(...(r.warnings || []).map((x) => tag + x)); Object.assign(out.images, r.images || {});
    } catch (err) { out.errors.push(`${tag}${err.message}`); }
  }
  return out;
}
/** Chỉ giữ các ảnh thực sự được câu hỏi dùng. */
async function packImages(images, questions) {
  const used = new Set(questions.flatMap((q) => [q.q, q.exp, ...KEYS.map((k) => q[k])].flatMap(imageIds))), out = {};
  for (const id of used) if (images[id]) out[id] = await toDataUri(images[id].mime, images[id].data);
  return out;
}
export async function parseFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (['xlsx', 'xls', 'csv'].includes(ext)) {
    if (!window.XLSX) throw new Error('Thư viện Excel chưa tải xong (kiểm tra mạng).');
    const wb = ext === 'csv' ? XLSX.read(await readFile(file, 'text'), { type: 'string' }) : XLSX.read(await readFile(file), { type: 'array' });
    return rowsToQuestions(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }));
  }
  if (ext === 'json') {
    const j = JSON.parse(await readFile(file, 'text'));
    return rowsToQuestions(Array.isArray(j) ? j : j.questions || []);
  }
  if (ext === 'docx') {
    const buf = await readFile(file);
    try { const { text, images } = await docxToDoc(buf), res = parseQuestionText(text); res.images = await packImages(images, res.questions); return res; } // đọc trực tiếp: giữ công thức, hình ảnh, gạch chân, thụt lề mã
    catch (err) {
      console.warn('Đọc .docx trực tiếp không được, thử cách dự phòng:', err.message);
      if (!window.mammoth) throw err;
      const r = await mammoth.convertToHtml({ arrayBuffer: buf }, { styleMap: ['u => u'] });
      return parseQuestionText(htmlToQuestionText(r.value));
    }
  }
  if (ext === 'pdf') {
    if (!window.pdfjsLib) throw new Error('Thư viện đọc PDF chưa tải xong (kiểm tra mạng).');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await readFile(file)) }).promise;
    let text = '';
    for (let i = 1; i <= doc.numPages; i++) { const tc = await (await doc.getPage(i)).getTextContent(); text += pdfItemsToLines(tc.items).join('\n') + '\n'; }
    return parseQuestionText(text);
  }
  if (ext === 'doc') throw new Error('File .doc cũ chưa đọc được. Trong Word hãy chọn Lưu thành → định dạng .docx rồi tải lại.');
  if (['txt', 'md'].includes(ext)) return parseQuestionText(await readFile(file, 'text'));
  throw new Error('Chưa hỗ trợ định dạng .' + ext + ' (dùng .xlsx, .csv, .json, .docx, .pdf hoặc .txt).');
}
/** Excel: công thức → chữ dễ đọc (x², √, a/b…), hình → "[hình]" (Excel không chứa được ảnh trong ô). */
export const exportQuestionsXlsx = (title, qs) => exportXlsx([{ name: 'Câu hỏi', rows: questionsToRows(qs).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' ? plainText(v) : v]))), header: HEADERS }], safeName(title) + '.xlsx');
/** Bảng đáp án gọn: Câu | Số câu gốc | Đáp án đúng | Nội dung đáp án | Câu hỏi (tóm tắt). */
export const exportAnswersXlsx = (title, qs) => exportXlsx([{ name: 'Đáp án', rows: qs.map((q, i) => ({ 'Câu': i + 1, 'Số câu gốc': q.srcNo || '', 'Đáp án đúng': q.ans || '(chưa có)', 'Nội dung đáp án': plainText(q[q.ans] || '').replace(/\s+/g, ' ').slice(0, 160), 'Câu hỏi (tóm tắt)': plainText(q.q).replace(/\s+/g, ' ').slice(0, 90) })) }], 'dap-an-' + safeName(title) + '.xlsx');
/** Ảnh trong đề → dữ liệu nhúng vào Word (đổi WebP/khác sang PNG vì Word cũ không đọc được WebP). */
async function prepareDocxImages(qs, imgs) {
  const used = new Set(qs.flatMap((q) => [q.q, q.exp, ...KEYS.map((k) => q[k])].flatMap(imageIds))), out = {};
  for (const id of used) {
    const uri = imgs && imgs[id]; if (!uri) continue;
    try {
      const mime = uri.slice(5, uri.indexOf(';')), bin = atob(uri.slice(uri.indexOf(',') + 1));
      let data = Uint8Array.from(bin, (c) => c.charCodeAt(0)), ext = mime === 'image/jpeg' ? 'jpeg' : mime === 'image/gif' ? 'gif' : 'png';
      const bm = await createImageBitmap(new Blob([data], { type: mime }));
      if (mime !== 'image/png' && mime !== 'image/jpeg' && mime !== 'image/gif') { // webp, svg, bmp → PNG
        const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0);
        data = new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, 'image/png'))).arrayBuffer()); ext = 'png';
      }
      out[id] = { ext, data, w: bm.width, h: bm.height };
    } catch (e) { /* ảnh lỗi: bỏ, ghi [hình] */ }
  }
  return out;
}
/** Word (.docx): ảnh được nhúng thật, công thức thành Equation của Word (mathText=true: công thức viết bằng chữ thường). */
export async function exportQuestionsWord(title, qs, imgs, mathText = false, cols = 1) {
  const images = await prepareDocxImages(qs, imgs);
  downloadBlob(new Blob([buildQuestionsDocx(title, qs, { images, mathText, cols })], { type: WORD_MIME }), safeName(title) + '.docx');
}
export const downloadTemplate = () => exportXlsx([{ name: 'Câu hỏi', rows: questionsToRows(sampleQuestions()), header: HEADERS }], 'mau-de-thi.xlsx');
export const downloadWordTemplate = () => downloadBlob(new Blob([buildTemplateDocx()], { type: WORD_MIME }), 'mau-de-thi.docx');
/** Xuất PDF: mở hộp thoại in của trình duyệt (chọn "Lưu dưới dạng PDF"). */
export function exportQuestionsPdf(title, qs, withAnswers = true, imgs, cols = 1) {
  const ifr = document.createElement('iframe');
  ifr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  const heading = title + (withAnswers ? '' : ' (đề thi)');
  let mode = window.katex ? 'katex' : 'text', done = false;
  const build = () => { ifr.srcdoc = questionsToPrintHtml(heading, qs, { withAnswers, imgs, math: mode, cols }); };
  ifr.onload = () => {
    const w = ifr.contentWindow;
    if (mode === 'katex' && !w.renderMathInElement) { mode = 'text'; build(); return; } // không tải được KaTeX → công thức viết bằng chữ
    if (done) return; done = true;
    try { if (mode === 'katex') w.renderMathInElement(ifr.contentDocument.body, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false }); } catch (e) { /* bỏ qua */ }
    setTimeout(() => { try { w.focus(); w.print(); } catch (e) { toast('Trình duyệt không mở được hộp thoại in.', 'error'); } setTimeout(() => ifr.remove(), 60000); }, 700);
  };
  build(); document.body.appendChild(ifr);
}
