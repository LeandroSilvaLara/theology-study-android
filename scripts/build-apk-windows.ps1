$ErrorActionPreference = 'Stop'

Write-Host 'Plano Teológico 2027 — preparação do APK Android' -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js 22 ou superior não foi encontrado. Instale o Node.js e reinicie o PowerShell.'
}
$nodeMajor = [int]((node -p "process.versions.node.split('.')[0]").Trim())
if ($nodeMajor -lt 22) {
  throw "Node.js 22+ é necessário para Capacitor 8. Versão encontrada: $(node -v)"
}

if (-not (Test-Path 'node_modules')) {
  Write-Host 'Instalando dependências…' -ForegroundColor Yellow
  npm install
}

Write-Host 'Validando dados e compilando a versão web…' -ForegroundColor Yellow
npm run build

if (-not (Test-Path 'android')) {
  Write-Host 'Criando o projeto Android Capacitor…' -ForegroundColor Yellow
  npx cap add android
}

Write-Host 'Sincronizando o projeto Android…' -ForegroundColor Yellow
npx cap sync android

Push-Location android
try {
  Write-Host 'Compilando APK debug…' -ForegroundColor Yellow
  .\gradlew.bat assembleDebug
} finally {
  Pop-Location
}

$apk = Join-Path (Get-Location) 'android\app\build\outputs\apk\debug\app-debug.apk'
if (Test-Path $apk) {
  Write-Host "APK gerado: $apk" -ForegroundColor Green
} else {
  throw 'A compilação terminou sem localizar app-debug.apk. Verifique a saída do Gradle.'
}
