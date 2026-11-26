const FB = (globalThis.__FB ||= { docs: {}, users: {}, subs: [], uidn: 0 });
const err = (code) => Object.assign(new Error(code), { code });
const notify = (a) => a.listeners.forEach((cb) => setTimeout(() => cb(a.currentUser), 0));
const mkUser = (a, email, u) => (a.currentUser = { uid: u.uid, email, isAnonymous: false, providerData: [{ providerId: 'password' }], _auth: a });
export function getAuth(app) { return (app.__auth ||= { app, currentUser: null, listeners: [] }); }
export function onAuthStateChanged(a, cb) { a.listeners.push(cb); setTimeout(() => cb(a.currentUser), 0); return () => (a.listeners = a.listeners.filter((x) => x !== cb)); }
export async function signInWithEmailAndPassword(a, email, pw) { const u = FB.users[email]; if (!u || u.pw !== pw) throw err('auth/invalid-credential'); mkUser(a, email, u); notify(a); return { user: a.currentUser }; }
export async function createUserWithEmailAndPassword(a, email, pw) { const u = (FB.users[email] = { uid: 'u' + ++FB.uidn, pw }); mkUser(a, email, u); notify(a); return { user: a.currentUser }; }
export async function signOut(a) { a.currentUser = null; notify(a); }
export async function signInAnonymously(a) { a.currentUser = { uid: 'anon', isAnonymous: true, providerData: [], _auth: a }; notify(a); return { user: a.currentUser }; }
export class GoogleAuthProvider {}
export async function signInWithPopup() { throw err('auth/popup-blocked'); }
export async function deleteUser() {}
export async function updatePassword() {}
export const EmailAuthProvider = { credential: (email, pw) => ({ email, pw }) };
export async function reauthenticateWithCredential() {}
export async function sendPasswordResetEmail() {}
