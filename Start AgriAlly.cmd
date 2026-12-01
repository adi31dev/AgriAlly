@echo off
cd /d "%~dp0"
if exist "%LOCALAPPDATA%\Python\pythoncore-3.14-64\python.exe" (
    "%LOCALAPPDATA%\Python\pythoncore-3.14-64\python.exe" serve.py --port 8765
) else (
    python serve.py --port 8765
)
if errorlevel 1 pause
