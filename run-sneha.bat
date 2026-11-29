@echo off
cd /d C:\Users\HP\sih
start "SNEHA Vite Server" cmd /k "npm run dev -- --host 127.0.0.1 --port 5175 --strictPort"
timeout /t 3 /nobreak >nul
start "" http://127.0.0.1:5175/
