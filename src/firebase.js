import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
});

export const auth = getAuth(app);
export const db = getFirestore(app);

if (typeof window !== "undefined" && app.options.measurementId) {
  import("firebase/analytics")
    .then(async ({ getAnalytics, isSupported }) => {
      if (await isSupported()) getAnalytics(app);
    })
    .catch((error) => console.warn("Firebase Analytics gagal diinisialisasi", error));
}

export function firestoreErrorMessage(error) {
  if (["permission-denied", "failed-precondition", "not-found"].includes(error.code)) {
    return "Firestore menolak akses. Periksa apakah Cloud Firestore aktif dan aturan akses sudah dipublikasikan.";
  }
  if (["unavailable", "deadline-exceeded"].includes(error.code)) {
    return "Firestore belum bisa dihubungi. Periksa koneksi dan status Cloud Firestore, lalu coba lagi.";
  }
  return error.code ? `Operasi Firestore gagal (${error.code}). Coba lagi.` : error.message;
}
