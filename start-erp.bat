@echo off
title ASM Polytechnic ERP Launcher
echo Starting Backend (port 5001) and Frontend in separate windows...

start "ASM ERP Backend" /D "%~dp0backend" cmd /k npm start
timeout /t 5 /nobreak >nul
start "ASM ERP Frontend" /D "%~dp0frontend" cmd /k npm run dev

echo Done. Dono alag windows mein chal rahe hain.
