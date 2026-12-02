# PBO Bab XI: koneksi JDBC dan CRUD

Contoh paling sederhana untuk mencoba materi Bab XI di komputermu: program Java tersambung ke basis data, lalu
menambah, membaca, mengubah, dan menghapus data buku.

## Yang perlu dipasang
1. **JDK 17 atau lebih baru** (cek di terminal: `javac -version`).
2. **MySQL atau MariaDB**. Paling mudah lewat [XAMPP](https://www.apachefriends.org/).

Driver JDBC (`mysql-connector-j`) diunduh otomatis saat pertama dijalankan.

## Mengambil berkas
```
git clone https://github.com/attoyibi/latihan-python-usg.git
cd latihan-python-usg/contoh/pbo-bab11-jdbc-crud
```
Tanpa git: di halaman GitHub pilih **Code > Download ZIP**, ekstrak, lalu buka folder `contoh/pbo-bab11-jdbc-crud`.

## Langkah
### 1. Nyalakan basis data
Buka XAMPP Control Panel, tekan **Start** pada **MySQL** (dan **Apache** bila memakai phpMyAdmin).

### 2. Buat basis data dan tabel
Buka `http://localhost/phpmyadmin`, pilih tab **SQL**, tempel isi [sql/sip_usg.sql](sql/sip_usg.sql), lalu tekan **Go**.

### 3. Cek koneksi
Windows:
```
.\jalankan.bat CekKoneksi
```
macOS atau Linux:
```
sh jalankan.sh CekKoneksi
```
Yang diharapkan: `Koneksi BERHASIL ke ...`

### 4. Jalankan CRUD
Windows: `.\jalankan.bat`. macOS atau Linux: `sh jalankan.sh`.

Keluaran yang diharapkan:
```
-- Create: tambah buku --
[B001] Basis Data oleh Kadir, A. (2012)
-- Update: ubah judul --
[B001] Basis Data Edisi Revisi oleh Kadir, A. (2012)
-- Read: semua buku --
[B001] Basis Data Edisi Revisi oleh Kadir, A. (2012)
-- Delete: hapus buku --
Cari B001 setelah dihapus: null
```
Bila tabel `books` sudah berisi buku lain, buku itu ikut tampil di bagian Read.

## Isi proyek dan konsep PBO
| Berkas | Tugasnya | Konsep PBO |
|---|---|---|
| `src/DatabaseConnection.java` | Alamat, nama pengguna, dan sandi basis data | Satu tanggung jawab per kelas |
| `src/CekKoneksi.java` | Mencoba tersambung | Penanganan eksepsi, try-with-resources |
| `src/Book.java` | Satu baris tabel menjadi satu objek | Kelas, objek, enkapsulasi |
| `src/BookDAO.java` | Daftar operasi CRUD | Interface (abstraksi) |
| `src/BookDAOImpl.java` | Isi operasi CRUD dengan JDBC | Implementasi interface, `List<Book>` |
| `src/Main.java` | Memakai DAO | Polimorfisme: `BookDAO dao = new BookDAOImpl()` |

## Coba sendiri
1. Tambah dua buku lagi di `Main.java`, lalu tampilkan semua.
2. Beri `//` pada baris hapus terakhir, jalankan, lalu lihat datanya di phpMyAdmin.
3. Buat method `findByAuthor(String author)` di `BookDAO` dan `BookDAOImpl`. Pakai `?`, jangan menggabung teks SQL.

## Memakai VS Code
Pasang **Extension Pack for Java**, buka folder `pbo-bab11-jdbc-crud` (bukan folder induknya), jalankan sekali
`jalankan.bat` agar driver terunduh, lalu tekan **Run** di atas `main`.

## Bila gagal
| Pesan | Penyebab | Perbaikan |
|---|---|---|
| `Communications link failure` | MySQL belum menyala atau port bukan 3306 | Tekan Start di XAMPP; sesuaikan `URL` |
| `Unknown database 'sip_usg'` | Skrip SQL belum dijalankan | Ulangi langkah 2 |
| `Access denied for user 'root'` | Sandi berbeda | Isi `PASSWORD` di `DatabaseConnection.java` |
| `No suitable driver found` | Driver tidak ada di classpath | Jalankan lewat `jalankan.bat` atau `jalankan.sh` |

Driver bisa diunduh manual dari
`https://repo1.maven.org/maven2/com/mysql/mysql-connector-j/9.7.0/mysql-connector-j-9.7.0.jar`, simpan di folder `lib/`.

Jangan menulis sandi basis data sungguhan ke berkas yang di-push ke GitHub.
