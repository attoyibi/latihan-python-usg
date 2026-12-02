import java.sql.Connection;
import java.sql.SQLException;

// Langkah 1: pastikan program Java bisa tersambung ke basis data.
public class CekKoneksi {
    public static void main(String[] args) {
        try (Connection conn = DatabaseConnection.getConnection()) {
            System.out.println("Koneksi BERHASIL ke "
                + conn.getMetaData().getDatabaseProductName() + " "
                + conn.getMetaData().getDatabaseProductVersion());
        } catch (SQLException e) {
            System.out.println("Koneksi GAGAL: " + e.getMessage());
            System.out.println("Periksa:");
            System.out.println("1. MySQL sudah dinyalakan.");
            System.out.println("2. Skrip sql/sip_usg.sql sudah dijalankan.");
            System.out.println("3. USER dan PASSWORD di DatabaseConnection.java sudah benar.");
        }
    }
}
