import javax.swing.SwingUtilities;

// Titik masuk program: membuka jendela FormBuku.
public class Main {
    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> new FormBuku().setVisible(true));
    }
}
