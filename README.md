# FlipPlay - REST API Laravel & Integrasi Frontend (Modul 4, 5, 6)

FlipPlay adalah aplikasi katalog anime dan manga dengan konsep **Watch & Read** yang menggabungkan **REST API Laravel 12** (CRUD, relasi many-to-many, autentikasi JWT, RBAC, upload file, dan CORS) dengan **frontend JavaScript murni** (ES Modules, `apiFetch` terpusat, `FormData`, route guard, serta loading dan error state per field).

---

## 1. Teknologi yang Digunakan

- **Backend**: PHP 8.2+, Laravel 12, `php-open-source-saver/jwt-auth` (2.8.*), `paragonie/sodium_compat_ext_sodium`
- **Database**: MySQL (Laragon lokal) dan SQLite in-memory untuk PHPUnit
- **Frontend**: HTML5, CSS / Tailwind CSS v4 (`output.css` + `modul6.css`), Vanilla JavaScript (ES Modules, Fetch API, FormData)
- **Pengujian**: Postman Collection (`FlipPlay_Modul5.postman_collection.json`) dan PHPUnit Feature Tests

---

## 2. Struktur Folder

```text
MODUL 4(DEMO)/
├── app/
│   ├── Http/
│   │   ├── Controllers/Api/
│   │   │   ├── AuthController.php           # register, login, logout (blacklist), me
│   │   │   ├── MediaController.php          # katalog publik read-only
│   │   │   ├── CreatorMediaController.php   # CRUD & upload thumbnail khusus creator
│   │   │   ├── UserController.php           # daftar pengguna (protected)
│   │   │   └── UserCollectionController.php # koleksi pribadi user (protected + owner check)
│   │   ├── Middleware/RoleMiddleware.php    # validasi role RBAC (401 / 403)
│   │   ├── Requests/                        # Form Request validasi input & file
│   │   └── Resources/                       # MediaResource & UserResource
│   └── Models/                              # User (JWTSubject) & Media
├── config/
│   ├── auth.php                             # guard api (driver: jwt)
│   ├── cors.php                             # izin origin frontend lokal/production
│   └── jwt.php                              # konfigurasi JWT & blacklist
├── database/
│   ├── migrations/                          # users (+role), media (+thumbnail), media_user
│   └── seeders/DatabaseSeeder.php           # akun creator, user, dan 5 media awal
├── frontend/
│   ├── index.html                           # halaman utama katalog publik & koleksi user
│   ├── login.html                           # halaman login JWT
│   ├── register.html                        # halaman registrasi (default role: user)
│   ├── creator.html                         # halaman Creator Studio (route guard role creator)
│   ├── script.js                            # logika katalog, navbar role, logout, koleksi
│   ├── output.css                           # style utama Tailwind v4
│   ├── modul6.css                           # komponen tambahan Modul 6
│   ├── images/                              # aset poster lokal
│   └── js/
│       ├── config.js                        # Base URL API terpusat
│       ├── api.js                           # apiFetch terpusat, sesi JWT, handler 401, guard
│       ├── login.js
│       ├── register.js
│       └── creator.js
├── routes/api.php                           # definisi 16 endpoint REST API
├── tests/Feature/                           # FlipPlayApiTest, Modul5Test, Modul6BackendTest
├── FlipPlay_Modul5.postman_collection.json  # koleksi Postman pengujian API lengkap
├── .env.example
└── README.md
```

---

## 3. Cara Instalasi dan Menjalankan Backend (Laravel + Laragon)

1. Instal dependency PHP:
   ```powershell
   composer install
   ```
2. Salin `.env.example` menjadi `.env`, lalu sesuaikan koneksi MySQL (default Laragon: `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_DATABASE=flipplay_db`, `DB_USERNAME=root`, `DB_PASSWORD=`).
3. Generate application key, JWT secret, dan symlink storage publik:
   ```powershell
   php artisan key:generate
   php artisan jwt:secret
   php artisan storage:link
   ```
4. Nyalakan **MySQL di Laragon**, pastikan database `flipplay_db` sudah dibuat, lalu jalankan migrasi dan seeder:
   ```powershell
   php artisan migrate:fresh --seed
   ```
5. Jalankan server backend Laravel:
   ```powershell
   php artisan serve --host=127.0.0.1 --port=8000
   ```

---

## 4. Cara Menjalankan Frontend

Konfigurasi alamat API backend berada di satu tempat pada `frontend/js/config.js`:

```javascript
export const API_BASE_URL = window.FLIPPLAY_API_BASE_URL || 'http://127.0.0.1:8000/api';
```

Jalankan server statis untuk folder `frontend/` menggunakan salah satu cara berikut (biarkan backend tetap berjalan di terminal terpisah):

- **Menggunakan PHP bawaan Laragon**:
  ```powershell
  php -S 127.0.0.1:5500 -t frontend
  ```
- **Atau VS Code Live Server**: klik kanan `frontend/index.html` lalu pilih **Open with Live Server**.

Buka aplikasi di browser: `http://127.0.0.1:5500/index.html`

