@echo off
chcp 65001 > nul
title AudioSwitcher Derleyici

echo ================================================================
echo          AudioSwitcher.cs -> AudioSwitcher.exe Derleyici
echo ================================================================
echo.

set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"

if not exist "%CSC%" (
    echo [HATA] .NET Framework C# derleyicisi ^(csc.exe^) bulunamadi!
    pause
    exit /b 1
)

echo [BILGI] Derleniyor: AudioSwitcher.cs ...
"%CSC%" /nologo /optimize+ /out:AudioSwitcher.exe AudioSwitcher.cs

if %ERRORLEVEL% EQU 0 (
    echo [BASARILI] AudioSwitcher.exe basariyla olusturuldu!
) else (
    echo [HATA] Derleme basarisiz oldu.
)

echo.
pause
