import javax.swing.BorderFactory;
import javax.swing.JButton;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.JOptionPane;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTable;
import javax.swing.JTextField;
import javax.swing.table.DefaultTableModel;
import java.awt.BorderLayout;
import java.awt.FlowLayout;
import java.awt.GridLayout;

// Langkah 2: form data buku. Isi judul, penulis, dan tahun, tekan Simpan, buku tampil di tabel.
// Kelas ini ADALAH sebuah jendela, karena mewarisi JFrame (pewarisan).
public class FormBuku extends JFrame {
    // Komponen dijadikan atribut supaya bisa dipakai di semua method (enkapsulasi: private).
    private final JTextField isianJudul = new JTextField(20);
    private final JTextField isianPenulis = new JTextField(20);
    private final JTextField isianTahun = new JTextField(6);
    private final JButton tombolSimpan = new JButton("Simpan");
    private final JButton tombolHapus = new JButton("Hapus");
    private final JLabel labelInfo = new JLabel("Isi form, lalu tekan Simpan.");
    private final DefaultTableModel modelTabel = new DefaultTableModel(new Object[] {"Judul", "Penulis", "Tahun"}, 0) {
        @Override
        public boolean isCellEditable(int baris, int kolom) {
            return false; // tabel hanya untuk dibaca
        }
    };
    private final JTable tabel = new JTable(modelTabel);

    public FormBuku() {
        super("Form Data Buku SIP-USG");
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setLayout(new BorderLayout(8, 8)); // jendela dibagi: atas (NORTH), tengah (CENTER), bawah (SOUTH)

        // Bagian atas: label dan kolom isian disusun GridLayout 3 baris x 2 kolom.
        JPanel panelIsian = new JPanel(new GridLayout(3, 2, 8, 8));
        panelIsian.setBorder(BorderFactory.createEmptyBorder(12, 12, 0, 12));
        panelIsian.add(new JLabel("Judul"));
        panelIsian.add(isianJudul);
        panelIsian.add(new JLabel("Penulis"));
        panelIsian.add(isianPenulis);
        panelIsian.add(new JLabel("Tahun terbit"));
        panelIsian.add(isianTahun);

        // Bagian bawah: tombol dan pesan dijajarkan FlowLayout.
        JPanel panelTombol = new JPanel(new FlowLayout(FlowLayout.LEFT));
        panelTombol.add(tombolSimpan);
        panelTombol.add(tombolHapus);
        panelTombol.add(labelInfo);

        add(panelIsian, BorderLayout.NORTH);
        add(new JScrollPane(tabel), BorderLayout.CENTER); // tabel bisa digulir bila barisnya banyak
        add(panelTombol, BorderLayout.SOUTH);

        // Event handling: setiap tombol punya pendengar (listener). Ditulis dengan lambda.
        tombolSimpan.addActionListener(e -> simpan());
        tombolHapus.addActionListener(e -> hapus());
        isianTahun.addActionListener(e -> simpan()); // tekan Enter di kolom tahun = Simpan

        setSize(640, 400);
        setLocationRelativeTo(null);
    }

    // Membaca isian, memeriksa, lalu menambah satu baris ke tabel.
    private void simpan() {
        String judul = isianJudul.getText().trim();
        String penulis = isianPenulis.getText().trim();
        String teksTahun = isianTahun.getText().trim();

        if (judul.isEmpty() || penulis.isEmpty() || teksTahun.isEmpty()) {
            JOptionPane.showMessageDialog(this, "Judul, penulis, dan tahun wajib diisi.", "Belum lengkap", JOptionPane.WARNING_MESSAGE);
            return;
        }
        int tahun;
        try {
            tahun = Integer.parseInt(teksTahun);
        } catch (NumberFormatException ex) {
            JOptionPane.showMessageDialog(this, "Tahun harus berupa angka, misalnya 2012.", "Tahun tidak sah", JOptionPane.WARNING_MESSAGE);
            isianTahun.requestFocus();
            return;
        }

        Book buku = new Book(judul, penulis, tahun);
        modelTabel.addRow(new Object[] {buku.getTitle(), buku.getAuthor(), buku.getPublicationYear()});
        labelInfo.setText("Tersimpan: " + buku);

        // Kosongkan form untuk buku berikutnya.
        isianJudul.setText("");
        isianPenulis.setText("");
        isianTahun.setText("");
        isianJudul.requestFocus();
    }

    // Menghapus baris yang sedang dipilih di tabel.
    private void hapus() {
        int baris = tabel.getSelectedRow();
        if (baris < 0) {
            labelInfo.setText("Pilih dulu satu baris di tabel.");
            return;
        }
        Object judul = modelTabel.getValueAt(baris, 0);
        modelTabel.removeRow(baris);
        labelInfo.setText("Dihapus: " + judul);
    }
}
