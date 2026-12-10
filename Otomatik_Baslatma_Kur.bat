@echo off
chcp 65001 > nul
title Stream Deck Otomatik Baslatma Kurulumu

echo ================================================================
echo        STREAM DECK - OTOMATIK BASLATMA KURULUMU
echo ================================================================
echo.
echo Bilgisayariniz her acildiginda Stream Deck sunucusunun
echo arka planda sessizce baslamasi saglaniyor...
echo.

set "PROJECT_DIR=%~dp0"
set "STARTUP_FOLDER=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "OLD_VBS=%STARTUP_FOLDER%\StreamDeck_Otomatik_Baslat.vbs"
set "SHORTCUT_PATH=%STARTUP_FOLDER%\StreamDeck.lnk"

:: Eski hatali vbs dosyasi varsa temizle
if exist "%OLD_VBS%" del /f /q "%OLD_VBS%" >nul 2>&1

:: PowerShell ile Baslangic klasorune dogru calisma diziniyle kisayol olustur
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$s = $ws.CreateShortcut('%SHORTCUT_PATH%'); " ^
  "if (Test-Path '%PROJECT_DIR%StreamDeck.exe') { " ^
  "  $s.TargetPath = '%PROJECT_DIR%StreamDeck.exe'; " ^
  "  $s.WorkingDirectory = '%PROJECT_DIR%'; " ^
  "} elseif (Test-Path '%PROJECT_DIR%dist\StreamDeck\StreamDeck.exe') { " ^
  "  $s.TargetPath = '%PROJECT_DIR%dist\StreamDeck\StreamDeck.exe'; " ^
  "  $s.WorkingDirectory = '%PROJECT_DIR%dist\StreamDeck'; " ^
  "} else { " ^
  "  $s.TargetPath = 'wscript.exe'; " ^
  "  $s.Arguments = '\"%PROJECT_DIR%Baslat_Sessiz.vbs\"'; " ^
  "  $s.WorkingDirectory = '%PROJECT_DIR%'; " ^
  "}; " ^
  "$s.Save()"

if %ERRORLEVEL% EQU 0 (
    echo [BASARILI] Stream Deck baslangica eklendi!
    echo Bilgisayariniz her acildiginda Stream Deck otomatik calisacak,
    echo telefonunuz hicbir ayar yapmadan dogrudan baglanacaktir.
) else (
    echo [HATA] Baslangic kisayolu olusturulamadi.
)

echo.
echo ================================================================
pause
