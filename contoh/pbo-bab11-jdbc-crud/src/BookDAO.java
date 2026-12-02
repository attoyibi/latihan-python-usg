import java.sql.SQLException;
import java.util.List;

// Kontrak: APA yang bisa dilakukan terhadap data buku, tanpa menyebut caranya.
public interface BookDAO {
    void insert(Book book) throws SQLException;           // Create

    Book findByCode(String itemCode) throws SQLException; // Read satu

    List<Book> findAll() throws SQLException;             // Read semua

    void update(Book book) throws SQLException;           // Update

    void delete(String itemCode) throws SQLException;     // Delete
}
