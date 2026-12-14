// Firebase setup for leads (Firestore) and the admin page (Auth).
// The web config below is public by design; access is controlled by the Firestore security rules.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyAk8wNJQIszCoXoJN2sfy2__BCCIAK230E",
  authDomain: "rolebasedtraining-7a27e.firebaseapp.com",
  projectId: "rolebasedtraining-7a27e",
  storageBucket: "rolebasedtraining-7a27e.firebasestorage.app",
  messagingSenderId: "722350987737",
  appId: "1:722350987737:web:023fc82c6363b7b70861c8"
};

export const app = initializeApp(firebaseConfig);
// Keep a copy of data in the browser so admin pages do not re-download it (saves Firestore read quota).
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
export const auth = getAuth(app);
