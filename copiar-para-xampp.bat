@echo off
chcp 65001 >nul
REM Meio a Meio com Razão — copia o app e a API para o XAMPP (C:\xampp\htdocs\meioameio)
REM Rode com duplo clique. Pode rodar de novo sempre que houver versão nova; o config.php já existente é mantido.
set "DEST=C:\xampp\htdocs\meioameio"
if not exist "C:\xampp\htdocs" (
  echo Nao encontrei C:\xampp\htdocs. Instale o XAMPP em C:\xampp ou ajuste a linha DEST neste arquivo.
  pause & exit /b 1
)
robocopy "%~dp0app" "%DEST%" /E /NFL /NDL /NJH /NJS
robocopy "%~dp0servidor\api" "%DEST%\api" /E /XF config.php /NFL /NDL /NJH /NJS
if not exist "%DEST%\api\config.php" copy "%~dp0servidor\api\config.php" "%DEST%\api\config.php" >nul
echo.
echo Pronto! Com Apache e MySQL ligados no XAMPP, abra no notebook:  http://localhost/meioameio
echo No celular (mesmo Wi-Fi), troque "localhost" pelo IP do notebook (comando: ipconfig).
pause