> Pastikan origin frontend (mis. `http://127.0.0.1:5500` atau `http://localhost:5173`) tercantum pada variabel `CORS_ALLOWED_ORIGINS` di file `.env` backend, lalu jalankan `php artisan config:clear` setiap kali mengubah nilai tersebut.

---

## 5. Akun Demo (Hasil Seeder)

| Nama | Email | Password | Role |
| :--- | :--- | :--- | :--- |
| Creator FlipPlay | `creator@flipplay.test` | `password123` | `creator` |
| Kusuma | `kusuma@flipplay.test` | `password123` | `user` |
| Revan | `revan@flipplay.test` | `password123` | `user` |

> Pendaftaran baru melalui `/api/auth/register` selalu mendapatkan role `user` secara otomatis.

---

## 6. Dokumentasi Endpoint API

Seluruh endpoint berada di bawah base URL `http://127.0.0.1:8000/api`.

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Tidak | Public | Mendaftarkan akun baru (role dipaksa `user`). |
| `POST` | `/api/auth/login` | Tidak | Public | Login dan mengembalikan token JWT (`access_token`). |
| `GET` | `/api/media` | Tidak | Public | Menampilkan daftar katalog media (dukung `?search=` dan `?type=`). |
| `GET` | `/api/media/{media}` | Tidak | Public | Menampilkan detail satu media beserta pengoleksi dan `thumbnail_url`. |
| `POST` | `/api/auth/logout` | Ya (Bearer JWT) | `user` / `creator` | Mengakhiri sesi dan memasukkan token ke blacklist. |
| `GET` | `/api/auth/me` | Ya (Bearer JWT) | `user` / `creator` | Menampilkan profil pengguna dari token yang aktif. |
| `GET` | `/api/users` | Ya (Bearer JWT) | `user` / `creator` | Menampilkan daftar seluruh pengguna beserta role. |
| `GET` | `/api/users/{user}/collection` | Ya (Bearer JWT) | Pemilik akun | Menampilkan koleksi media milik pengguna sendiri (`403` jika milik orang lain). |
| `POST` | `/api/users/{user}/collection` | Ya (Bearer JWT) | Pemilik akun | Menambahkan media ke koleksi pribadi (`409` jika duplikat). |
| `DELETE` | `/api/users/{user}/collection/{media}` | Ya (Bearer JWT) | Pemilik akun | Menghapus media dari koleksi pribadi (`404` jika tidak ada). |
| `GET` | `/api/creator/media` | Ya (Bearer JWT) | `creator` | Menampilkan daftar media di Creator Studio. |
| `POST` | `/api/creator/media` | Ya (Bearer JWT) | `creator` | Menambahkan media baru (mendukung `FormData` upload `thumbnail`). |
| `GET` | `/api/creator/media/{media}` | Ya (Bearer JWT) | `creator` | Menampilkan detail satu media di Creator Studio. |
| `PUT` / `PATCH` | `/api/creator/media/{media}` | Ya (Bearer JWT) | `creator` | Memperbarui data media (untuk upload file via `FormData`, kirim `POST` + `_method=PATCH`). |
| `POST` | `/api/creator/media/{media}/thumbnail` | Ya (Bearer JWT) | `creator` | Mengunggah atau mengganti thumbnail media (`jpg, jpeg, png, webp`, maks 2 MB). |
| `DELETE` | `/api/creator/media/{media}` | Ya (Bearer JWT) | `creator` | Menghapus media beserta file thumbnail di disk `public`. |

---

## 7. Pengujian (Postman & PHPUnit)

### Postman Collection
Import file **`FlipPlay_Modul5.postman_collection.json`** ke aplikasi Postman. Koleksi tersebut berisi 5 folder pengujian (Autentikasi JWT, Public Routes, Protected Routes, Creator Studio RBAC & CRUD, serta File Upload) dengan skenario sukses dan gagal plus script `pm.test(...)` dan penyimpanan token otomatis.

### Automated Feature Tests (PHPUnit)
```powershell
php -d extension=pdo_sqlite vendor/bin/phpunit
```
*(Flag `-d extension=pdo_sqlite` dipakai apabila ekstensi `pdo_sqlite` tidak diaktifkan secara default di `php.ini` Laragon.)*

---

## 8. Deploy Readiness Checklist

Sebelum aplikasi di-deploy ke server production, pastikan:
- Set `APP_ENV=production` dan `APP_DEBUG=false`.
- Generate ulang `APP_KEY` dan `JWT_SECRET` khusus untuk environment production.
- Gunakan kredensial database production yang terpisah dari lokal.
- Jalankan `php artisan migrate --force` dan `php artisan storage:link` di server production.
- Isi `CORS_ALLOWED_ORIGINS` dengan domain frontend production (HTTPS), bukan localhost.
- Perbarui `API_BASE_URL` pada `frontend/js/config.js` agar mengarah ke URL backend production.
- Pastikan file `.env` tidak pernah ikut di-commit ke repository (sudah terdaftar di `.gitignore`).
