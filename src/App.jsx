import { useEffect, useState } from "react";
import {
  GoogleAuthProvider, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup,
  createUserWithEmailAndPassword, updateProfile, signOut,
} from "firebase/auth";
import { arrayUnion, doc, onSnapshot, runTransaction } from "firebase/firestore";
import BrandMark from "./BrandMark";
import Dashboard from "./Dashboard";
import { auth, db, firestoreErrorMessage } from "./firebase";

export default function App() {
  const [user, setUser] = useState(undefined);
  const [familyId, setFamilyId] = useState(undefined);
  const [profileError, setProfileError] = useState("");

  useEffect(() => onAuthStateChanged(auth, (currentUser) => {
    setFamilyId(undefined);
    setProfileError("");
    setUser(currentUser);
  }), []);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, "users", user.uid), { includeMetadataChanges: true }, (snapshot) => {
      if (!snapshot.metadata.hasPendingWrites) setFamilyId(snapshot.data()?.familyId ?? null);
    }, (error) => setProfileError(firestoreErrorMessage(error)));
  }, [user]);

  if (user && profileError) {
    return (
      <main className="auth auth-card">
        <h1>Profil keluarga gagal dimuat</h1>
        <p className="error" role="alert">{profileError}</p>
        <button onClick={() => window.location.reload()}>Coba lagi</button>
      </main>
    );
  }

  if (user === undefined || (user && familyId === undefined)) return <p className="center" role="status">Memuat…</p>;
  if (!user) return <Login />;
  if (!familyId) return <FamilySetup user={user} />;
  return <Dashboard key={familyId} user={user} familyId={familyId} />;
}

function Login() {
  const [register, setRegister] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit() {
    setError("");
    setBusy(true);
    try {
      if (register) {
        const c = await createUserWithEmailAndPassword(auth, f.email, f.password);
        await updateProfile(c.user, { displayName: f.name });
      } else {
        await signInWithEmailAndPassword(auth, f.email, f.password);
      }
    } catch {
      setError("Gagal masuk. Periksa email dan kata sandi (minimal 6 karakter).");
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    setError("");
    setBusy(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (error) {
      const messages = {
        "auth/operation-not-allowed": "Aktifkan penyedia Google di Firebase Authentication.",
        "auth/unauthorized-domain": "Tambahkan domain aplikasi ke Authorized domains di Firebase Authentication.",
        "auth/popup-blocked": "Izinkan pop-up di browser, lalu coba lagi.",
        "auth/popup-closed-by-user": "Jendela login Google ditutup. Coba lagi untuk masuk.",
        "auth/account-exists-with-different-credential": "Email ini sudah terdaftar. Masuk dengan metode yang kamu gunakan sebelumnya.",
      };
      setError(messages[error.code] ?? "Gagal masuk dengan Google. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-banner">
        <BrandMark />
        <h1>Keuangan <br />Keluarga</h1>
        <p>Catat transaksi, pantau saldo, dan susun rencana keuangan bersama keluarga.</p>
        <div className="auth-art" aria-hidden="true">
          <i /><i /><i /><i /><i /><i />
        </div>
      </div>
      <div className="auth-form">
        <h2>{register ? "Buat akun" : "Masuk"}</h2>
        <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          {register && <label>Nama panggilan
            <input autoComplete="nickname" value={f.name} onChange={set("name")} />
          </label>}
          <label>Email
            <input type="email" autoComplete="email" value={f.email} onChange={set("email")} required />
          </label>
          <label>Kata sandi
            <input type="password" autoComplete={register ? "new-password" : "current-password"}
              value={f.password} onChange={set("password")} required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" disabled={busy}>{register ? "Daftar" : "Masuk"}</button>
        </form>
        <div className="auth-divider" aria-hidden="true">atau</div>
        <button type="button" className="google-login" onClick={signInWithGoogle} disabled={busy}>Masuk dengan Google</button>
        <button type="button" className="link auth-switch" onClick={() => {
          setRegister(!register);
          setError("");
        }} disabled={busy}>
          {register ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
        </button>
      </div>
    </main>
  );
}

function FamilySetup({ user }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveFamily(create) {
    setError("");
    const id = create ? doc(collection(db, "families")).id.slice(0, 6).toUpperCase() : code.trim().toUpperCase();
    if (!id || id.includes("/")) {
      setError("Masukkan kode keluarga yang valid.");
      return;
    }

    setSaving(true);
    try {
      const familyRef = doc(db, "families", id);
      const profileRef = doc(db, "users", user.uid);
      await runTransaction(db, async (transaction) => {
        const userProfile = await transaction.get(profileRef);
        if (userProfile.data()?.familyId) return;

        const family = await transaction.get(familyRef);
        if (create) {
          if (family.exists()) throw new Error("Kode keluarga sudah terpakai. Klik Buat keluarga lagi.");
          transaction.set(familyRef, { name: name.trim() || "Keluarga", members: [user.uid] });
        } else {
          if (!family.exists()) throw new Error("Kode keluarga tidak ditemukan.");
          transaction.update(familyRef, { members: arrayUnion(user.uid) });
        }
        transaction.set(profileRef, { familyId: id }, { merge: true });
      });
    } catch (error) {
      setError(firestoreErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="auth auth-card family-setup">
      <div className="app-brand"><BrandMark /><span>Keuangan Keluarga</span></div>
      <h1>Mulai dengan keluarga</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {saving && <p className="muted" role="status">Menyimpan keluarga…</p>}
      <section>
        <h2>Buat keluarga baru</h2>
        <label>Nama keluarga
          <input placeholder="Mis. Keluarga Santoso" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="primary" onClick={() => saveFamily(true)} disabled={saving}>Buat keluarga</button>
      </section>
      <section>
        <h2>Gabung dengan kode</h2>
        <label>Kode keluarga
          <input placeholder="Kode 6 karakter" value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <button onClick={() => saveFamily(false)} disabled={saving}>Gabung</button>
      </section>
      <button className="link" onClick={() => signOut(auth)}>Keluar</button>
    </main>
  );
}
