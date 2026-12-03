import javax.swing.JButton;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.SwingUtilities;
import java.awt.FlowLayout;

// Langkah 1: jendela paling sederhana. Satu label, satu tombol, satu event.
public class HaloSwing {
    public static void main(String[] args) {
        // Semua pekerjaan Swing dijalankan di Event Dispatch Thread.
        SwingUtilities.invokeLater(() -> {
            JFrame frame = new JFrame("Halo Swing");
            frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
            frame.setLayout(new FlowLayout()); // komponen dijajarkan dari kiri ke kanan

            JLabel label = new JLabel("Belum ditekan");
            JButton tombol = new JButton("Tekan saya");

            // Event handling: lambda ini dijalankan setiap kali tombol ditekan.
            int[] jumlah = {0};
            tombol.addActionListener(e -> {
                jumlah[0]++;
                label.setText("Sudah ditekan " + jumlah[0] + " kali");
            });

            frame.add(tombol);
            frame.add(label);
            frame.setSize(320, 100);
            frame.setLocationRelativeTo(null); // di tengah layar
            frame.setVisible(true);
        });
    }
}
