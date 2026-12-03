# PBO Bab XII: antarmuka grafis (Swing) dan event handling

Contoh paling sederhana untuk mencoba materi Bab XII di komputermu: jendela aplikasi berisi form data buku. Isi judul,
penulis, dan tahun, tekan **Simpan**, lalu buku tampil di tabel. Tidak perlu basis data.

![Form data buku](gambar/form-buku.png)

## Yang perlu dipasang
**JDK 17 atau lebih baru** (cek di terminal: `javac -version`). Swing sudah termasuk di dalam JDK, tidak perlu unduhan lain.

## Mengambil berkas
```
git clone https://github.com/attoyibi/latihan-python-usg.git
cd latihan-python-usg/contoh/pbo-bab12-gui-swing
```
Tanpa git: di halaman GitHub pilih **Code > Download ZIP**, ekstrak, lalu buka folder `contoh/pbo-bab12-gui-swing`.

## Langkah
### 1. Jendela pertama
Windows:
```
.\jalankan.bat HaloSwing
```
macOS atau Linux:
```
sh jalankan.sh HaloSwing
```
Yang diharapkan: jendela kecil dengan tombol **Tekan saya**. Setiap ditekan, tulisannya berubah. Itulah event handling.

### 2. Form data buku
Windows: `.\jalankan.bat`. macOS atau Linux: `sh jalankan.sh`.

Coba:
1. Isi Judul `Basis Data`, Penulis `Kadir, A.`, Tahun `2012`, lalu tekan **Simpan** (atau Enter di kolom tahun).
   Buku muncul di tabel dan form kosong lagi.
2. Tekan **Simpan** dengan kolom kosong, atau isi tahun dengan huruf: muncul pesan peringatan.
3. Klik satu baris di tabel, lalu tekan **Hapus**.

## Isi proyek dan konsep PBO
| Berkas | Tugasnya | Konsep |
|---|---|---|
| `src/HaloSwing.java` | Jendela paling sederhana | `JFrame`, `JButton`, `JLabel`, `FlowLayout`, lambda |
| `src/Book.java` | Satu buku menjadi satu objek | Kelas, objek, enkapsulasi |
| `src/FormBuku.java` | Form, tombol, dan tabel | Pewarisan (`extends JFrame`), layout manager, `ActionListener` |
| `src/Main.java` | Membuka jendela | `SwingUtilities.invokeLater` (Event Dispatch Thread) |

Layout yang dipakai di `FormBuku`:
- **BorderLayout** untuk jendela: form di atas (`NORTH`), tabel di tengah (`CENTER`), tombol di bawah (`SOUTH`).
- **GridLayout 3 x 2** untuk pasangan label dan kolom isian, supaya lurus rapi.
- **FlowLayout** untuk deretan tombol.

## Coba sendiri
1. Tambah kolom isian **Kode buku** (misalnya `B001`) beserta kolom tabelnya.
2. Tambah tombol **Bersihkan** yang mengosongkan semua kolom isian.
3. Saat satu baris tabel diklik, isi kembali form dengan datanya. Petunjuk:
   `tabel.getSelectionModel().addListSelectionListener(e -> { ... });`
4. Lanjutan: sambungkan tombol **Simpan** ke `BookDAO` dari contoh Bab XI (`contoh/pbo-bab11-jdbc-crud`), sehingga
   data tersimpan di MySQL, bukan hanya di tabel layar.

## Memakai VS Code
Pasang **Extension Pack for Java**, buka folder `pbo-bab12-gui-swing` (bukan folder induknya), buka `src/Main.java`,
lalu tekan **Run** di atas `main`.

## Bila gagal
| Gejala | Penyebab | Perbaikan |
|---|---|---|
| `javac` tidak dikenali | JDK belum terpasang atau belum masuk PATH | Pasang JDK 17+, lalu buka terminal baru |
| `HeadlessException` | Dijalankan di server tanpa layar (mis. Codespaces atau SSH) | Jalankan di komputer sendiri |
| Jendela tidak muncul | Jendela ada di belakang jendela lain | Cek taskbar; program dibuka di tengah layar |
| Huruf tampak sangat kecil | Layar beresolusi tinggi | Normal; tetap bisa dipakai, atau perbesar skala tampilan Windows |
