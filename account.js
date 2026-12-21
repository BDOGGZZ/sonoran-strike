// Google sign in and cloud save, on Firebase's free plan. Signed in, your coins and outfits are kept in your
// Google account and follow you to any phone or computer. The sign in library only loads once you use it.
import { firebaseConfig } from './firebase-config.js';

const SAVE_DELAY = 1500;
export class Account {
  constructor(wallet) {
    this.wallet = wallet; this.user = null; this.fb = null; this.auth = null; this.db = null;
    this.enabled = !!(firebaseConfig && firebaseConfig.apiKey);
    this.busy = false; this.onChange = null; this.onError = null; this.saveT = 0; this.ready = false;
    const cap = window.Capacitor; this.native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
    // an app built before sign in was set up has no Google sign in inside it: keep everything on the phone then
    let plug = false; try { plug = !!(cap && cap.isPluginAvailable && cap.isPluginAvailable('FirebaseAuthentication')); } catch (e) { /* older bridge */ }
    if (this.native && !plug) this.enabled = false;
  }
  get name() { return this.user ? (this.user.displayName || (this.user.email || '').split('@')[0] || 'Player') : ''; }
  changed() { this.onChange && this.onChange(); }
  fail(msg) { this.onError && this.onError(msg); }
  // start quietly: if you signed in before, this signs you back in
  async init() {
    if (!this.enabled) return;
    try {
      const fb = this.fb = await import('./vendor/firebase.js');
      const app = fb.initializeApp(firebaseConfig);
      this.auth = fb.getAuth(app); this.db = fb.getFirestore(app);
      fb.onAuthStateChanged(this.auth, (u) => { this.user = u; this.ready = true; if (u) this.pull(); this.changed(); });
      if (!this.native) fb.getRedirectResult(this.auth).catch(() => {});
    } catch (e) { this.enabled = false; this.changed(); }
  }
  async signIn() {
    if (!this.enabled || this.busy) return;
    if (!this.auth) await this.init(); if (!this.auth) { this.fail('Sign in could not load. Check your connection.'); return; }
    this.busy = true; this.changed();
    const fb = this.fb, provider = new fb.GoogleAuthProvider(); provider.setCustomParameters({ prompt: 'select_account' });
    try {
      if (this.native) { // inside the Android app Google's own sign in sheet is used, then handed to Firebase
        const cap = window.Capacitor, FA = cap.registerPlugin ? cap.registerPlugin('FirebaseAuthentication') : cap.Plugins.FirebaseAuthentication;
        const r = await FA.signInWithGoogle({ skipNativeAuth: true });
        await fb.signInWithCredential(this.auth, fb.GoogleAuthProvider.credential(r.credential && r.credential.idToken));
      } else {
        try { await fb.signInWithPopup(this.auth, provider); }
        catch (e) { if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) await fb.signInWithRedirect(this.auth, provider); else throw e; }
      }
    } catch (e) {
      const code = (e && (e.code || e.message)) || '';
      if (!/cancel|closed-by-user|popup-closed/i.test(code)) this.fail(this.native && /not implemented|unimplemented/i.test(code) ? 'Google sign in is not set up in this version of the app yet.' : 'Sign in did not work. Please try again.');
    }
    this.busy = false; this.changed();
  }
  async signOut() {
    if (!this.auth) return;
    await this.flush();
    try { if (this.native) { const cap = window.Capacitor; (cap.registerPlugin ? cap.registerPlugin('FirebaseAuthentication') : cap.Plugins.FirebaseAuthentication).signOut().catch(() => {}); } } catch (e) { /* not there */ }
    await this.fb.signOut(this.auth).catch(() => {});
  }
  ref() { return this.fb.doc(this.db, 'users', this.user.uid); }
  // after sign in: combine what is saved in the account with what is on this device, then save it back
  async pull() {
    try { const snap = await this.fb.getDoc(this.ref()); this.wallet.merge(snap.exists() ? snap.data() : null); this.save(true); }
    catch (e) { this.fail('Could not load your saved outfits. They will sync when you are back online.'); }
  }
  // the wallet changed: save to the account shortly (a burst of changes is one save)
  save(now) {
    if (!this.user) return;
    clearTimeout(this.saveT);
    if (now) return this.flush();
    this.saveT = setTimeout(() => this.flush(), SAVE_DELAY);
  }
  async flush() {
    clearTimeout(this.saveT); if (!this.user) return;
    const d = this.wallet.data();
    try { await this.fb.setDoc(this.ref(), { coins: d.coins, owned: d.owned, eq: d.eq, stats: d.st, aw: d.aw, updated: Date.now() }); }
    catch (e) { /* offline: the device copy is safe, and the next change saves again */ }
  }
  // remove everything we keep about you: the saved outfits, then the sign in account itself
  async deleteData() {
    if (!this.user) return false;
    clearTimeout(this.saveT); // a save that is still waiting must not bring the data back
    const fb = this.fb, provider = new fb.GoogleAuthProvider();
    try { await fb.deleteDoc(this.ref()); } catch (e) { this.fail('Could not delete your data. Check your connection and try again.'); return false; }
    try { await fb.deleteUser(this.user); }
    catch (e) {
      if (e && e.code === 'auth/requires-recent-login' && !this.native) { try { await fb.reauthenticateWithPopup(this.user, provider); await fb.deleteUser(this.user); } catch (e2) { /* signed out below anyway */ } }
    }
    await fb.signOut(this.auth).catch(() => {});
    return true;
  }
}
