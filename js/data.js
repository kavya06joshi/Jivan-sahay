import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  addDoc, 
  updateDoc, 
  setDoc,
  query, 
  where, 
  orderBy, 
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

import { db, firebaseConfig } from "./firebase-config.js";

/**
 * Jivan Sahay Yojna - Data Access Layer (Firestore)
 */

class DataProvider {
  constructor() {}

  // --- Users ---
  async getUsers() {
    const querySnapshot = await getDocs(collection(db, "users"));
    return querySnapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() }));
  }

  async getUserById(uid) {
    const docRef = doc(db, "users", uid);
    const docSnap = await getDoc(docRef);
    return docSnap.exists() ? { uid: docSnap.id, ...docSnap.data() } : null;
  }

  /**
   * Create a new user in Auth and Firestore via REST API
   * (Avoids secondary app issues — admin stays logged in)
   */
  async createUser(name, email, password) {
    const apiKey = firebaseConfig.apiKey;
    const projectId = firebaseConfig.projectId;

    // Step 1: Create user in Firebase Auth via REST API
    const signUpRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true })
      }
    );

    const signUpData = await signUpRes.json();

    if (!signUpRes.ok) {
      const code = signUpData.error?.message || '';
      if (code === 'EMAIL_EXISTS') throw new Error('This email is already registered.');
      if (code.includes('WEAK_PASSWORD')) throw new Error('Password is too weak (min 6 characters).');
      if (code === 'INVALID_EMAIL') throw new Error('The email address is invalid.');
      throw new Error(signUpData.error?.message || 'Failed to create user in Firebase Auth.');
    }

    const uid = signUpData.localId;
    const idToken = signUpData.idToken;

    // Step 2: Write user profile to Firestore using new user's own token
    // (satisfies security rules: "user can write their own document")
    const firestoreRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`,
      {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${idToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fields: {
            name:  { stringValue: name },
            email: { stringValue: email },
            role:  { stringValue: 'user' },
            createdAt: { timestampValue: new Date().toISOString() }
          }
        })
      }
    );

    if (!firestoreRes.ok) {
      const fsErr = await firestoreRes.json();
      console.error('Firestore write error:', fsErr);
      throw new Error('User created in Auth but profile save failed: ' + (fsErr.error?.message || 'Check Firestore rules.'));
    }

    return { uid, name, email };
  }


  // --- Deaths (Events) ---
  async getEvents() {
    const q = query(collection(db, "deaths"), orderBy("createdAt", "desc"));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async getEventById(eventId) {
    const docRef = doc(db, "deaths", eventId);
    const docSnap = await getDoc(docRef);
    return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
  }

  async addEvent(name, date, amount = 100) {
    // 1. Create death event
    const deathRef = await addDoc(collection(db, "deaths"), {
      name,
      date,
      amount: Number(amount),
      createdAt: serverTimestamp()
    });

    // 2. Automatically create payment requests for all users
    const users = await this.getUsers();
    const batch = writeBatch(db);

    users.forEach(user => {
      if (user.role === 'user') {
        const paymentRef = doc(collection(db, "payments"));
        batch.set(paymentRef, {
          userId: user.uid,
          userName: user.name || 'Unknown',
          deathId: deathRef.id,
          amount: Number(amount),
          status: "pending",
          updatedAt: serverTimestamp()
        });
      }
    });

    await batch.commit();
    return { id: deathRef.id, name, date, amount: Number(amount) };
  }

  // --- Payments ---
  async getPayments() {
    const querySnapshot = await getDocs(collection(db, "payments"));
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async getPaymentsByUser(userId) {
    // Get payments for user
    const q = query(
      collection(db, "payments"), 
      where("userId", "==", userId)
    );
    const querySnapshot = await getDocs(q);
    const payments = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Get all deaths to map details
    const deathsSnapshot = await getDocs(collection(db, "deaths"));
    const deathsMap = {};
    deathsSnapshot.forEach(doc => {
      deathsMap[doc.id] = doc.data();
    });

    // Map death details to payments for UI
    return payments.map(p => {
      const death = deathsMap[p.deathId];
      return {
        ...p,
        eventName: death ? death.name : 'Unknown',
        eventDate: death ? death.date : '',
        // createdAt for sorting if updatedAt is serverTimestamp
        sortTime: p.updatedAt?.seconds || 0
      };
    }).sort((a, b) => b.sortTime - a.sortTime);
  }

  /**
   * Get all payments for a specific event (admin use)
   * Uses filtered Firestore query for performance
   */
  async getPaymentsByEvent(eventId) {
    const q = query(
      collection(db, "payments"),
      where("deathId", "==", eventId)
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  /**
   * Get stats for a specific event
   */
  async getEventStats(eventId) {
    const payments = await this.getPaymentsByEvent(eventId);
    const paid = payments.filter(p => p.status === 'paid');
    const pending = payments.filter(p => p.status === 'pending');
    const awaiting = payments.filter(p => p.status === 'awaiting');
    const totalCollected = paid.reduce((sum, p) => sum + (p.amount || 0), 0);

    return {
      total: payments.length,
      paidCount: paid.length,
      pendingCount: pending.length,
      awaitingCount: awaiting.length,
      totalCollected
    };
  }

  async updatePaymentStatus(paymentId, status) {
    const docRef = doc(db, "payments", paymentId);
    await updateDoc(docRef, {
      status,
      updatedAt: serverTimestamp()
    });
    return true;
  }

  /**
   * Bulk update payment statuses (for admin bulk actions)
   */
  async bulkUpdatePayments(paymentIds, status) {
    const batch = writeBatch(db);
    paymentIds.forEach(id => {
      const docRef = doc(db, "payments", id);
      batch.update(docRef, {
        status,
        updatedAt: serverTimestamp()
      });
    });
    await batch.commit();
    return true;
  }

  async getAwaitingPayments() {
    // Current user payments fetch logic in UI seems to rely on this
    const q = query(collection(db, "payments"), where("status", "==", "awaiting"));
    const querySnapshot = await getDocs(q);
    const payments = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Fetch dependencies
    const users = await this.getUsers();
    const deaths = await this.getEvents();

    return payments.map(p => {
      const user = users.find(u => u.uid === p.userId);
      const death = deaths.find(d => d.id === p.deathId);
      return {
        ...p,
        userName: p.userName || (user ? user.name : 'Unknown'),
        userEmail: user ? user.email : '',
        eventName: death ? death.name : 'Unknown'
      };
    });
  }
}

// Global instance for window compatibility
const dataProvider = new DataProvider();
window.db = dataProvider;

export default dataProvider;
