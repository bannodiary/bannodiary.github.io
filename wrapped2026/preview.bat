@echo off
chcp 65001 >nul
REM Banno Wrapped 2026 - local preview (nothing goes to the web)
REM   preview.bat            this computer only
REM   preview.bat phone      also phones on the same Wi-Fi
REM   preview.bat build      rebuild films from private\ first (add "phone" too if you like)
REM Close the window to stop.
cd /d "%~dp0.."

set PORT=8026
set BIND=127.0.0.1
set WANT_PHONE=
for %%x in (%*) do if /i "%%x"=="phone" set WANT_PHONE=1
for %%x in (%*) do if /i "%%x"=="build" python wrapped2026\tools\build_wrapped.py
if defined WANT_PHONE set BIND=0.0.0.0

echo.
echo  Banno Wrapped 2026 - local preview
echo  ----------------------------------
echo  This computer : http://localhost:%PORT%/wrapped2026/?test
if not defined WANT_PHONE goto :serve
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do call :show_ip %%a
echo.
echo  Anyone on this Wi-Fi can open it while this window is open.
echo  On the phone the live camera needs https: use the "choose photo" button,
echo  which can still open the camera.

:serve
echo.
echo  Close this window to stop.
echo.
start "" "http://localhost:%PORT%/wrapped2026/?test"
python -m http.server %PORT% --bind %BIND%
pause
goto :eof

:show_ip
echo  Phone, same Wi-Fi : http://%1:%PORT%/wrapped2026/?test
goto :eof
