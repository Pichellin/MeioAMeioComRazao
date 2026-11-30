@echo off
chcp 65001 >nul
REM Meio a Meio com Razão (v1.17.1) — ZERA o banco do app (faz backup antes) para recomeçar sem tabelas repetidas
REM Rode com duplo clique, com o MySQL ligado no XAMPP Control Panel.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ferramentas\zerar-banco.ps1"
