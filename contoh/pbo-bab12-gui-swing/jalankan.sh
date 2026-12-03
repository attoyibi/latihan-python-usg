#!/bin/sh
# macOS dan Linux. Pakai:  sh jalankan.sh HaloSwing   lalu   sh jalankan.sh
cd "$(dirname "$0")" || exit 1
KELAS="${1:-Main}"

if ! command -v javac >/dev/null 2>&1; then
    echo "JDK belum terpasang. Pasang JDK 17 atau lebih baru."
    exit 1
fi

mkdir -p out
javac -encoding UTF-8 -d out src/*.java || exit 1
java -cp out "$KELAS"
