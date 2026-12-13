@echo off
cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" (
  echo Set up the backend first using README.md.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" update_residence_case_study.py
set "portfolio_update_exit=%errorlevel%"
pause
exit /b %portfolio_update_exit%
