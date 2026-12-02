import java.sql.SQLException;

// Langkah 2: mencoba Create, Read, Update, Delete. Program ini hanya mengenal BookDAO.
public class Main {
    public static void main(String[] args) throws SQLException {
        BookDAO dao = new BookDAOImpl();
        dao.delete("B001"); // supaya program bisa dijalankan berulang kali

        System.out.println("-- Create: tambah buku --");
        dao.insert(new Book("B001", "Basis Data", "Kadir, A. tambahan dari main.java", 2012));
        System.out.println(dao.findByCode("B001"));

        System.out.println("-- Update: ubah judul --");
        Book buku = dao.findByCode("B001");
        buku.setTitle("Basis Data Edisi Revisi");
        dao.update(buku);
        System.out.println(dao.findByCode("B001"));

        System.out.println("-- Read: semua buku --");
        for (Book b : dao.findAll()) {
            System.out.println(b);
        }

        System.out.println("-- Delete: hapus buku --");
        //dao.delete("B001"); // beri tanda // di depan baris ini bila ingin melihat datanya di phpMyAdmin
        System.out.println("Cari B001 setelah dihapus: " + dao.findByCode("B001"));
    }
}
