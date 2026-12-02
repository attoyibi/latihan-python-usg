@echo off
rem Windows. Pakai:  jalankan.bat CekKoneksi   lalu   jalankan.bat
setlocal
cd /d "%~dp0"
set VER=9.7.0
set JAR=lib\mysql-connector-j-%VER%.jar
set KELAS=%1
if "%KELAS%"=="" set KELAS=Main

where javac >nul 2>nul
if errorlevel 1 goto tanpajdk

if exist "%JAR%" goto kompilasi
if not exist lib mkdir lib
echo Mengunduh driver JDBC MySQL %VER% (sekali saja, sekitar 3 MB) ...
curl -fsSL -o "%JAR%" https://repo1.maven.org/maven2/com/mysql/mysql-connector-j/%VER%/mysql-connector-j-%VER%.jar
if errorlevel 1 goto gagalunduh

:kompilasi
if not exist out mkdir out
javac -encoding UTF-8 -d out src\*.java
if errorlevel 1 exit /b 1
java -cp "out;%JAR%" %KELAS%
exit /b %errorlevel%

:tanpajdk
echo JDK belum terpasang atau belum masuk PATH. Pasang JDK 17 atau lebih baru, lalu buka terminal baru.
exit /b 1

:gagalunduh
if exist "%JAR%" del "%JAR%"
echo Gagal mengunduh driver. Periksa sambungan internet, atau unduh manual (lihat README.md).
exit /b 1
