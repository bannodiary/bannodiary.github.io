@echo off
rem TIPH Interactive. Copyright (c) 2026 Bannobrave Studio
rem System design and hiring: bannodiary.brave@gmail.com, 095-0377955
rem Changing the program needs the owner's permission code. Terms are at the end of system\start.ps1
if not exist "%~dp0system\start.ps1" goto missing
attrib +h +s "%~dp0system" >nul 2>&1
start "" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0system\start.ps1"
exit /b
:missing
chcp 65001 >nul
echo.
echo   โปรดแตกไฟล์ zip ก่อน แล้วเปิด TIPH Interactive จากโฟลเดอร์ที่แตกแล้ว
echo   Please extract the zip file first.
echo.
pause
