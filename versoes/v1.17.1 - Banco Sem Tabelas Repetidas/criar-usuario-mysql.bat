@echo off
chcp 65001 >nul
REM Meio a Meio com Razão (v1.17.0) — cria o usuário "meioameio" no MySQL do XAMPP (com senha) e atualiza o config.php
REM Rode com duplo clique, com o MySQL ligado no XAMPP Control Panel, depois do copiar-para-xampp.bat.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ferramentas\criar-usuario-mysql.ps1"
