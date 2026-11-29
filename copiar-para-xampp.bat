@echo off
chcp 65001 >nul
REM Meio a Meio com Razão (v1.17.0) — copia o app e a API para o XAMPP (C:\xampp\htdocs\meioameio)
REM Rode com duplo clique. Pode rodar de novo sempre que houver versão nova:
REM config.php, config-email.php e a pasta privado (códigos do modo simulado) já existentes são mantidos.
set "DEST=C:\xampp\htdocs\meioameio"
if not exist "C:\xampp\htdocs" (
  echo Nao encontrei C:\xampp\htdocs. Instale o XAMPP em C:\xampp ou ajuste a linha DEST neste arquivo.
  pause & exit /b 1
)
robocopy "%~dp0app" "%DEST%" /E /NFL /NDL /NJH /NJS
robocopy "%~dp0servidor\api" "%DEST%\api" /E /XF config.php config-email.php emails.log /NFL /NDL /NJH /NJS
if not exist "%DEST%\api\config.php" copy "%~dp0servidor\api\config.php" "%DEST%\api\config.php" >nul
if not exist "%DEST%\api\config-email.php" copy "%~dp0servidor\api\config-email.php" "%DEST%\api\config-email.php" >nul
echo.
echo Pronto! Com Apache e MySQL ligados no XAMPP, abra no notebook:  http://localhost/meioameio
echo No celular (mesmo Wi-Fi), troque "localhost" pelo IP do notebook (comando: ipconfig).
echo.
echo Para enviar os codigos por e-mail, preencha o Gmail em:
echo   %DEST%\api\config-email.php
echo Sem isso o servidor fica em modo simulado: os codigos ficam em %DEST%\api\privado\emails.log
echo.
echo Seguranca: se ainda nao fez, rode tambem o criar-usuario-mysql.bat (uma vez) para o app usar um usuario do MySQL com senha.
pause
