import { API_BASE_URL } from './config.js';

export const TOKEN_KEY = 'token';
export const ROLE_KEY = 'userRole';
export const USER_KEY = 'user';
export const NOTICE_KEY = 'flipplay_auth_notice';

export class ApiError extends Error {
  constructor(status, message, errors = null, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.payload = payload;
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getUserRole() {
  try {
    return localStorage.getItem(ROLE_KEY) || '';
  } catch {
    return '';
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function isAuthenticated() {
  return Boolean(getToken());
}

// [Alur 2] Simpan token, userRole, dan profil user ke localStorage
export function saveSession(token, user) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    }
    const role = user?.role || 'user';
    localStorage.setItem(ROLE_KEY, role);
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  } catch {
    // Abaikan jika browser membatasi akses localStorage
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Abaikan jika browser membatasi akses localStorage
  }
}

export function setAuthNotice(message, type = 'warning') {
  try {
    sessionStorage.setItem(NOTICE_KEY, JSON.stringify({ message, type }));
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

export function consumeAuthNotice() {
  try {
    const raw = sessionStorage.getItem(NOTICE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(NOTICE_KEY);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// [Alur 12] Hapus sesi dan alihkan ke login saat token tidak valid atau dihapus
export function handleExpiredSession(
  message = 'Sesi Anda telah berakhir atau token tidak valid. Silakan login kembali.'
) {
  clearSession();
  setAuthNotice(message, 'error');

  if (!window.location.pathname.endsWith('login.html')) {
    window.location.replace('./login.html');
  }
}

export async function apiFetch(endpoint, options = {}) {
  const { auth = true, skipAuthRedirect = false, headers: customHeaders = {}, body, ...rest } = options;
  const normalized = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalized}`;

  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  // [Alur 2, 12, 14] Lampirkan Bearer token otomatis pada setiap request protected
  if (auth) {
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (!isFormData && body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(url, {
      ...rest,
      headers,
      body,
    });
  } catch {
    throw new ApiError(
      0,
      'Tidak dapat terhubung ke server API. Pastikan backend Laravel berjalan dan CORS sudah aktif.'
    );
  }

  let data = {};
  try {
    const text = await response.text();
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  // [Alur 12, 14] Tangkap respons 401 global lalu alihkan ke login
  if (response.status === 401 && !skipAuthRedirect) {
    handleExpiredSession('Sesi Anda telah berakhir. Silakan login kembali.');
    throw new ApiError(401, data?.message || 'Unauthenticated.', data?.errors || null, data);
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.message || 'Permintaan gagal diproses.',
      data?.errors || null,
      data
    );
  }

  return data;
}

// [Alur 13, 14] Panggil POST /auth/logout untuk blacklist token lalu bersihkan localStorage
export async function logoutSession() {
  try {
    if (getToken()) {
      await apiFetch('/auth/logout', {
        method: 'POST',
        skipAuthRedirect: true,
      });
    }
  } catch {
    // Tetap bersihkan token lokal walaupun request logout ke server gagal
  } finally {
    clearSession();
  }
}

// [Alur 4, 14] Route guard halaman Creator Studio khusus role creator
export function requireCreatorAccess() {
  if (!getToken()) {
    setAuthNotice('Silakan login terlebih dahulu untuk membuka Creator Studio.', 'warning');
    window.location.replace('./login.html');
    return false;
  }

  if (getUserRole() !== 'creator') {
    setAuthNotice(
      'Akses ditolak. Halaman Creator Studio hanya dapat diakses oleh akun dengan role creator.',
      'error'
    );
    window.location.replace('./login.html');
    return false;
  }

  return true;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function clearFieldErrors(formEl) {
  if (!formEl) return;

  formEl.querySelectorAll('.is-invalid').forEach((el) => {
    el.classList.remove('is-invalid');
    el.setAttribute('aria-invalid', 'false');
  });

  formEl.querySelectorAll('[data-error-for]').forEach((el) => {
    el.textContent = '';
    el.classList.add('hidden');
  });
}

// [Alur 7] Petakan error validasi 422 dari Laravel ke masing-masing field form
export function displayFieldErrors(formEl, errors) {
  if (!formEl || !errors || typeof errors !== 'object') return;

  Object.entries(errors).forEach(([field, messages]) => {
    const message = Array.isArray(messages) ? messages[0] : String(messages || '');
    const input = formEl.querySelector(`[name="${field}"]`);
    if (input) {
      input.classList.add('is-invalid');
      input.setAttribute('aria-invalid', 'true');
    }

    const errorEl = formEl.querySelector(`[data-error-for="${field}"]`);
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    }
  });
}

export function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  const variant =
    type === 'error' ? 'toast--error' : type === 'info' ? 'toast--info' : 'toast--success';
  toast.className = `toast ${variant}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const dot = document.createElement('span');
  dot.className = 'toast-dot';
  dot.setAttribute('aria-hidden', 'true');

  const text = document.createElement('span');
  text.textContent = String(message ?? '');

  toast.appendChild(dot);
  toast.appendChild(text);
  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add('is-visible');
  });

  setTimeout(() => {
    toast.classList.remove('is-visible');
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

export function initThemeToggle() {
  const rootHtml = document.documentElement;
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  const savedTheme = (() => {
    try {
      return localStorage.getItem('flipplay-theme');
    } catch {
      return null;
    }
  })();

  const applyTheme = (isDark) => {
    rootHtml.classList.toggle('dark', isDark);
    if (themeColorMeta) {
      themeColorMeta.content = isDark ? '#101319' : '#f4f0e6';
    }
  };

  applyTheme(savedTheme === 'dark');

  const toggleBtn = document.getElementById('themeToggle');
  if (!toggleBtn || toggleBtn.dataset.boundTheme === 'true') return;

  toggleBtn.dataset.boundTheme = 'true';
  toggleBtn.addEventListener('click', () => {
    const isDark = !rootHtml.classList.contains('dark');
    applyTheme(isDark);
    try {
      localStorage.setItem('flipplay-theme', isDark ? 'dark' : 'light');
    } catch {
      // Abaikan jika browser membatasi akses localStorage
    }
    showToast(isDark ? 'Mode gelap aktif' : 'Mode terang aktif', 'info');
  });
}

window.FlipPlayApi = {
  API_BASE_URL,
  apiFetch,
  getToken,
  getUserRole,
  getStoredUser,
  saveSession,
  clearSession,
  logoutSession,
  requireCreatorAccess,
};
