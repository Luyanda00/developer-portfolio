@echo off
cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" (
  echo Set up the backend first using README.md.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" main.py
