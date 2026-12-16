@echo off
rem Starts the Porteurs helper in the background (no window). Put a shortcut to this file in shell:startup.
where pythonw >nul 2>nul || (
  echo Python is not installed. In PowerShell run:  winget install -e --id Python.Python.3.13 --scope user
  echo Then double-click this file again.
  pause
  exit /b 1
)
start "" pythonw "%~dp0porteurs-helper.py"
