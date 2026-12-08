// Đọc/ghi dữ liệu Firestore dùng chung.
import { db, F } from './fb.js';
import { byName, isValidQuestion } from './lib.js';

export async function getAll(col) {
  const s = await F.getDocs(F.collection(db, col));
  return s.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export const getFolders = () => getAll('folders');
export const getClasses = async () => (await getAll('classes')).sort(byName);
export async function getQuizzes(guestOnly = false) {
  const ref = guestOnly ? F.query(F.collection(db, 'quizzes'), F.where('guest', '==', true)) : F.collection(db, 'quizzes');
  const s = await F.getDocs(ref);
  return s.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function getQuiz(id) {
  const s = await F.getDoc(F.doc(db, 'quizzes', id));
  return s.exists() ? { id, ...s.data() } : null;
}
export async function getContent(id) {
  const s = await F.getDoc(F.doc(db, 'quizContent', id));
  return s.exists() ? s.data().questions || [] : [];
}
export async function saveContent(id, questions) {
  if (JSON.stringify(questions).length > 950000) throw new Error('Đề quá lớn (gần 1MB). Hãy tách thành nhiều đề nhỏ hơn.');
  await F.setDoc(F.doc(db, 'quizContent', id), { questions }, { merge: true }); // merge: giữ nguyên imgChunks
  const valid = questions.filter(isValidQuestion).length; // học viên chỉ làm các câu hoàn chỉnh
  await F.updateDoc(F.doc(db, 'quizzes', id), { count: valid, incomplete: questions.length - valid, updatedAt: Date.now() });
}
/** Câu hỏi + hình ảnh của đề. Ảnh lưu ở các tài liệu quizContent/<id>__img1, __img2… (dạng data URI, mỗi tài liệu < ~700KB). */
export async function getContentFull(id) {
  const s = await F.getDoc(F.doc(db, 'quizContent', id));
  if (!s.exists()) return { questions: [], imgs: {} };
  const d = s.data(), n = d.imgChunks || 0, imgs = {};
  if (n) (await Promise.all(Array.from({ length: n }, (_, k) => F.getDoc(F.doc(db, 'quizContent', `${id}__img${k + 1}`))))).forEach((sn) => { if (sn.exists()) Object.assign(imgs, sn.data().map || {}); });
  return { questions: d.questions || [], imgs };
}
export async function saveImages(id, imgs, onProgress) {
  const chunks = []; let cur = {}, size = 0;
  for (const [k, v] of Object.entries(imgs || {})) { if (size + v.length > 700000 && size > 0) { chunks.push(cur); cur = {}; size = 0; } cur[k] = v; size += v.length + k.length + 8; }
  if (Object.keys(cur).length) chunks.push(cur);
  const old = (await F.getDoc(F.doc(db, 'quizContent', id))).data()?.imgChunks || 0;
  for (let i = 0; i < chunks.length; i++) { await F.setDoc(F.doc(db, 'quizContent', `${id}__img${i + 1}`), { map: chunks[i] }); onProgress?.(i + 1, chunks.length); }
  for (let i = chunks.length; i < old; i++) await F.deleteDoc(F.doc(db, 'quizContent', `${id}__img${i + 1}`));
  await F.setDoc(F.doc(db, 'quizContent', id), { imgChunks: chunks.length }, { merge: true });
}
/** Xóa nội dung đề (câu hỏi + các tài liệu ảnh). */
export async function deleteQuizContent(id) {
  const n = (await F.getDoc(F.doc(db, 'quizContent', id))).data()?.imgChunks || 0;
  for (let k = 1; k <= n; k++) await F.deleteDoc(F.doc(db, 'quizContent', `${id}__img${k}`));
  await F.deleteDoc(F.doc(db, 'quizContent', id));
}
export async function getAttemptsWhere(field, value) {
  const s = await F.getDocs(F.query(F.collection(db, 'attempts'), F.where(field, '==', value)));
  return s.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function deleteAttempts(list) {
  for (let i = 0; i < list.length; i += 400) {
    const b = F.writeBatch(db);
    list.slice(i, i + 400).forEach((a) => b.delete(F.doc(db, 'attempts', a.id)));
    await b.commit();
  }
}
export function pathOf(folders, id) {
  const out = []; let cur = folders.find((f) => f.id === id);
  while (cur) { out.unshift(cur); cur = folders.find((f) => f.id === cur.parentId); }
  return out;
}
export function descendantIds(folders, id) {
  const ids = new Set([id]); let grow = true;
  while (grow) { grow = false; folders.forEach((f) => { if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) { ids.add(f.id); grow = true; } }); }
  return ids;
}
export const DEFAULT_QUIZ = {
  description: '', minutes: 0, mode: 'practice', shuffleQ: false, shuffleA: false,
  lockReview: false, hidden: false, guest: false, openAt: null, closeAt: null, maxAttempts: 0, passScore: 5, pickCount: 0,
  audience: 'none', // chưa giao: học viên chưa thấy cho đến khi giáo viên giao bài
  allowedUsers: [], allowedClasses: [], count: 0,
};
export async function createQuiz(title, folderId) {
  const ref = F.doc(F.collection(db, 'quizzes'));
  await F.setDoc(ref, { ...DEFAULT_QUIZ, title, folderId: folderId || null, createdAt: Date.now(), updatedAt: Date.now() });
  await F.setDoc(F.doc(db, 'quizContent', ref.id), { questions: [] });
  return ref.id;
}
