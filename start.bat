
@echo off
title BeautyFlow CRM 2.0

cd /d "%~dp0"

if not exist "backend\data" mkdir "backend\data"
if not exist "backend\backups" mkdir "backend\backups"

if not exist "backend\venv" (
    echo Creating Python environment...
    py -3 -m venv backend\venv
)

call backend\venv\Scripts\activate.bat

echo Installing backend requirements...
pip install -r backend\requirements.txt

if "%BEAUTYFLOW_SECRET%"=="" (
    echo ERROR: BEAUTYFLOW_SECRET is not configured.
    echo Set a private persistent secret before starting.
    pause
    exit /b 1
)

if not exist "frontend\node_modules" (
    echo Installing frontend...
    cd frontend
    call npm install
    cd ..
)

start "BeautyFlow Backend" cmd /k "cd /d %~dp0backend && venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"

timeout /t 3 /nobreak >nul

start "BeautyFlow Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

timeout /t 3 /nobreak >nul

start http://127.0.0.1:5173

echo BeautyFlow CRM started.
