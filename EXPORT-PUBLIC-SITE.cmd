@echo off
setlocal
cd /d "%~dp0"
py -3 export_published.py
if errorlevel 1 goto failed
if not exist "frontend\node_modules\.bin\vite.cmd" (
  call npm --prefix frontend ci
  if errorlevel 1 goto failed
)
call npm --prefix frontend run build:static
if errorlevel 1 goto failed
echo.
echo Public portfolio is ready in frontend\dist-static.
pause
exit /b 0

:failed
echo.
echo The public export did not complete. See the error above.
pause
exit /b 1
