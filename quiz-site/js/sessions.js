// Thiết bị đã đăng nhập: mỗi lần đăng nhập ghi một "phiên" (sessions/<mã>). Có thể xem danh sách và đăng xuất thiết bị khác.
// Lưu ý: đây là đăng xuất ở mức ứng dụng (thiết bị bị đăng xuất sẽ thoát ngay khi đang mở web, hoặc ngay lần mở tiếp theo).
import { db, F } from './fb.js';
import { state } from './state.js';
import { store } from './ui.js';

/** "Chrome · Windows", "Safari · iPhone (điện thoại)"… từ chuỗi User-Agent. */
export function deviceLabel(ua = navigator.userAgent) {
  const u = String(ua);
  const browser = /Zalo/i.test(u) ? 'Zalo' : /FBAN|FBAV/i.test(u) ? 'Facebook' : /EdgA?\//.test(u) ? 'Edge' : /OPR\/|Opera/.test(u) ? 'Opera' : /CocCoc/i.test(u) ? 'Cốc Cốc' : /SamsungBrowser/i.test(u) ? 'Samsung Internet' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'Trình duyệt';
  const os = /Windows/i.test(u) ? 'Windows' : /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/i.test(u) ? 'Android' : /Mac OS X|Macintosh/.test(u) ? 'macOS' : /CrOS/.test(u) ? 'ChromeOS' : /Linux/i.test(u) ? 'Linux' : 'thiết bị lạ';
  return `${browser} · ${os}${/Mobi|Android|iPhone/i.test(u) ? ' (điện thoại)' : ''}`;
}
export const isMobileUa = (ua = navigator.userAgent) => /Mobi|Android|iPhone|iPad/i.test(ua);

export function currentSid() {
  let s = store.get('quiz_sid');
  if (!s) { s = 's' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); store.set('quiz_sid', s); }
  return s;
}
let unsub = null, hb = null;
export function stopSession() { try { unsub?.(); } catch (e) { /* bỏ qua */ } unsub = null; clearInterval(hb); hb = null; }

/** Gọi sau khi đăng nhập. onRevoked() chạy khi thiết bị này bị đăng xuất từ nơi khác. */
export async function startSession(onRevoked) {
  stopSession();
  const uid = state.user.uid; let sid = currentSid(), ref = F.doc(db, 'sessions', sid), snap;
  try { snap = await F.getDoc(ref); } catch (e) { return; } // luật Firestore chưa cập nhật → bỏ qua, không ảnh hưởng đăng nhập
  if (snap.exists() && snap.data().uid !== uid) { store.del('quiz_sid'); sid = currentSid(); ref = F.doc(db, 'sessions', sid); snap = { exists: () => false }; } // máy này từng dùng bởi tài khoản khác
  if (snap.exists() && snap.data().revoked) { await F.deleteDoc(ref).catch(() => {}); store.del('quiz_sid'); return onRevoked(); }
  const now = Date.now();
  try { await F.setDoc(ref, { uid, device: deviceLabel(), mobile: isMobileUa(), name: state.profile?.displayName || '', lastSeen: now, revoked: false, ...(snap.exists() ? {} : { createdAt: now }) }, { merge: true }); } catch (e) { return; }
  unsub = F.onSnapshot(ref, (s) => { if (s.exists() && s.data().revoked) { stopSession(); F.deleteDoc(ref).catch(() => {}); store.del('quiz_sid'); onRevoked(); } }, () => {});
  hb = setInterval(() => F.updateDoc(ref, { lastSeen: Date.now() }).catch(() => {}), 60000);
}
/** Gọi khi người dùng chủ động đăng xuất: xóa phiên của thiết bị này. */
export async function endSession() {
  stopSession(); const sid = store.get('quiz_sid');
  if (sid) { await F.deleteDoc(F.doc(db, 'sessions', sid)).catch(() => {}); store.del('quiz_sid'); }
}
export async function listSessions(uid) {
  const s = await F.getDocs(F.query(F.collection(db, 'sessions'), F.where('uid', '==', uid)));
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
}
export const revokeSession = (sid) => F.updateDoc(F.doc(db, 'sessions', sid), { revoked: true });
/** Đăng xuất mọi thiết bị của uid (trừ exceptSid). Trả về số thiết bị đã đăng xuất. */
export async function revokeAll(uid, exceptSid) {
  const list = (await listSessions(uid)).filter((x) => x.id !== exceptSid && !x.revoked);
  for (const x of list) await revokeSession(x.id);
  return list.length;
}
