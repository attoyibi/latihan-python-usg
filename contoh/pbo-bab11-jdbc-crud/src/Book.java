// Satu objek Book mewakili satu baris tabel books.
public class Book {
    private final String itemCode;
    private String title;
    private final String author;
    private final int publicationYear;

    public Book(String itemCode, String title, String author, int publicationYear) {
        this.itemCode = itemCode;
        this.title = title;
        this.author = author;
        this.publicationYear = publicationYear;
    }

    public String getItemCode() {
        return itemCode;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getAuthor() {
        return author;
    }

    public int getPublicationYear() {
        return publicationYear;
    }

    @Override
    public String toString() {
        return "[" + itemCode + "] " + title + " oleh " + author + " (" + publicationYear + ")";
    }
}
