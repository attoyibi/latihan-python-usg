#!/bin/sh
# macOS dan Linux. Pakai:  sh jalankan.sh CekKoneksi   lalu   sh jalankan.sh
cd "$(dirname "$0")" || exit 1
VER=9.7.0
JAR="lib/mysql-connector-j-$VER.jar"
KELAS="${1:-Main}"

if ! command -v javac >/dev/null 2>&1; then
    echo "JDK belum terpasang. Pasang JDK 17 atau lebih baru."
    exit 1
fi

if [ ! -f "$JAR" ]; then
    mkdir -p lib
    echo "Mengunduh driver JDBC MySQL $VER (sekali saja, sekitar 3 MB) ..."
    if ! curl -fsSL -o "$JAR" "https://repo1.maven.org/maven2/com/mysql/mysql-connector-j/$VER/mysql-connector-j-$VER.jar"; then
        rm -f "$JAR"
        echo "Gagal mengunduh driver. Periksa sambungan internet, atau unduh manual (lihat README.md)."
        exit 1
    fi
fi

mkdir -p out
javac -encoding UTF-8 -d out src/*.java || exit 1
java -cp "out:$JAR" "$KELAS"
