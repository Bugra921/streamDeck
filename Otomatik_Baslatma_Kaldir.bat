@echo off
chcp 65001 > nul
title Stream Deck Otomatik Baslatmayi Kaldir

echo ================================================================
echo        STREAM DECK - OTOMATIK BASLATMAYI KALDIR
echo ================================================================
echo.

set "STARTUP_FOLDER=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "OLD_VBS=%STARTUP_FOLDER%\StreamDeck_Otomatik_Baslat.vbs"
set "SHORTCUT_PATH=%STARTUP_FOLDER%\StreamDeck.lnk"

set "FOUND=0"
if exist "%OLD_VBS%" (
    del /f /q "%OLD_VBS%"
    set "FOUND=1"
)
if exist "%SHORTCUT_PATH%" (
    del /f /q "%SHORTCUT_PATH%"
    set "FOUND=1"
)

if "%FOUND%"=="1" (
    echo [BASARILI] Otomatik baslatma basariyla kaldirildi.
) else (
    echo [BILGI] Zaten otomatik baslatma kaydi bulunamadi.
)

echo.
echo ================================================================
pause
