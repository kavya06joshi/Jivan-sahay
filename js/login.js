/**
 * Jivan Sahay Yojna - Login Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const togglePasswordBtn = document.getElementById('togglePassword');
  const loginBtn = document.getElementById('loginBtn');
  const loginErrorMsg = document.getElementById('loginError');
  const emailError = document.getElementById('emailError');
  const passwordError = document.getElementById('passwordError');

  // Check if already logged in
  const currentUser = window.auth.getCurrentUser();
  if (currentUser) {
    window.location.href = currentUser.role === 'admin' ? 'admin.html' : 'dashboard.html';
    return;
  }

  // Toggle password visibility
  togglePasswordBtn.addEventListener('click', () => {
    const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
    passwordInput.setAttribute('type', type);
    document.getElementById('eyeOpen').style.display = type === 'password' ? 'block' : 'none';
    document.getElementById('eyeClosed').style.display = type === 'password' ? 'none' : 'block';
  });

  // Handle Form Submission
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Clear errors
    emailError.textContent = '';
    passwordError.textContent = '';
    loginErrorMsg.style.display = 'none';

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    let hasError = false;

    if (!email) {
      emailError.textContent = 'Email is required.';
      hasError = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailError.textContent = 'Please enter a valid email.';
      hasError = true;
    }

    if (!password) {
      passwordError.textContent = 'Password is required.';
      hasError = true;
    }

    if (hasError) return;

    // Show loading state
    const btnText = loginBtn.querySelector('.btn-text');
    const btnLoader = loginBtn.querySelector('.btn-loader');
    btnText.style.display = 'none';
    btnLoader.style.display = 'block';
    loginBtn.disabled = true;

    // Handle login via Firebase
    try {
      const result = await window.auth.login(email, password);

      if (result.success) {
        window.location.href = result.user.role === 'admin' ? 'admin.html' : 'dashboard.html';
      } else {
        loginErrorMsg.style.display = 'flex';
        document.getElementById('loginErrorMsg').textContent = result.message;
        
        // Reset loading
        btnText.style.display = 'block';
        btnLoader.style.display = 'none';
        loginBtn.disabled = false;
      }
    } catch (err) {
      console.error(err);
      loginErrorMsg.style.display = 'flex';
      document.getElementById('loginErrorMsg').textContent = "An error occurred during login.";
      
      // Reset
      btnText.style.display = 'block';
      btnLoader.style.display = 'none';
      loginBtn.disabled = false;
    }
  });
});
