# Keuangan Keluarga (React + Firebase)

## Cara menjalankan
1. Isi `.env.local` dengan konfigurasi web app Firebase. Jika file belum ada, salin `.env.example`. Isi `VITE_FIREBASE_MEASUREMENT_ID` jika ingin mengaktifkan Analytics.
2. Aktifkan provider **Email/Password** dan **Google** di **Authentication → Sign-in method**. Untuk menguji login Google secara lokal, tambahkan host yang digunakan (`localhost` atau `127.0.0.1`) di **Authentication → Settings → Authorized domains** jika belum terdaftar.
3. Buat database **Cloud Firestore** default.
4. Tempel isi `firestore.rules` ke Firestore → Rules, lalu Publish.
5. Jalankan:
   ```
   npm install
   npm run dev
   ```

## Deploy ke GitHub Pages

1. Buka **Settings → Pages** di repositori. Pada **Build and deployment**, pilih **GitHub Actions** sebagai sumber.
2. Buka **Settings → Secrets and variables → Actions → Variables**. Tambahkan **Repository variables** dari konfigurasi web Firebase, dengan nama yang sama seperti di `.env.example`. Workflow memerlukan `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, dan `VITE_FIREBASE_APP_ID`. Tambahkan `VITE_FIREBASE_MEASUREMENT_ID` untuk Analytics.
3. Untuk login Google, daftarkan host situs di **Firebase Authentication → Settings → Authorized domains**. Untuk URL `https://USERNAME.github.io/REPO/`, masukkan `USERNAME.github.io`.
4. Publikasikan isi `firestore.rules` terbaru di Firebase Console. GitHub Pages menyajikan hasil build Vite, sementara Firebase menangani login dan data.
5. Unggah `.github/workflows/deploy-pages.yml` ke cabang `main`. Workflow **Deploy to GitHub Pages** berjalan setiap kali ada push ke `main`. Kamu juga bisa menjalankannya lewat **Actions → Deploy to GitHub Pages → Run workflow**. URL situs muncul pada hasil job **deploy**.

## Cara pakai
- Satu orang mendaftar dan membuat keluarga, lalu membagikan **kode keluarga** (6 karakter).
- Anggota lain mendaftar dan memilih "Gabung dengan kode".
- Semua anggota melihat transaksi yang sama secara real-time.
- Dashboard menampilkan saldo bulanan, pemasukan dan pengeluaran per kategori, serta riwayat yang bisa difilter.
- Total saldo mencakup Tunai, ATM, Tabungan, dan transaksi lama yang belum dikelompokkan. Saldo rekening dihitung sampai bulan terpilih. Di **Perkembangan saldo**, tab Tabungan menampilkan grafik garis saldo enam bulan terakhir.
- Dari Dashboard, pilih **Atur saldo awal** untuk mencatat saldo rekening sebelum transaksi pada tanggal mulai. Mulai tanggal itu, saldo dihitung dari saldo awal ditambah transaksi yang tercatat sejak tanggal tersebut.
- Jenis transaksi **Transfer** memindahkan saldo dari rekening asal ke tujuan. Transfer tampil di Riwayat dan tidak dihitung sebagai pemasukan, pengeluaran, atau pemakaian anggaran. Pilih **Edit** di Riwayat untuk memperbaiki transaksi.
- Buka **Anggaran bulanan** untuk menyimpan pos pemasukan dan pengeluaran, dengan nama, nominal, serta kategori opsional. Dashboard menampilkan ringkasan rencana dan aktual. Halaman anggaran membandingkan keduanya per kategori yang terhubung.
- Batas pengeluaran dari format lama ditampilkan sebagai pos pengeluaran sampai anggaran bulan tersebut disimpan dalam format baru.
- Di **Simulasi cepat**, saldo awal tiap rekening bersifat opsional. Hasil dan grafiknya menunjukkan saldo akhir per bulan.
- Buka **Kelola kategori** untuk menambah, mengganti nama, mengarsipkan, atau mengaktifkan kembali kategori keluarga. Kategori yang diarsipkan tetap tampil di riwayat.
- Untuk proyek yang sudah berjalan, publikasikan versi terbaru `firestore.rules` agar anggota keluarga dapat mengakses pengaturan kategori dan anggaran.

## Struktur data Firestore
- `users/{uid}` → `{ familyId }`
- `families/{kode}` → `{ name, members: [uid] }`
- `families/{kode}/categorySettings/{type}` → `{ entries: { [categoryId]: { name, archived } } }`
- `families/{kode}/transactions/{id}` → `{ type, amount, category, categoryId, account, note, date, by, uid }`. Transaksi lama tetap dibaca berdasarkan nama kategori yang tersimpan.
- Transfer memakai `type: "transfer"`, `account` untuk rekening asal, dan `toAccount` untuk tujuan.
- `families/{kode}/transactions/opening-balances` → `{ type: "opening", date, balances: { cash, atm, savings } }`.
- `families/{kode}/monthlyPlans/{bulan}` → `{ income: [{ id, name, categoryId, amount }], expense: [...], version }`.
- `families/{kode}/budgets/{bulan}_{categoryId}` menyimpan batas pengeluaran format lama.
