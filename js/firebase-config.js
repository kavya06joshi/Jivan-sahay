import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDoTc1slte2xFZDIg45DchDvpZXJYafIYI",
  authDomain: "jivan-sahay.firebaseapp.com",
  projectId: "jivan-sahay",
  storageBucket: "jivan-sahay.firebasestorage.app",
  messagingSenderId: "717175213034",
  appId: "1:717175213034:web:956d762b63db6be70c0093"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { auth, db, firebaseConfig };

