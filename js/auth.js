import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { 
  doc, 
  getDoc 
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";

/**
 * Jivan Sahay Yojna - Authentication Layer (Firebase)
 */

const Auth = {
  /**
   * Get current logged-in user from localStorage (cached for sync access)
   */
  getCurrentUser: function() {
    const session = localStorage.getItem('jsy_session');
    return session ? JSON.parse(session) : null;
  },

  /**
   * Perform login using Firebase Authentication
   */
  login: async function(email, password) {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Fetch user profile from Firestore
      const userDoc = await getDoc(doc(db, "users", user.uid));
      
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const userSession = {
          uid: user.uid,
          name: userData.name,
          role: userData.role,
          email: userData.email || email,
          avatar: userData.avatar || (userData.name ? userData.name.charAt(0) : 'U')
        };
        
        localStorage.setItem('jsy_session', JSON.stringify(userSession));
        return { success: true, user: userSession };
      } else {
        // Fallback or error if user doc doesn't exist
        return { success: false, message: 'Your user profile was not found in the Firestore database. Please ensure the document ID exactly matches your Auth UID.' };
      }
    } catch (error) {
      console.error("Login Error:", error);
      let message = error.message; // Let's see the exact error
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        message = 'Invalid email or password.';
      } else if (error.code === 'auth/too-many-requests') {
        message = 'Too many failed attempts. Please try again later.';
      } else if (error.code === 'permission-denied') {
        message = 'Firestore Permission Denied. Check your Firestore Security Rules.';
      }
      return { success: false, message: 'Login failed: ' + message };
    }
  },

  /**
   * Perform logout
   */
  logout: async function() {
    try {
      await signOut(auth);
      localStorage.removeItem('jsy_session');
      window.location.href = 'index.html';
    } catch (error) {
      console.error("Logout Error:", error);
      localStorage.removeItem('jsy_session');
      window.location.href = 'index.html';
    }
  },

  /**
   * Protect a page based on role
   * @param {string} requiredRole - 'user' or 'admin'
   */
  protect: function(requiredRole) {
    const user = this.getCurrentUser();
    
    if (!user) {
      window.location.href = 'index.html';
      return null;
    }
    
    if (requiredRole && user.role !== requiredRole) {
      if (requiredRole === 'admin' && user.role !== 'admin') {
        window.location.href = 'dashboard.html';
        return null;
      }
    }
    
    return user;
  }
};

// Export to window for non-module scripts if necessary
window.auth = Auth;

export default Auth;
