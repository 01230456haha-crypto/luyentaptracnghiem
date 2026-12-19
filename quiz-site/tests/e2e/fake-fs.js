const FB = (globalThis.__FB ||= { docs: {}, users: {}, subs: [], uidn: 0 });
const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
const rid = () => Math.random().toString(36).slice(2, 12);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function check(v, p) { if (v === undefined) throw new Error('Unsupported field value: undefined (' + p + ')'); if (Array.isArray(v)) v.forEach((x, i) => { if (Array.isArray(x)) throw new Error('Nested arrays not supported'); check(x, p + '[' + i + ']'); }); else if (v && typeof v === 'object' && !v.__t) Object.entries(v).forEach(([k, x]) => check(x, p + '.' + k)); }
const applyS = (cur, v) => { if (!v || !v.__t) return v; if (v.__t === 'del') return undefined; const arr = Array.isArray(cur) ? [...cur] : []; if (v.__t === 'union') { v.els.forEach((e) => { if (!arr.some((x) => same(x, e))) arr.push(e); }); return arr; } return arr.filter((x) => !v.els.some((e) => same(e, x))); };
export const getFirestore = () => ({});
export const collection = (db, name) => ({ type: 'col', path: name });
export const doc = (a, ...p) => { if (a.type === 'col') { const id = rid(); return { type: 'doc', path: a.path + '/' + id, col: a.path, id }; } return { type: 'doc', path: p.join('/'), col: p[0], id: p[1] }; };
export const where = (f, op, v) => ({ f, op, v });
export const query = (col, ...cons) => ({ type: 'q', col: col.path, cons });
export const deleteField = () => ({ __t: 'del' });
export const arrayUnion = (...els) => ({ __t: 'union', els });
export const arrayRemove = (...els) => ({ __t: 'remove', els });
const snap = (path, d) => ({ id: path.split('/')[1], exists: () => d !== undefined, data: () => clone(d), ref: { path } });
const get = (o, p) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
function run(t) { const col = t.type === 'q' ? t.col : t.path, cons = t.cons || []; return Object.entries(FB.docs).filter(([p]) => p.startsWith(col + '/') && !p.slice(col.length + 1).includes('/')).filter(([, d]) => cons.every((c) => same(get(d, c.f), c.v))).map(([p, d]) => snap(p, d)); }
const fire = (s) => { try { s.cb(s.t.type === 'doc' ? snap(s.t.path, FB.docs[s.t.path]) : (() => { const docs = run(s.t); return { docs, size: docs.length, forEach: (f) => docs.forEach(f) }; })()); } catch (e) { console.error('onSnapshot cb', e); } };
const wrote = () => FB.subs.forEach((s) => Promise.resolve().then(() => fire(s)));
export async function getDoc(r) { return snap(r.path, FB.docs[r.path]); }
export async function getDocs(t) { const docs = run(t); return { docs, size: docs.length, forEach: (f) => docs.forEach(f) }; }
export async function setDoc(r, data, o) { check(data, r.path); if (JSON.stringify(data).length > 1048576) throw new Error('Document too large (>1MB): ' + r.path); FB.docs[r.path] = o?.merge ? { ...(FB.docs[r.path] || {}), ...clone(data) } : clone(data); wrote(); }
export async function addDoc(c, data) { const r = doc(c); await setDoc(r, data); return r; }
export async function updateDoc(r, f) { const d = FB.docs[r.path]; if (!d) throw Object.assign(new Error('No document to update: ' + r.path), { code: 'not-found' }); for (const [k, v] of Object.entries(f)) { if (!(v && v.__t)) check(v, k); const ks = k.split('.'); let o = d; ks.slice(0, -1).forEach((x) => (o = o[x] ||= {})); const nv = applyS(o[ks[ks.length - 1]], clone(v)); if (nv === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = nv; } wrote(); }
export async function deleteDoc(r) { delete FB.docs[r.path]; wrote(); }
export function writeBatch() { const ops = []; return { set: (r, d) => ops.push(() => setDoc(r, d)), update: (r, d) => ops.push(() => updateDoc(r, d)), delete: (r) => ops.push(() => deleteDoc(r)), commit: async () => { for (const o of ops) await o(); } }; }
export function onSnapshot(t, cb) { const s = { t, cb }; FB.subs.push(s); Promise.resolve().then(() => fire(s)); return () => (FB.subs = FB.subs.filter((x) => x !== s)); }
