@echo off
rem Windows. Pakai:  jalankan.bat HaloSwing   lalu   jalankan.bat
setlocal
cd /d "%~dp0"
set KELAS=%1
if "%KELAS%"=="" set KELAS=Main

where javac >nul 2>nul
if errorlevel 1 goto tanpajdk

if not exist out mkdir out
javac -encoding UTF-8 -d out src\*.java
if errorlevel 1 exit /b 1
java -cp out %KELAS%
exit /b %errorlevel%

:tanpajdk
echo JDK belum terpasang atau belum masuk PATH. Pasang JDK 17 atau lebih baru, lalu buka terminal baru.
exit /b 1
