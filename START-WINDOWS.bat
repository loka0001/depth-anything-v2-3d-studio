@echo off
cd /d "%~dp0"
echo Starting Depth Anything V2 3D Studio...
echo.

REM Prefer Node.js if installed (fast, built-in MIME types)
node -v >nul 2>nul
if %errorlevel%==0 (
    node serve.mjs
    goto :done
)

REM Otherwise verify real Python 3 (avoids Windows Store stub)
py -3 --version >nul 2>nul
if %errorlevel%==0 (
    py -3 serve.py
    goto :done
)

python --version >nul 2>nul
if %errorlevel%==0 (
    python serve.py
    goto :done
)

echo ERROR: Neither Node.js nor Python 3 was found on this PC.
echo Install Python 3 from https://www.python.org/downloads/ (check "Add Python to PATH")
echo OR Node.js from https://nodejs.org/ and double-click START-WINDOWS.bat again.

:done
echo.
pause
