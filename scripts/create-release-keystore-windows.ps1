$ErrorActionPreference = 'Stop'

Write-Host 'Plano Teológico 2027 — criação da chave de assinatura' -ForegroundColor Cyan

if (-not (Get-Command keytool -ErrorAction SilentlyContinue)) {
  throw 'keytool não encontrado. Instale o JDK pelo Android Studio ou configure JAVA_HOME.'
}

$root = Split-Path -Parent $PSScriptRoot
$signingDir = Join-Path $root 'private-signing'
New-Item -ItemType Directory -Force -Path $signingDir | Out-Null
$keystore = Join-Path $signingDir 'plano-teologico-release.jks'
$alias = 'plano-teologico'

if (Test-Path $keystore) {
  throw "A chave já existe em $keystore. Não a sobrescrevi para evitar perder a capacidade de atualizar o aplicativo."
}

Write-Host ''
Write-Host 'ATENÇÃO: guarde o arquivo JKS e as duas senhas em locais seguros.' -ForegroundColor Yellow
Write-Host 'Sem a mesma chave não será possível assinar atualizações compatíveis do APK distribuído.' -ForegroundColor Yellow
Write-Host 'O keytool pedirá as senhas no terminal; elas não serão gravadas no script.' -ForegroundColor Yellow
Write-Host ''

& keytool -genkeypair -v `
  -keystore $keystore `
  -alias $alias `
  -keyalg RSA `
  -keysize 4096 `
  -validity 10000 `
  -dname 'CN=Plano Teologico 2027, OU=Aplicativo Android, O=Plano Teologico, C=BR'

if ($LASTEXITCODE -ne 0 -or -not (Test-Path $keystore)) {
  throw 'Não foi possível criar a chave de assinatura.'
}

Write-Host "Chave criada: $keystore" -ForegroundColor Green
Write-Host "Alias: $alias" -ForegroundColor Green
Write-Host 'Faça duas cópias seguras do JKS e registre as senhas num gerenciador de senhas.' -ForegroundColor Yellow
