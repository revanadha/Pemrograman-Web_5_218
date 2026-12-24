import {
  apiFetch,
  clearFieldErrors,
  displayFieldErrors,
  escapeHtml,
  getStoredUser,
  initThemeToggle,
  logoutSession,
  requireCreatorAccess,
  setAuthNotice,
  showToast,
} from './api.js';

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  // [Alur 4] Validasi route guard khusus role creator
  if (!requireCreatorAccess()) return;

  const user = getStoredUser();
  const studioUserName = document.getElementById('studioUserName');
  const studioUserRole = document.getElementById('studioUserRole');
  const btnLogout = document.getElementById('btnLogout');

  if (studioUserName && user) {
    studioUserName.textContent = user.name || user.email || 'Creator';
  }
  if (studioUserRole && user?.role) {
    studioUserRole.textContent = user.role;
  }

  // Elemen alert & daftar
  const studioAlert = document.getElementById('studioAlert');
  const studioCountText = document.getElementById('studioCountText');
  const studioSearchInput = document.getElementById('studioSearchInput');
  const studioTypeFilter = document.getElementById('studioTypeFilter');
  const btnReloadStudio = document.getElementById('btnReloadStudio');
  const studioLoadingState = document.getElementById('studioLoadingState');
  const studioErrorState = document.getElementById('studioErrorState');
  const studioErrorMessage = document.getElementById('studioErrorMessage');
  const studioRetryBtn = document.getElementById('studioRetryBtn');
  const studioEmptyState = document.getElementById('studioEmptyState');
  const studioTableWrap = document.getElementById('studioTableWrap');
  const studioTableBody = document.getElementById('studioTableBody');

  // Elemen form CRUD & upload
  const mediaForm = document.getElementById('mediaForm');
  const formModeTitle = document.getElementById('formModeTitle');
  const formModeBadge = document.getElementById('formModeBadge');
  const mediaFormError = document.getElementById('mediaFormError');
  const mediaTitle = document.getElementById('mediaTitle');
  const mediaType = document.getElementById('mediaType');
  const mediaStatus = document.getElementById('mediaStatus');
  const mediaGenre = document.getElementById('mediaGenre');
  const mediaRating = document.getElementById('mediaRating');
  const mediaReleaseYear = document.getElementById('mediaReleaseYear');
  const mediaCreator = document.getElementById('mediaCreator');
  const mediaTotalUnits = document.getElementById('mediaTotalUnits');
  const mediaThumbnail = document.getElementById('mediaThumbnail');
  const thumbPreviewBox = document.getElementById('thumbPreviewBox');
  const thumbPreviewImg = document.getElementById('thumbPreviewImg');
  const thumbPreviewPlaceholder = document.getElementById('thumbPreviewPlaceholder');
  const btnSubmitMedia = document.getElementById('btnSubmitMedia');
  const mediaSubmitSpinner = document.getElementById('mediaSubmitSpinner');
  const mediaSubmitText = document.getElementById('mediaSubmitText');
  const btnCancelEdit = document.getElementById('btnCancelEdit');

  let mediaItems = [];
  let editingId = null;
  let activePreviewObjectUrl = null;
  let searchTimer = null;

  function showGlobalAlert(message, type = 'error') {
    if (!studioAlert) return;
    studioAlert.className = `alert-banner alert-banner--${type} mb-6`;
    studioAlert.textContent = message;
  }

  function hideGlobalAlert() {
    if (!studioAlert) return;
    studioAlert.textContent = '';
    studioAlert.classList.add('hidden');
  }

  function showFormError(message) {
    if (!mediaFormError) return;
    mediaFormError.textContent = message;
    mediaFormError.classList.remove('hidden');
  }

  function hideFormError() {
    if (!mediaFormError) return;
    mediaFormError.textContent = '';
    mediaFormError.classList.add('hidden');
  }

  function revokePreviewUrl() {
    if (activePreviewObjectUrl) {
      URL.revokeObjectURL(activePreviewObjectUrl);
      activePreviewObjectUrl = null;
    }
  }

  function setThumbnailPreview(src, label = 'Belum ada gambar dipilih') {
    if (!thumbPreviewBox || !thumbPreviewImg || !thumbPreviewPlaceholder) return;

    if (src) {
      thumbPreviewImg.src = src;
      thumbPreviewImg.classList.remove('hidden');
      thumbPreviewPlaceholder.classList.add('hidden');
      thumbPreviewBox.classList.add('has-image');
    } else {
      thumbPreviewImg.removeAttribute('src');
      thumbPreviewImg.classList.add('hidden');
      thumbPreviewPlaceholder.textContent = label;
      thumbPreviewPlaceholder.classList.remove('hidden');
      thumbPreviewBox.classList.remove('has-image');
    }
  }

  function resetFormMode() {
    editingId = null;
    mediaForm?.reset();
    clearFieldErrors(mediaForm);
    hideFormError();
    revokePreviewUrl();
    setThumbnailPreview('');

    if (formModeTitle) formModeTitle.textContent = 'Tambah konten baru';
    if (formModeBadge) {
      formModeBadge.textContent = 'POST';
      formModeBadge.className = 'tag tag--accent';
    }
    if (mediaSubmitText) mediaSubmitText.textContent = 'Simpan konten';
    btnCancelEdit?.classList.add('hidden');
  }

  // [Alur 11] Isi form dengan data terpilih untuk mode edit (PATCH)
  function startEdit(item) {
    editingId = Number(item.id);
    clearFieldErrors(mediaForm);
    hideFormError();
    revokePreviewUrl();

    if (mediaTitle) mediaTitle.value = item.title || '';
    if (mediaType) mediaType.value = item.type || 'anime';
    if (mediaStatus) mediaStatus.value = item.status || 'Ongoing';
    if (mediaGenre) mediaGenre.value = item.genre || '';
    if (mediaRating) mediaRating.value = item.rating ?? '';
    if (mediaReleaseYear) mediaReleaseYear.value = item.release_year ?? '';
    if (mediaCreator) mediaCreator.value = item.creator || '';
    if (mediaTotalUnits) mediaTotalUnits.value = item.total_units ?? '';
    if (mediaThumbnail) mediaThumbnail.value = '';

    setThumbnailPreview(item.thumbnail_url || '', 'Belum ada cover terunggah');

    if (formModeTitle) formModeTitle.textContent = `Edit: ${item.title}`;
    if (formModeBadge) {
      formModeBadge.textContent = 'PATCH';
      formModeBadge.className = 'tag tag--teal';
    }
    if (mediaSubmitText) mediaSubmitText.textContent = 'Perbarui konten';
    btnCancelEdit?.classList.remove('hidden');

    mediaForm?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    mediaTitle?.focus();
  }

  function renderStudioTable(items) {
    if (!studioTableBody || !studioTableWrap) return;

    if (!Array.isArray(items) || items.length === 0) {
      studioTableBody.innerHTML = '';
      studioTableWrap.classList.add('hidden');
      studioEmptyState?.classList.remove('hidden');
      return;
    }

    studioEmptyState?.classList.add('hidden');
    studioTableWrap.classList.remove('hidden');

    studioTableBody.innerHTML = items
      .map((item) => {
        const id = Number(item.id);
        const title = escapeHtml(item.title);
        const creator = escapeHtml(item.creator || '-');
        const genre = escapeHtml(item.genre || '-');
        const year = escapeHtml(item.release_year || '-');
        const status = escapeHtml(item.status || 'Ongoing');
        const rating = Number(item.rating || 0).toFixed(1);
        const isManga = String(item.type || '').toLowerCase() === 'manga';
        const typeLabel = isManga ? 'Manga' : 'Anime';
        const typeClass = isManga ? 'tag tag--teal' : 'tag tag--accent';
        const unitLabel = isManga ? `${Number(item.total_units || 0)} bab` : `${Number(item.total_units || 0)} ep`;
        // [Alur 10] Tampilkan thumbnail dan tautan buka URL publik dari API
        const safeThumbUrl = item.thumbnail_url ? escapeHtml(item.thumbnail_url) : '';

        const coverCell = safeThumbUrl
          ? `
            <div class="space-y-1">
              <img src="${safeThumbUrl}" alt="Cover ${title}" class="studio-row-thumb" width="52" height="68" loading="lazy"
                onerror="this.src='./images/starlight-horizon.jpg'">
              <a href="${safeThumbUrl}" target="_blank" rel="noopener noreferrer" class="link-underline text-[11px] block">Buka file</a>
            </div>
          `
          : `<span class="text-xs" style="color: var(--muted)">Tanpa cover</span>`;

        return `
          <tr data-media-id="${id}">
            <td>${coverCell}</td>
            <td>
              <p class="font-bold" style="color: var(--ink)">${title}</p>
              <p class="text-xs" style="color: var(--ink-2)">${creator} &middot; ${year}</p>
              <p class="text-xs mt-0.5" style="color: var(--muted)">${genre}</p>
            </td>
            <td>
              <div class="flex flex-wrap gap-1.5 mb-1">
                <span class="${typeClass}">${typeLabel}</span>
                <span class="tag tag--outline">${status}</span>
              </div>
              <p class="text-xs font-semibold" style="color: var(--ink-2)">Skor ${rating} &middot; ${unitLabel}</p>
            </td>
            <td>
              <div class="flex flex-wrap gap-2">
                <button type="button" class="btn-edit-media btn btn-secondary btn-sm" data-media-id="${id}">Edit</button>
                <button type="button" class="btn-delete-media btn btn-danger btn-sm" data-media-id="${id}">Hapus</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    studioTableBody.querySelectorAll('.btn-edit-media').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mediaId = Number(btn.getAttribute('data-media-id'));
        const item = mediaItems.find((i) => Number(i.id) === mediaId);
        if (item) startEdit(item);
      });
    });

    studioTableBody.querySelectorAll('.btn-delete-media').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mediaId = Number(btn.getAttribute('data-media-id'));
        const item = mediaItems.find((i) => Number(i.id) === mediaId);
        if (item) deleteMedia(item, btn);
      });
    });
  }

  async function loadStudioMedia() {
    studioLoadingState?.classList.remove('hidden');
    studioErrorState?.classList.add('hidden');
    studioEmptyState?.classList.add('hidden');
    studioTableWrap?.classList.add('hidden');
    if (btnReloadStudio) btnReloadStudio.disabled = true;

    const params = new URLSearchParams();
    const search = studioSearchInput?.value.trim() || '';
    const type = studioTypeFilter?.value || 'all';
    if (search) params.set('search', search);
    if (type !== 'all') params.set('type', type);
    const endpoint = params.toString() ? `/creator/media?${params.toString()}` : '/creator/media';

    try {
      const res = await apiFetch(endpoint);
      mediaItems = Array.isArray(res?.data) ? res.data : [];
      if (studioCountText) {
        studioCountText.textContent = `${mediaItems.length} konten terdaftar di Creator Studio.`;
      }
      hideGlobalAlert();
      renderStudioTable(mediaItems);
    } catch (err) {
      if (err.status === 401) return;

      const msg =
        err.status === 403
          ? 'Akses ditolak (403). Hanya akun dengan role creator yang dapat mengelola Creator Studio.'
          : err.message || 'Gagal memuat data Creator Studio.';

      showGlobalAlert(msg, 'error');
      if (studioErrorMessage) studioErrorMessage.textContent = msg;
      studioErrorState?.classList.remove('hidden');
      if (studioCountText) studioCountText.textContent = 'Gagal memuat data.';
    } finally {
      studioLoadingState?.classList.add('hidden');
      if (btnReloadStudio) btnReloadStudio.disabled = false;
    }
  }

  // [Alur 11] Hapus konten (DELETE) setelah konfirmasi pengguna
  async function deleteMedia(item, btnEl) {
    const confirmed = window.confirm(`Hapus konten "${item.title}" dari katalog FlipPlay?`);
    if (!confirmed) return;

    const originalText = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.textContent = 'Menghapus...';

    try {
      await apiFetch(`/creator/media/${item.id}`, { method: 'DELETE' });
      if (editingId === Number(item.id)) {
        resetFormMode();
      }
      showToast(`Konten "${item.title}" berhasil dihapus.`, 'success');
      await loadStudioMedia();
    } catch (err) {
      if (err.status === 401) return;
      const msg =
        err.status === 403
          ? 'Akses ditolak (403). Anda tidak berhak menghapus konten ini.'
          : err.message || 'Gagal menghapus konten.';
      showGlobalAlert(msg, 'error');
      showToast(msg, 'error');
    } finally {
      btnEl.disabled = false;
      btnEl.textContent = originalText;
    }
  }

  mediaThumbnail?.addEventListener('change', () => {
    revokePreviewUrl();
    const file = mediaThumbnail.files?.[0];
    if (file) {
      activePreviewObjectUrl = URL.createObjectURL(file);
      setThumbnailPreview(activePreviewObjectUrl);
    } else if (editingId) {
      const current = mediaItems.find((i) => Number(i.id) === editingId);
      setThumbnailPreview(current?.thumbnail_url || '', 'Belum ada cover terunggah');
    } else {
      setThumbnailPreview('');
    }
  });

  mediaForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFieldErrors(mediaForm);
    hideFormError();
    hideGlobalAlert();

    // [Alur 7, 8, 11] Susun payload FormData untuk tambah/ubah konten beserta file cover
    const formData = new FormData();
    formData.append('title', mediaTitle.value.trim());
    formData.append('type', mediaType.value);
    formData.append('status', mediaStatus.value);
    formData.append('genre', mediaGenre.value.trim());
    formData.append('rating', mediaRating.value.trim());
    formData.append('release_year', mediaReleaseYear.value.trim());
    formData.append('creator', mediaCreator.value.trim());
    formData.append('total_units', mediaTotalUnits.value.trim());

    const file = mediaThumbnail.files?.[0];
    // [Alur 8] Lampirkan file gambar ke FormData tanpa set Content-Type manual
    if (file) {
      formData.append('thumbnail', file);
    }

    const isUpdate = Boolean(editingId);
    const endpoint = isUpdate ? `/creator/media/${editingId}` : '/creator/media';
    // [Alur 11] Method spoofing _method=PATCH agar PHP mem-parsing FormData saat update
    if (isUpdate) {
      formData.append('_method', 'PATCH');
    }

    btnSubmitMedia.disabled = true;
    mediaSubmitSpinner?.classList.remove('hidden');
    if (mediaSubmitText) {
      mediaSubmitText.textContent = isUpdate ? 'Memperbarui...' : 'Menyimpan...';
    }

    try {
      const result = await apiFetch(endpoint, {
        method: 'POST',
        body: formData,
      });

      const savedTitle = result?.data?.title || 'konten';
      showToast(
        isUpdate
          ? `Konten "${savedTitle}" berhasil diperbarui.`
          : `Konten "${savedTitle}" berhasil ditambahkan.`,
        'success'
      );

      resetFormMode();
      await loadStudioMedia();
    } catch (err) {
      if (err.status === 401) return;

      if (err.status === 422 && err.errors) {
        // [Alur 7] Tampilkan pesan error validasi 422 per field di form
        displayFieldErrors(mediaForm, err.errors);
      }

      const msg =
        err.status === 403
          ? 'Akses ditolak (403). Hanya role creator yang diizinkan menyimpan konten.'
          : err.message || 'Gagal menyimpan konten.';
      showFormError(msg);
      showToast(msg, 'error');
    } finally {
      btnSubmitMedia.disabled = false;
      mediaSubmitSpinner?.classList.add('hidden');
      if (mediaSubmitText) {
        mediaSubmitText.textContent = editingId ? 'Perbarui konten' : 'Simpan konten';
      }
    }
  });

  btnCancelEdit?.addEventListener('click', resetFormMode);
  btnReloadStudio?.addEventListener('click', loadStudioMedia);
  studioRetryBtn?.addEventListener('click', loadStudioMedia);
  studioTypeFilter?.addEventListener('change', loadStudioMedia);
  studioSearchInput?.addEventListener('input', () => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(loadStudioMedia, 280);
  });

  btnLogout?.addEventListener('click', async () => {
    btnLogout.disabled = true;
    btnLogout.textContent = 'Keluar...';
    await logoutSession();
    setAuthNotice('Anda telah berhasil keluar dari Creator Studio.', 'info');
    window.location.replace('./login.html');
  });

  loadStudioMedia();
});
