import {
  apiFetch,
  clearFieldErrors,
  consumeAuthNotice,
  displayFieldErrors,
  initThemeToggle,
  saveSession,
  showToast,
} from './api.js';

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  const authNoticeEl = document.getElementById('authNotice');
  const loginErrorEl = document.getElementById('loginError');
  const loginForm = document.getElementById('loginForm');
  const emailInput = document.getElementById('loginEmail');
  const passwordInput = document.getElementById('loginPassword');
  const btnLogin = document.getElementById('btnLogin');
  const loginSpinner = document.getElementById('loginSpinner');
  const loginBtnText = document.getElementById('loginBtnText');

  const notice = consumeAuthNotice();
  if (notice && notice.message && authNoticeEl) {
    const allowedTypes = ['error', 'warning', 'success', 'info'];
    const noticeType = allowedTypes.includes(notice.type) ? notice.type : 'info';
    authNoticeEl.className = `alert-banner alert-banner--${noticeType} mt-5`;
    authNoticeEl.textContent = notice.message;
  }

  const showError = (message) => {
    if (!loginErrorEl) return;
    loginErrorEl.textContent = message;
    loginErrorEl.classList.remove('hidden');
  };

  const hideError = () => {
    if (!loginErrorEl) return;
    loginErrorEl.textContent = '';
    loginErrorEl.classList.add('hidden');
  };

  if (!loginForm) return;

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFieldErrors(loginForm);
    hideError();

    btnLogin.disabled = true;
    loginSpinner.classList.remove('hidden');
    loginBtnText.textContent = 'Memproses...';
//token disimpan
    try {
      // [Alur 1, 5, 13] Kirim login untuk mendapatkan JWT access_token dan role
      const result = await apiFetch('/auth/login', {
        method: 'POST',
        auth: false,
        skipAuthRedirect: true,
        body: JSON.stringify({
          email: emailInput.value.trim(),
          password: passwordInput.value,
        }),
      });

      // [Alur 2, 5] Simpan token JWT dan role pengguna ke localStorage
      saveSession(result.access_token, result.user);
      showToast('Login berhasil. Mengarahkan ke beranda...', 'success');

      setTimeout(() => {
        window.location.href = './index.html';
      }, 350);
    } catch (err) {
      if (err.status === 422 && err.errors) {
        displayFieldErrors(loginForm, err.errors);
      }
      showError(err.message || 'Gagal masuk. Periksa email dan password Anda.');
    } finally {
      btnLogin.disabled = false;
      loginSpinner.classList.add('hidden');
      loginBtnText.textContent = 'Masuk';
    }
  });
});
