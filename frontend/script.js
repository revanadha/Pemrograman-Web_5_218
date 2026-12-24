import {
  apiFetch,
  escapeHtml,
  getStoredUser,
  getToken,
  getUserRole,
  initThemeToggle,
  isAuthenticated,
  logoutSession,
  saveSession,
  setAuthNotice,
  showToast,
} from './js/api.js';

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  // State autentikasi & katalog API
  let activeUser = getStoredUser();
  let catalogItemsData = [];
  let userCollectionItems = [];
  let userCollectionIds = new Set();
  let activeCatalogFilter = 'all';
  let activeCatalogSearch = '';
  let activeModalMedia = null;
  let searchTimer = null;

  // Elemen navbar auth & role
  const navCreatorItem = document.getElementById('navCreatorItem');
  const mobileCreatorLink = document.getElementById('mobileCreatorLink');
  const navGuestActions = document.getElementById('navGuestActions');
  const navUserActions = document.getElementById('navUserActions');
  const navUserName = document.getElementById('navUserName');
  const navUserRole = document.getElementById('navUserRole');
  const btnLogout = document.getElementById('btnLogout');

  const mobileGuestActions = document.getElementById('mobileGuestActions');
  const mobileUserActions = document.getElementById('mobileUserActions');
  const mobileUserName = document.getElementById('mobileUserName');
  const mobileUserRole = document.getElementById('mobileUserRole');
  const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');

  // Elemen koleksi pribadi
  const myCollectionBar = document.getElementById('myCollectionBar');
  const myCollectionCount = document.getElementById('myCollectionCount');
  const myCollectionList = document.getElementById('myCollectionList');
  const btnCheckSessionCollection = document.getElementById('btnCheckSessionCollection');
  const collectionRefreshSpinner = document.getElementById('collectionRefreshSpinner');
  const collectionRefreshText = document.getElementById('collectionRefreshText');

  // Elemen katalog
  const catalogCarousel = document.getElementById('catalogCarousel');
  const catalogLoadingState = document.getElementById('catalogLoadingState');
  const catalogErrorState = document.getElementById('catalogErrorState');
  const catalogErrorMessage = document.getElementById('catalogErrorMessage');
  const catalogEmptyState = document.getElementById('catalogEmptyState');
  const catalogCountLabel = document.getElementById('catalogCountLabel');
  const catalogSearchInput = document.getElementById('catalogSearchInput');
  const catalogRefreshBtn = document.getElementById('catalogRefreshBtn');
  const catalogRetryBtn = document.getElementById('catalogRetryBtn');
  const catalogResetBtn = document.getElementById('catalogResetBtn');
  const filterButtons = document.querySelectorAll('.filter-btn');

  // Helper poster: utamakan thumbnail_url dari API Laravel, lalu fallback poster lokal
  function resolveMediaPoster(item) {
    // [Alur 9, 10] Tampilkan gambar dari URL publik API jika sudah diunggah
    if (item?.thumbnail_url) {
      return item.thumbnail_url;
    }

    const title = String(item?.title || '').toLowerCase();
    if (title.includes('starlight') || title.includes('horizon')) return './images/starlight-horizon.jpg';
    if (title.includes('blade') || title.includes('northern')) return './images/blade-northern-wind.jpg';
    if (title.includes('cyber') || title.includes('symphony')) return './images/cyber-symphony.jpg';
    if (title.includes('alchemist') || title.includes('white moon')) return './images/alchemist-white-moon.jpg';
    if (title.includes('frieren')) return './images/frieren.jpg';
    if (title.includes('chainsaw')) return './images/chainsaw-man.jpg';
    return './images/starlight-horizon.jpg';
  }

  function renderAuthNavbar() {
    const loggedIn = isAuthenticated() && Boolean(activeUser);
    const role = loggedIn ? (activeUser.role || getUserRole() || 'user') : '';
    const isCreator = loggedIn && role === 'creator';

    // [Alur 3, 6] Menu Creator Studio disembunyikan untuk user dan tampil hanya untuk creator
    if (navCreatorItem) navCreatorItem.classList.toggle('hidden', !isCreator);
    if (mobileCreatorLink) mobileCreatorLink.classList.toggle('hidden', !isCreator);

    if (navGuestActions) {
      navGuestActions.classList.toggle('hidden', loggedIn);
      navGuestActions.classList.toggle('sm:flex', !loggedIn);
    }
    if (navUserActions) navUserActions.classList.toggle('hidden', !loggedIn);

    if (mobileGuestActions) mobileGuestActions.classList.toggle('hidden', loggedIn);
    if (mobileUserActions) mobileUserActions.classList.toggle('hidden', !loggedIn);

    if (myCollectionBar) myCollectionBar.classList.toggle('hidden', !loggedIn);

    if (loggedIn) {
      const displayName = activeUser.name || activeUser.email || 'Pengguna';
      const roleClass = isCreator ? 'role-pill role-pill--creator' : 'role-pill role-pill--user';

      if (navUserName) navUserName.textContent = displayName;
      if (navUserRole) {
        navUserRole.textContent = role;
        navUserRole.className = roleClass;
      }
      if (mobileUserName) mobileUserName.textContent = displayName;
      if (mobileUserRole) {
        mobileUserRole.textContent = role;
        mobileUserRole.className = roleClass;
      }
    }
  }

  function renderMyCollectionBar() {
    if (!myCollectionBar || !myCollectionCount || !myCollectionList) return;

    if (!activeUser) {
      myCollectionList.innerHTML = '';
      myCollectionCount.textContent = '';
      return;
    }

    myCollectionCount.textContent = `${userCollectionItems.length} judul tersimpan di koleksi ${activeUser.name || 'Anda'}.`;

    if (userCollectionItems.length === 0) {
      myCollectionList.innerHTML = `<p class="text-xs" style="grid-column: 1 / -1; color: var(--muted)">Belum ada media di koleksi pribadi Anda. Klik tombol + Koleksi pada kartu katalog di atas.</p>`;
      return;
    }

    myCollectionList.innerHTML = userCollectionItems
      .map((item) => {
        const id = Number(item.id);
        const title = escapeHtml(item.title);
        const isManga = String(item.type || '').toLowerCase() === 'manga';
        const typeLabel = isManga ? 'Manga' : 'Anime';
        const typeClass = isManga ? 'tag tag--teal' : 'tag tag--accent';
        const rating = Number(item.rating || 0).toFixed(1);
        const poster = escapeHtml(resolveMediaPoster(item));

        return `
          <article class="collection-item-card" data-media-id="${id}">
            <img src="${poster}" alt="Cover ${title}" class="collection-item-thumb" width="58" height="80" loading="lazy"
              onerror="this.src='./images/starlight-horizon.jpg'">
            <div class="collection-item-body">
              <div class="space-y-1.5">
                <h4 class="collection-item-title" title="${title}">${title}</h4>
                <div class="collection-item-meta">
                  <span class="${typeClass}">${typeLabel}</span>
                  <span>Skor ${rating}</span>
                </div>
              </div>
              <div class="collection-item-actions">
                <button type="button" class="btn-collection-detail btn btn-secondary btn-sm" data-media-id="${id}">Detail</button>
                <button type="button" class="btn-remove-chip btn btn-danger btn-sm" data-media-id="${id}" aria-label="Hapus ${title} dari koleksi">Hapus</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    myCollectionList.querySelectorAll('.btn-collection-detail').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mediaId = Number(btn.getAttribute('data-media-id'));
        const item = userCollectionItems.find((i) => Number(i.id) === mediaId);
        if (item) openModalWithApiData(item);
      });
    });

    myCollectionList.querySelectorAll('.btn-remove-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mediaId = Number(btn.getAttribute('data-media-id'));
        if (mediaId) toggleCollection(mediaId, btn);
      });
    });
  }

  async function syncSessionAndCollection() {
    if (!isAuthenticated()) {
      activeUser = null;
      userCollectionItems = [];
      userCollectionIds = new Set();
      renderAuthNavbar();
      return;
    }

    try {
      const meRes = await apiFetch('/auth/me');
      activeUser = meRes.data || activeUser;
      if (activeUser) {
        saveSession(getToken(), activeUser);
      }
      renderAuthNavbar();
      await loadUserCollection();
    } catch (err) {
      if (err.status !== 401) {
        showToast(err.message || 'Gagal memeriksa sesi pengguna.', 'error');
      }
    }
  }

  async function loadUserCollection(showFeedback = false) {
    if (!activeUser?.id) return;

    if (btnCheckSessionCollection && showFeedback) {
      btnCheckSessionCollection.disabled = true;
      collectionRefreshSpinner?.classList.remove('hidden');
      if (collectionRefreshText) collectionRefreshText.textContent = 'Memuat...';
    }

    try {
      // [Alur 12, 14] Request ke protected route koleksi (tanpa token dibalas 401)
      const res = await apiFetch(`/users/${activeUser.id}/collection`);
      const collection = Array.isArray(res?.data?.collection) ? res.data.collection : [];
      userCollectionItems = collection;
      userCollectionIds = new Set(collection.map((item) => Number(item.id)));
      renderMyCollectionBar();
      renderCarousel(catalogItemsData);
      syncHeroMyListButton();
      if (activeModalMedia) updateModalCollectionButton(activeModalMedia.id);

      if (showFeedback) {
        showToast('Koleksi pribadi berhasil diperbarui.', 'success');
      }
    } catch (err) {
      if (err.status === 401) return;
      showToast(err.message || 'Gagal memuat koleksi pribadi.', 'error');
    } finally {
      if (btnCheckSessionCollection && showFeedback) {
        btnCheckSessionCollection.disabled = false;
        collectionRefreshSpinner?.classList.add('hidden');
        if (collectionRefreshText) collectionRefreshText.textContent = 'Refresh koleksi';
      }
    }
  }

  async function performLogout(triggerBtn) {
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = 'Keluar...';
    }

    // [Alur 13] Logout ke server dan hapus sesi lokal
    await logoutSession();
    activeUser = null;
    userCollectionItems = [];
    userCollectionIds = new Set();
    renderAuthNavbar();
    renderMyCollectionBar();
    renderCarousel(catalogItemsData);
    syncHeroMyListButton();
    if (activeModalMedia) updateModalCollectionButton(activeModalMedia.id);

    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.textContent = 'Keluar';
    }

    showToast('Logout berhasil. Token sesi telah dihentikan.', 'info');
  }

  if (btnLogout) btnLogout.addEventListener('click', () => performLogout(btnLogout));
  if (mobileLogoutBtn) mobileLogoutBtn.addEventListener('click', () => performLogout(mobileLogoutBtn));
  if (btnCheckSessionCollection) {
    btnCheckSessionCollection.addEventListener('click', () => loadUserCollection(true));
  }

  // Mobile navigation menu toggle
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  const hamburgerIcon = document.getElementById('hamburgerIcon');
  const closeIcon = document.getElementById('closeIcon');
  const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');

  function toggleMobileMenu(isOpen) {
    if (!mobileMenu || !mobileMenuBtn) return;
    const willOpen = typeof isOpen === 'boolean' ? isOpen : mobileMenu.classList.contains('hidden');
    mobileMenu.classList.toggle('hidden', !willOpen);
    hamburgerIcon?.classList.toggle('hidden', willOpen);
    closeIcon?.classList.toggle('hidden', !willOpen);
    mobileMenuBtn.setAttribute('aria-expanded', String(willOpen));
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => toggleMobileMenu());
  }
  mobileNavLinks.forEach((link) => {
    link.addEventListener('click', () => toggleMobileMenu(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileMenu && !mobileMenu.classList.contains('hidden')) {
      toggleMobileMenu(false);
      mobileMenuBtn?.focus();
    }
  });

  // Hero CTAs
  const btnHeroPlay = document.getElementById('btnHeroPlay');
  const btnHeroMyList = document.getElementById('btnHeroMyList');
  const heroListIcon = document.getElementById('heroListIcon');
  const heroListText = document.getElementById('heroListText');
  let isInMyList = false;

  if (btnHeroPlay) {
    btnHeroPlay.addEventListener('click', () => {
      const item = catalogItemsData.find((i) => String(i.title || '').toLowerCase().includes('starlight')) || catalogItemsData[0];
      if (item) {
        openModalWithApiData(item);
      } else {
        showToast('Katalog sedang dimuat. Silakan coba sesaat lagi.', 'info');
      }
    });
  }

  function syncHeroMyListButton() {
    if (!btnHeroMyList) return;
    const starlight = catalogItemsData.find((i) => String(i.title || '').toLowerCase().includes('starlight')) || catalogItemsData[0];
    const saved = Boolean(activeUser && starlight && userCollectionIds.has(Number(starlight.id)));
    btnHeroMyList.setAttribute('aria-pressed', String(saved));
    btnHeroMyList.classList.toggle('is-saved', saved);
    if (heroListIcon) heroListIcon.textContent = saved ? '✓' : '+';
    if (heroListText) heroListText.textContent = saved ? 'Tersimpan' : 'Daftar saya';
  }

  if (btnHeroMyList) {
    btnHeroMyList.addEventListener('click', async () => {
      const starlight = catalogItemsData.find((i) => String(i.title || '').toLowerCase().includes('starlight')) || catalogItemsData[0];
      if (activeUser && starlight) {
        await toggleCollection(Number(starlight.id), btnHeroMyList);
        syncHeroMyListButton();
        return;
      }

      isInMyList = !isInMyList;
      btnHeroMyList.setAttribute('aria-pressed', String(isInMyList));
      btnHeroMyList.classList.toggle('is-saved', isInMyList);
      if (heroListIcon) heroListIcon.textContent = isInMyList ? '✓' : '+';
      if (heroListText) heroListText.textContent = isInMyList ? 'Tersimpan' : 'Daftar saya';
      showToast(isInMyList ? 'Login untuk menyimpan ke koleksi permanen Anda.' : 'Dihapus dari daftar sementara.', 'info');
    });
  }

  // Hero player preview switcher
  const heroTabVideo = document.getElementById('heroTabVideo');
  const heroTabReader = document.getElementById('heroTabReader');
  const heroVideoView = document.getElementById('heroVideoView');
  const heroReaderView = document.getElementById('heroReaderView');
  const triggerSwitchToReader = document.getElementById('triggerSwitchToReader');
  const triggerSwitchToVideo = document.getElementById('triggerSwitchToVideo');

  function switchToVideoMode() {
    heroTabVideo?.setAttribute('aria-selected', 'true');
    heroTabReader?.setAttribute('aria-selected', 'false');
    heroVideoView?.classList.remove('hidden');
    heroReaderView?.classList.add('hidden');
  }

  function switchToReaderMode() {
    heroTabReader?.setAttribute('aria-selected', 'true');
    heroTabVideo?.setAttribute('aria-selected', 'false');
    heroReaderView?.classList.remove('hidden');
    heroVideoView?.classList.add('hidden');
  }

  heroTabVideo?.addEventListener('click', switchToVideoMode);
  heroTabReader?.addEventListener('click', switchToReaderMode);
  triggerSwitchToReader?.addEventListener('click', switchToReaderMode);
  triggerSwitchToVideo?.addEventListener('click', switchToVideoMode);

  // Content detail modal setup
  const contentModal = document.getElementById('contentModal');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const btnCloseModalBottom = document.getElementById('btnCloseModalBottom');
  const btnModalPlay = document.getElementById('btnModalPlay');
  const btnModalCollection = document.getElementById('btnModalCollection');

  const modalThumb = document.getElementById('modalThumb');
  const modalTitle = document.getElementById('modalTitle');
  const modalTypeBadge = document.getElementById('modalTypeBadge');
  const modalGenre = document.getElementById('modalGenre');
  const modalDesc = document.getElementById('modalDesc');
  const modalRating = document.getElementById('modalRating');
  const modalCreator = document.getElementById('modalCreator');
  const modalYear = document.getElementById('modalYear');
  const modalStatus = document.getElementById('modalStatus');
  const modalFormat = document.getElementById('modalFormat');

  function updateModalCollectionButton(mediaId) {
    if (!btnModalCollection) return;
    const saved = userCollectionIds.has(Number(mediaId));
    btnModalCollection.textContent = saved ? 'Hapus dari koleksi' : 'Simpan ke koleksi';
    btnModalCollection.classList.toggle('is-saved', saved);
  }

  async function openModalWithApiData(item) {
    activeModalMedia = item;
    const isManga = String(item.type || '').toLowerCase() === 'manga';
    const unitLabel = isManga ? `${item.total_units || 0} bab` : `${item.total_units || 0} episode`;
    const posterSrc = resolveMediaPoster(item);

    if (modalThumb) {
      modalThumb.src = posterSrc;
      modalThumb.alt = `Cover ${item.title || 'media'}`;
      modalThumb.onerror = () => {
        modalThumb.src = './images/starlight-horizon.jpg';
      };
    }

    if (modalTitle) modalTitle.textContent = item.title || 'Tanpa judul';
    if (modalTypeBadge) {
      modalTypeBadge.textContent = isManga ? 'Manga' : 'Anime';
      modalTypeBadge.className = isManga ? 'tag tag--teal mb-2' : 'tag tag--accent mb-2';
    }
    if (modalGenre) modalGenre.textContent = `Genre: ${item.genre || 'Umum'}`;
    if (modalDesc) {
      modalDesc.textContent = `${item.title} adalah konten ${isManga ? 'manga' : 'anime'} rilisan ${item.release_year || '-'} oleh ${item.creator || 'kreator FlipPlay'} dengan status ${item.status || 'Ongoing'}.`;
    }
    if (modalRating) modalRating.textContent = `${Number(item.rating || 0).toFixed(1)} / 10`;
    if (modalCreator) modalCreator.textContent = item.creator || '-';
    if (modalYear) modalYear.textContent = String(item.release_year || '-');
    if (modalStatus) modalStatus.textContent = item.status || '-';
    if (modalFormat) modalFormat.textContent = unitLabel;

    if (btnModalPlay) {
      btnModalPlay.textContent = isManga ? 'Buka e-reader' : 'Putar video';
    }

    updateModalCollectionButton(item.id);
    contentModal?.showModal();

    // Ambil detail terbaru dari API (beserta info collected_by)
    if (item.id && typeof item.id === 'number') {
      try {
        const detail = await apiFetch(`/media/${item.id}`, { auth: false });
        if (detail?.data && activeModalMedia?.id === item.id) {
          const fresh = detail.data;
          const count = Array.isArray(fresh.collected_by) ? fresh.collected_by.length : 0;
          if (modalDesc) {
            modalDesc.textContent = `${fresh.title} (${fresh.type}) oleh ${fresh.creator}. Saat ini dikoleksi oleh ${count} pengguna FlipPlay.`;
          }
          if (modalThumb && fresh.thumbnail_url) {
            modalThumb.src = fresh.thumbnail_url;
          }
        }
      } catch {
        // Biarkan data awal dari daftar tetap tampil
      }
    }
  }

  function closeModal() {
    contentModal?.close();
  }

  btnCloseModal?.addEventListener('click', closeModal);
  btnCloseModalBottom?.addEventListener('click', closeModal);
  btnModalPlay?.addEventListener('click', () => {
    closeModal();
    showToast(`Memulai konten: ${modalTitle?.textContent || 'FlipPlay'}`);
  });
  btnModalCollection?.addEventListener('click', () => {
    if (activeModalMedia?.id) {
      toggleCollection(Number(activeModalMedia.id), btnModalCollection);
    }
  });

  contentModal?.addEventListener('click', (e) => {
    const rect = contentModal.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
      closeModal();
    }
  });

  // Aksi koleksi pribadi (protected route: auth:api)
  async function toggleCollection(mediaId, triggerBtn = null) {
    // Jika user pernah login pada tab ini tetapi token dihapus lewat DevTools,
    // tetap kirim request ke endpoint protected agar server membalas 401 dan apiFetch redirect ke login.
    if (!activeUser && !isAuthenticated()) {
      setAuthNotice('Silakan login terlebih dahulu untuk mengelola koleksi pribadi.', 'warning');
      showToast('Silakan login untuk menyimpan ke koleksi.', 'info');
      setTimeout(() => {
        window.location.href = './login.html';
      }, 300);
      return;
    }

    const userId = activeUser?.id;
    if (!userId) {
      setAuthNotice('Sesi tidak ditemukan. Silakan login kembali.', 'warning');
      window.location.href = './login.html';
      return;
    }

    const alreadySaved = userCollectionIds.has(mediaId);
    if (triggerBtn) triggerBtn.disabled = true;

    try {
      if (alreadySaved) {
        await apiFetch(`/users/${userId}/collection/${mediaId}`, {
          method: 'DELETE',
        });
        showToast('Media dihapus dari koleksi pribadi.', 'info');
      } else {
        await apiFetch(`/users/${userId}/collection`, {
          method: 'POST',
          body: JSON.stringify({ media_id: mediaId }),
        });
        showToast('Media berhasil ditambahkan ke koleksi pribadi.', 'success');
      }

      await loadUserCollection(false);
    } catch (err) {
      if (err.status === 401) return;
      if (err.status === 403) {
        showToast('Akses ditolak (403). Anda hanya bisa mengelola koleksi milik sendiri.', 'error');
      } else {
        showToast(err.message || 'Gagal memperbarui koleksi pribadi.', 'error');
      }
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
    }
  }

  // Carousel scroll buttons
  const carouselPrevBtn = document.getElementById('carouselPrevBtn');
  const carouselNextBtn = document.getElementById('carouselNextBtn');

  carouselPrevBtn?.addEventListener('click', () => {
    catalogCarousel?.scrollBy({ left: -320, behavior: 'smooth' });
  });
  carouselNextBtn?.addEventListener('click', () => {
    catalogCarousel?.scrollBy({ left: 320, behavior: 'smooth' });
  });

  function renderCarousel(items) {
    if (!catalogCarousel) return;

    if (!Array.isArray(items) || items.length === 0) {
      catalogCarousel.innerHTML = '';
      catalogCarousel.classList.add('hidden');
      catalogEmptyState?.classList.remove('hidden');
      return;
    }

    catalogEmptyState?.classList.add('hidden');
    catalogCarousel.classList.remove('hidden');

    catalogCarousel.innerHTML = items
      .map((item) => {
        const id = Number(item.id);
        const title = escapeHtml(item.title);
        const genre = escapeHtml(item.genre || 'Umum');
        const creator = escapeHtml(item.creator || 'FlipPlay');
        const year = escapeHtml(item.release_year || '-');
        const status = escapeHtml(item.status || 'Ongoing');
        const rating = Number(item.rating || 0).toFixed(1);
        const isManga = String(item.type || '').toLowerCase() === 'manga';
        const typeLabel = isManga ? 'Manga' : 'Anime';
        const typeTagClass = isManga ? 'tag tag--teal' : 'tag tag--accent';
        const unitLabel = isManga ? `${Number(item.total_units || 0)} bab` : `${Number(item.total_units || 0)} ep`;
        const poster = escapeHtml(resolveMediaPoster(item));
        const isSaved = userCollectionIds.has(id);

        return `
          <article class="catalog-card" data-media-id="${id}">
            <figure class="catalog-poster">
              <img src="${poster}" alt="Cover ${title}" width="360" height="480" loading="lazy"
                onerror="this.src='./images/starlight-horizon.jpg'">
              <figcaption class="sr-only">Cover ${title}</figcaption>

              <div class="catalog-tags">
                <span class="${typeTagClass}">${typeLabel}</span>
                <span class="tag tag--dark">${status}</span>
              </div>

              <div class="catalog-hover">
                <button type="button" class="carousel-view-btn btn btn-primary btn-sm" data-media-id="${id}">
                  Lihat detail
                </button>
              </div>
            </figure>

            <div class="catalog-body">
              <div class="catalog-meta">
                <span>${year} &middot; ${unitLabel}</span>
                <span>Skor ${rating}</span>
              </div>
              <h3 class="catalog-title">${title}</h3>
              <p class="catalog-genre">${genre}</p>
              <p class="catalog-desc">Oleh ${creator}. ${item.thumbnail_url ? 'Cover dimuat dari storage server.' : 'Menggunakan poster katalog.'}</p>
              <div class="catalog-foot">
                <button type="button" class="btn-collection-toggle btn btn-sm ${isSaved ? 'btn-primary is-saved' : 'btn-secondary'}" data-media-id="${id}">
                  ${isSaved ? 'Tersimpan' : '+ Koleksi'}
                </button>
                <button type="button" class="carousel-detail-link link-underline" data-media-id="${id}">Detail</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    catalogCarousel.querySelectorAll('.carousel-view-btn, .carousel-detail-link').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mediaId = Number(btn.getAttribute('data-media-id'));
        const item = catalogItemsData.find((i) => Number(i.id) === mediaId);
        if (item) openModalWithApiData(item);
      });
    });

    catalogCarousel.querySelectorAll('.btn-collection-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mediaId = Number(btn.getAttribute('data-media-id'));
        if (mediaId) toggleCollection(mediaId, btn);
      });
    });
  }

  async function loadCatalogFromApi() {
    catalogLoadingState?.classList.remove('hidden');
    catalogErrorState?.classList.add('hidden');
    catalogEmptyState?.classList.add('hidden');
    catalogCarousel?.classList.add('hidden');
    if (catalogRefreshBtn) catalogRefreshBtn.disabled = true;

    const params = new URLSearchParams();
    if (activeCatalogFilter && activeCatalogFilter !== 'all') {
      params.set('type', activeCatalogFilter);
    }
    if (activeCatalogSearch) {
      params.set('search', activeCatalogSearch);
    }
    const queryString = params.toString();
    const endpoint = queryString ? `/media?${queryString}` : '/media';

    try {
      // [Alur 2, 9] Muat katalog konten FlipPlay dari GET /api/media
      const res = await apiFetch(endpoint, { auth: false });
      catalogItemsData = Array.isArray(res?.data) ? res.data : [];

      if (catalogCountLabel) {
        catalogCountLabel.textContent = `${catalogItemsData.length} judul dari REST API FlipPlay.`;
      }

      renderCarousel(catalogItemsData);
      syncHeroMyListButton();
    } catch (err) {
      if (catalogErrorMessage) {
        catalogErrorMessage.textContent =
          err.message || 'Gagal memuat katalog dari server backend FlipPlay.';
      }
      catalogErrorState?.classList.remove('hidden');
      if (catalogCountLabel) {
        catalogCountLabel.textContent = 'Gagal terhubung ke API.';
      }
    } finally {
      catalogLoadingState?.classList.add('hidden');
      if (catalogRefreshBtn) catalogRefreshBtn.disabled = false;
    }
  }

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activeCatalogFilter = button.getAttribute('data-filter') || 'all';
      filterButtons.forEach((btn) => btn.classList.remove('is-active'));
      button.classList.add('is-active');
      loadCatalogFromApi();
    });
  });

  catalogSearchInput?.addEventListener('input', (e) => {
    activeCatalogSearch = e.target.value.trim();
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      loadCatalogFromApi();
    }, 280);
  });

  catalogRefreshBtn?.addEventListener('click', () => loadCatalogFromApi());
  catalogRetryBtn?.addEventListener('click', () => loadCatalogFromApi());
  catalogResetBtn?.addEventListener('click', () => {
    activeCatalogFilter = 'all';
    activeCatalogSearch = '';
    if (catalogSearchInput) catalogSearchInput.value = '';
    filterButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-filter') === 'all');
    });
    loadCatalogFromApi();
  });

  // Spotlight action handler
  const btnSpotlightWatch = document.getElementById('btnSpotlightWatch');
  if (btnSpotlightWatch) {
    btnSpotlightWatch.addEventListener('click', () => {
      const chainsawItem = catalogItemsData.find((i) =>
        String(i.title || '').toLowerCase().includes('chainsaw')
      ) || {
        id: 'spotlight-chainsaw',
        title: 'Chainsaw Man',
        type: 'anime',
        genre: 'Action, Adventure, Supernatural',
        rating: 8.6,
        release_year: 2022,
        creator: 'MAPPA',
        total_units: 12,
        status: 'Completed',
        thumbnail_url: './images/chainsaw-man.jpg',
      };
      openModalWithApiData(chainsawItem);
      showToast('Membuka sorotan: Chainsaw Man', 'info');
    });
  }

  // Contact form validation & demo submission
  const contactForm = document.getElementById('contactForm');
  const formSuccessAlert = document.getElementById('formSuccessAlert');
  const btnSendAnother = document.getElementById('btnSendAnother');
  const successMessageDetail = document.getElementById('successMessageDetail');
  const btnSubmitContact = document.getElementById('btnSubmitContact');
  const submitLabel = document.getElementById('submitLabel');
  const submitSpinner = document.getElementById('submitSpinner');

  const inputName = document.getElementById('userFullName');
  const inputEmail = document.getElementById('userEmail');
  const selectCategory = document.getElementById('userCategory');
  const inputSubject = document.getElementById('userSubject');
  const textareaMessage = document.getElementById('userMessage');
  const checkboxConsent = document.getElementById('userConsent');

  const errorFullName = document.getElementById('errorFullName');
  const errorEmail = document.getElementById('errorEmail');
  const errorCategory = document.getElementById('errorCategory');
  const errorSubject = document.getElementById('errorSubject');
  const errorMessage = document.getElementById('errorMessage');
  const errorConsent = document.getElementById('errorConsent');

  function setFieldError(input, hasError) {
    input.classList.toggle('is-invalid', hasError);
    input.setAttribute('aria-invalid', hasError ? 'true' : 'false');
  }

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      let isValid = true;

      const nameInvalid = !inputName.value.trim() || inputName.value.trim().length < 3;
      setFieldError(inputName, nameInvalid);
      errorFullName.classList.toggle('hidden', !nameInvalid);
      if (nameInvalid) isValid = false;

      const emailInvalid = !validateEmail(inputEmail.value.trim());
      setFieldError(inputEmail, emailInvalid);
      errorEmail.classList.toggle('hidden', !emailInvalid);
      if (emailInvalid) isValid = false;

      const categoryInvalid = !selectCategory.value;
      setFieldError(selectCategory, categoryInvalid);
      errorCategory.classList.toggle('hidden', !categoryInvalid);
      if (categoryInvalid) isValid = false;

      const subjectInvalid = !inputSubject.value.trim();
      setFieldError(inputSubject, subjectInvalid);
      errorSubject.classList.toggle('hidden', !subjectInvalid);
      if (subjectInvalid) isValid = false;

      const messageInvalid = !textareaMessage.value.trim() || textareaMessage.value.trim().length < 10;
      setFieldError(textareaMessage, messageInvalid);
      errorMessage.classList.toggle('hidden', !messageInvalid);
      if (messageInvalid) isValid = false;

      const consentInvalid = !checkboxConsent.checked;
      errorConsent.classList.toggle('hidden', !consentInvalid);
      if (consentInvalid) isValid = false;

      if (isValid) {
        btnSubmitContact.disabled = true;
        submitLabel.textContent = 'Mengirim Pesan...';
        submitSpinner.classList.remove('hidden');

        setTimeout(() => {
          const senderName = inputName.value.trim();
          const senderCategory = selectCategory.options[selectCategory.selectedIndex].text;

          btnSubmitContact.disabled = false;
          submitLabel.textContent = 'Kirim pesan';
          submitSpinner.classList.add('hidden');
          contactForm.classList.add('hidden');
          formSuccessAlert.classList.remove('hidden');

          successMessageDetail.textContent = `Terima kasih, ${senderName}. Pesan mengenai "${senderCategory}" hanya dicatat di halaman demo ini. Tidak ada data yang dikirim ke server atau tim FlipPlay.`;

          showToast('Simulasi pengiriman selesai', 'success');
          contactForm.reset();
        }, 600);
      }
    });
  }

  btnSendAnother?.addEventListener('click', () => {
    formSuccessAlert?.classList.add('hidden');
    contactForm?.classList.remove('hidden');
    inputName?.focus();
  });

  // Inisialisasi utama
  renderAuthNavbar();
  loadCatalogFromApi();
  syncSessionAndCollection();
});
