# Meio a Meio com Razão (v1.17.1) — ZERAR o banco: apaga todas as tabelas e recomeça do zero
# Antes de apagar, salva um backup completo em api\privado\backups (aparece em Ajustes para baixar).
# Depois, ao abrir o app, ele cria as tabelas de novo (sem tabelas repetidas) e pede para criar o administrador.
# Rode pelo zerar-banco.bat (duplo clique).

$ErrorActionPreference = 'Stop'
$bin   = 'C:\xampp\mysql\bin'
$mysql = Join-Path $bin 'mysql.exe'
$dump  = Join-Path $bin 'mysqldump.exe'
$api   = 'C:\xampp\htdocs\meioameio\api'
$cfg   = Join-Path $api 'config.php'
$pasta = Join-Path $api 'privado\backups'

function Parar($msg){ Write-Host ""; Write-Host $msg -ForegroundColor Red; Read-Host "Aperte Enter para sair"; exit 1 }
if (-not (Test-Path $mysql) -or -not (Test-Path $dump)) { Parar "Não encontrei o MySQL do XAMPP em $bin." }

# nome do banco: o que estiver no config.php (padrão meioameio)
$banco = 'meioameio'
if (Test-Path $cfg) { $m = [regex]::Match([IO.File]::ReadAllText($cfg), "'db_nome'\s*=>\s*'([^']+)'"); if ($m.Success) { $banco = $m.Groups[1].Value } }

Write-Host "ZERAR o banco '$banco' do Meio a Meio com Razão" -ForegroundColor Yellow
Write-Host "Isto APAGA usuários, carteiras, lançamentos e perfis. Antes, um backup completo é salvo em:"
Write-Host "  $pasta"
Write-Host ""
$ok = Read-Host "Para continuar, digite APAGAR (em maiúsculas)"
if ($ok -cne 'APAGAR') { Parar "Cancelado. Nada foi alterado." }
$root = Read-Host "Senha do root do MySQL (se nunca colocou senha, só aperte Enter)"
$auth = @('-u', 'root', '-h', '127.0.0.1'); if ($root) { $auth = @("-p$root") + $auth }

& $mysql @auth --batch -e 'SELECT 1' *> $null
if ($LASTEXITCODE -ne 0) { Parar "Não consegui entrar no MySQL como root. Confira se o MySQL está ligado e a senha." }

# 1) backup completo antes de apagar
New-Item -ItemType Directory -Force -Path $pasta | Out-Null
$arquivo = Join-Path $pasta ("meioameio-antigas-zerar-" + (Get-Date -Format 'yyyy-MM-dd-HHmmss') + ".sql")
& $dump @auth --databases $banco --default-character-set=utf8mb4 --single-transaction --routines "--result-file=$arquivo" 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $arquivo) -or (Get-Item $arquivo).Length -lt 100) { Parar "O backup falhou, então NADA foi apagado." }
Write-Host "Backup salvo: $arquivo" -ForegroundColor Green

# 2) apaga e recria o banco vazio (as permissões do usuário 'meioameio' continuam valendo)
& $mysql @auth --batch -e "DROP DATABASE IF EXISTS ``$banco``; CREATE DATABASE ``$banco`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { Parar "Não consegui recriar o banco. O backup está em $arquivo." }

Write-Host ""
Write-Host "Pronto! O banco '$banco' está vazio." -ForegroundColor Green
Write-Host "  1. Abra http://localhost/meioameio (Ctrl+F5): o app cria as tabelas e pede para criar o administrador."
Write-Host "  2. Nos celulares, entre de novo (o login antigo deixou de existir)."
Write-Host "  3. Para desfazer: phpMyAdmin > Importar > $arquivo"
Read-Host "Aperte Enter para sair"
