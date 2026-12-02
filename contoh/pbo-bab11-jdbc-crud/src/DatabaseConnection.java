import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

// Satu-satunya tempat alamat basis data. Sesuaikan USER dan PASSWORD
// dengan MySQL atau MariaDB di komputermu (XAMPP bawaan: root, tanpa sandi).
public class DatabaseConnection {
    private static final String URL = "jdbc:mysql://127.0.0.1:3306/sip_usg";
    private static final String USER = "root";
    private static final String PASSWORD = "";

    public static Connection getConnection() throws SQLException {
        return DriverManager.getConnection(URL, USER, PASSWORD);
    }
}
