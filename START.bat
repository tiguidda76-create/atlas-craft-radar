@echo off
title Atlas Craft Radar — The Marrakech Collective
echo Starting Atlas Craft Radar Backend (port 8095)...
start "Atlas Craft Radar API" cmd /k "cd /d %~dp0backend && python server.py"
timeout /t 2 /nobreak >nul
echo Starting Atlas Craft Radar Frontend (port 5173)...
start "Atlas Craft Radar UI" cmd /k "cd /d %~dp0 && npm run dev"
timeout /t 3 /nobreak >nul
start http://localhost:5173
