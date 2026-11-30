@echo off
chcp 65001 >nul
cd /d "%~dp0"
node build.mjs
echo.
echo _site フォルダの中身をFTPでアップロードしてください。
pause
