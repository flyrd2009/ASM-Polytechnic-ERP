@echo off
cd /d "%~dp0.."
if not exist logs mkdir logs
node scripts\backupErp.js >> logs\backup.log 2>&1
