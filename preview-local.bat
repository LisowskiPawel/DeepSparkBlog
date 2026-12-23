@echo off
cd /d "%~dp0"

if exist ".tools\hugo\hugo.exe" (
  ".tools\hugo\hugo.exe" server --bind 127.0.0.1 --renderToMemory %*
) else (
  hugo server --bind 127.0.0.1 --renderToMemory %*
)
