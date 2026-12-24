import {
  apiFetch,
  clearFieldErrors,
  displayFieldErrors,
  initThemeToggle,
  setAuthNotice,
  showToast,
} from './api.js';

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  const registerErrorEl = document.getElementById('registerError');
  const registerForm = document.getElementById('registerForm');
  const nameInput = document.getElementById('regName');
  const emailInput = document.getElementById('regEmail');
  const passwordInput = document.getElementById('regPassword');
  const confirmInput = document.getElementById('regPasswordConfirmation');
  const btnRegister = document.getElementById('btnRegister');
  const registerSpinner = document.getElementById('registerSpinner');
  const registerBtnText = document.getElementById('registerBtnText');

  const showError = (message) => {
    if (!registerErrorEl) return;
    registerErrorEl.textContent = message;
    registerErrorEl.classList.remove('hidden');
  };

  const hideError = () => {
    if (!registerErrorEl) return;
    registerErrorEl.textContent = '';
    registerErrorEl.classList.add('hidden');
  };

  if (!registerForm) return;

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFieldErrors(registerForm);
    hideError();

    btnRegister.disabled = true;
    registerSpinner.classList.remove('hidden');
    registerBtnText.textContent = 'Mendaftarkan...';

    try {
      // [Alur 1] Kirim registrasi akun baru (role otomatis 'user' di backend)
      await apiFetch('/auth/register', {
        method: 'POST',
        auth: false,
        skipAuthRedirect: true,
        body: JSON.stringify({
          name: nameInput.value.trim(),
          email: emailInput.value.trim(),
          password: passwordInput.value,
          password_confirmation: confirmInput.value,
        }),
      });

      setAuthNotice(
        'Registrasi berhasil dengan role user. Silakan login menggunakan akun baru Anda.',
        'success'
      );
      showToast('Akun berhasil dibuat. Mengarahkan ke halaman masuk...', 'success');

      setTimeout(() => {
        window.location.href = './login.html';
      }, 350);
    } catch (err) {
      if (err.status === 422 && err.errors) {
        // [Alur 1] Tampilkan error validasi 422 per field
        displayFieldErrors(registerForm, err.errors);
      }
      showError(err.message || 'Gagal mendaftarkan akun baru.');
    } finally {
      btnRegister.disabled = false;
      registerSpinner.classList.add('hidden');
      registerBtnText.textContent = 'Daftar sekarang';
    }
  });
});
