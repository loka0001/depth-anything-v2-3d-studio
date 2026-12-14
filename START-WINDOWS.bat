@echo off
cd /d "%~dp0"
echo Starting Depth Anything V2 3D Studio...
echo.

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 serve.py
    goto :end
)

where python >nul 2>nul
if %errorlevel%==0 (
    python serve.py
    goto :end
)

where node >nul 2>nul
if %errorlevel%==0 (
    node serve.mjs
    goto :end
)

echo ERROR: Please install Python 3 (python.org) or Node.js (nodejs.org) to launch the local server.
pause

:end
