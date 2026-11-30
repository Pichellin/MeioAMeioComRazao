# Meio a Meio com Razão (v1.17.0) — cria o usuário "meioameio" no MySQL do XAMPP e atualiza o config.php
# O XAMPP vem com o usuário root SEM senha. Este script cria um usuário só do app, com senha forte gerada aqui,
# com acesso apenas ao banco "meioameio". O root e o phpMyAdmin continuam funcionando como antes.
# Rode pelo criar-usuario-mysql.bat (duplo clique).

$ErrorActionPreference = 'Stop'
$mysql = 'C:\xampp\mysql\bin\mysql.exe'
$cfg   = 'C:\xampp\htdocs\meioameio\api\config.php'

function Parar($msg){ Write-Host ""; Write-Host $msg -ForegroundColor Red; Read-Host "Aperte Enter para sair"; exit 1 }

if (-not (Test-Path $mysql)) { Parar "Não encontrei $mysql. O XAMPP está instalado em C:\xampp?" }
if (-not (Test-Path $cfg))   { Parar "Não encontrei $cfg. Rode antes o copiar-para-xampp.bat." }

Write-Host "Meio a Meio com Razão - criar o usuário 'meioameio' no MySQL" -ForegroundColor Cyan
Write-Host "O MySQL precisa estar ligado no XAMPP Control Panel."
Write-Host ""
$root = Read-Host "Senha do root do MySQL (se nunca colocou senha, só aperte Enter)"

function MySql([string]$usuario, [string]$senha, [string]$sql){
  $parametros = @('-u', $usuario, '-h', '127.0.0.1', '--batch', '-e', ($sql -replace "`r?`n", ' '))
  if ($senha) { $parametros = @("-p$senha") + $parametros }
  $saida = & $mysql @parametros 2>&1
  return @{ ok = ($LASTEXITCODE -eq 0); saida = ($saida | Out-String) }
}

$t = MySql 'root' $root 'SELECT 1'
if (-not $t.ok) { Parar "Não consegui entrar no MySQL como root. Confira se o MySQL está ligado e a senha do root.`n$($t.saida)" }

# senha forte só com letras e números (não precisa decorar: fica guardada no config.php)
$senha = 'Mm' + [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N').Substring(0, 8)

$sql = @"
CREATE DATABASE IF NOT EXISTS meioameio CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'meioameio'@'localhost' IDENTIFIED BY '$senha';
CREATE USER IF NOT EXISTS 'meioameio'@'127.0.0.1' IDENTIFIED BY '$senha';
ALTER USER 'meioameio'@'localhost' IDENTIFIED BY '$senha';
ALTER USER 'meioameio'@'127.0.0.1' IDENTIFIED BY '$senha';
GRANT ALL PRIVILEGES ON meioameio.* TO 'meioameio'@'localhost';
GRANT ALL PRIVILEGES ON meioameio.* TO 'meioameio'@'127.0.0.1';
FLUSH PRIVILEGES;
"@
$r = MySql 'root' $root $sql
if (-not $r.ok) { Parar "O MySQL recusou a criação do usuário:`n$($r.saida)" }

$v = MySql 'meioameio' $senha 'USE meioameio; SELECT 1'
if (-not $v.ok) { Parar "O usuário foi criado, mas o teste de acesso falhou. O config.php NÃO foi alterado.`n$($v.saida)" }

# guarda uma cópia do config.php e troca só as linhas do usuário e da senha
$copia = "$cfg.antes-usuario-mysql.bak"
Copy-Item $cfg $copia -Force
$texto = [IO.File]::ReadAllText($cfg)
$texto = [regex]::Replace($texto, "'db_usuario'\s*=>\s*'[^']*'", "'db_usuario' => 'meioameio'")
$texto = [regex]::Replace($texto, "'db_senha'\s*=>\s*'[^']*'", "'db_senha'   => '$senha'")
[IO.File]::WriteAllText($cfg, $texto, (New-Object System.Text.UTF8Encoding($false)))

Write-Host ""
Write-Host "Pronto! O app agora usa o usuário 'meioameio' com senha." -ForegroundColor Green
Write-Host "  - config.php atualizado (cópia do anterior: $copia)"
Write-Host "  - o root e o phpMyAdmin continuam como estavam"
Write-Host "Abra o app e confira: em Ajustes > Servidor e usuários aparece 'Banco: usuário meioameio'."
Write-Host "Para voltar atrás: apague o config.php e renomeie a cópia .bak para config.php."
Read-Host "Aperte Enter para sair"
