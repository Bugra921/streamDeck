@echo off
chcp 65001 > nul
title Stream Deck Sunucusu

echo ================================================================
echo           STREAM DECK - KABLOSUZ YEREL SUNUCU
echo ================================================================
echo.

set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

:: 1. Eger hazir StreamDeck.exe varsa dogrudan calistir (Python gerekmez)
if exist "%SCRIPT_DIR%StreamDeck.exe" (
    echo [BILGI] StreamDeck.exe calistiriliyor...
    start "" "%SCRIPT_DIR%StreamDeck.exe"
    goto :end
)

if exist "%SCRIPT_DIR%dist\StreamDeck\StreamDeck.exe" (
    echo [BILGI] StreamDeck.exe calistiriliyor...
    start "" "%SCRIPT_DIR%dist\StreamDeck\StreamDeck.exe"
    goto :end
)

:: 2. StreamDeck.exe yoksa Python ile calistir
echo [BILGI] Python ile sunucu baslatiliyor...

python --version >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    start "" pythonw server.py
    goto :end
)

py --version >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    start "" pyw server.py
    goto :end
)

:: 3. Python hic bulunamazsa
echo.
echo ================================================================
echo [HATA] Sisteminizde Python veya StreamDeck.exe bulunamadi!
echo.
echo Eger Python yuklediyseniz:
echo 1. Kurulum yaparken 'Add python.exe to PATH' kutucugunu isaretleyin.
echo 2. Gerekli kutuphaneleri kurun: pip install -r requirements.txt
echo 3. Veya Releases sayfasindan hazir StreamDeck.exe surumunu indirin.
echo ================================================================
echo.
pause

:end
