import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

// CARA melakukannya: dengan JDBC. Semua SQL hanya ada di kelas ini.
// Tanda ? diisi lewat PreparedStatement, jadi masukan pengguna tidak pernah digabung ke teks SQL.
public class BookDAOImpl implements BookDAO {

    @Override
    public void insert(Book book) throws SQLException {
        String sql = "INSERT INTO books (item_code, title, author, publication_year) VALUES (?, ?, ?, ?)";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, book.getItemCode());
            ps.setString(2, book.getTitle());
            ps.setString(3, book.getAuthor());
            ps.setInt(4, book.getPublicationYear());
            ps.executeUpdate();
        }
    }

    @Override
    public Book findByCode(String itemCode) throws SQLException {
        String sql = "SELECT * FROM books WHERE item_code = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, itemCode);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? toBook(rs) : null;
            }
        }
    }

    @Override
    public List<Book> findAll() throws SQLException {
        String sql = "SELECT * FROM books ORDER BY item_code";
        List<Book> hasil = new ArrayList<>();
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                hasil.add(toBook(rs));
            }
        }
        return hasil;
    }

    @Override
    public void update(Book book) throws SQLException {
        String sql = "UPDATE books SET title = ?, author = ?, publication_year = ? WHERE item_code = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, book.getTitle());
            ps.setString(2, book.getAuthor());
            ps.setInt(3, book.getPublicationYear());
            ps.setString(4, book.getItemCode());
            ps.executeUpdate();
        }
    }

    @Override
    public void delete(String itemCode) throws SQLException {
        String sql = "DELETE FROM books WHERE item_code = ?";
        try (Connection conn = DatabaseConnection.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, itemCode);
            ps.executeUpdate();
        }
    }

    // Mengubah satu baris hasil query menjadi objek.
    private Book toBook(ResultSet rs) throws SQLException {
        return new Book(
            rs.getString("item_code"),
            rs.getString("title"),
            rs.getString("author"),
            rs.getInt("publication_year"));
    }
}
