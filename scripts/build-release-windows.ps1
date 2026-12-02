param(
  [ValidateSet('APK', 'AAB')]
  [string]$ReleaseType = 'APK',
  [string]$KeystorePath = 'private-signing\plano-teologico-release.jks',
  [string]$KeyAlias = 'plano-teologico',
  [switch]$AllowOfflineOnly
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
  Write-Host 'Plano Teológico 2027 — compilação de lançamento' -ForegroundColor Cyan

  $node = Get-Command node -ErrorAction SilentlyContinue
  if (-not $node) { throw 'Node.js 22 ou superior não foi encontrado.' }
  $nodeMajor = [int]((node -p "process.versions.node.split('.')[0]").Trim())
  if ($nodeMajor -lt 22) { throw "Capacitor 8 exige Node.js 22+. Encontrado: $(node -v)" }

  $javaText = (& java -version 2>&1 | Out-String)
  if ($javaText -notmatch '21\.') { throw 'Use o JDK 21 fornecido/recomendado pelo Android Studio (Gradle JDK = 21).' }

  $sdk = $env:ANDROID_SDK_ROOT
  if (-not $sdk) { $sdk = $env:ANDROID_HOME }
  if (-not $sdk -or -not (Test-Path (Join-Path $sdk 'platforms\android-36\android.jar'))) {
    throw 'Android SDK Platform 36 não encontrado. Instale Android 16 / API 36 no SDK Manager e configure ANDROID_SDK_ROOT.'
  }

  $envFile = Join-Path $root '.env'
  $cloudReady = $false
  if (Test-Path $envFile) {
    $envText = Get-Content $envFile -Raw
    $urlOK = $envText -match '(?m)^\s*VITE_SUPABASE_URL=https://[^\s#]+'
    $keyOK = $envText -match '(?m)^\s*VITE_SUPABASE_ANON_KEY=(?!SUA_CHAVE|\s*$)[^\s#]+'
    $cloudReady = $urlOK -and $keyOK
  }
  if (-not $cloudReady -and -not $AllowOfflineOnly) {
    throw 'Para a versão pública com sincronização, configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env. Para gerar somente um APK offline de validação, use -AllowOfflineOnly.'
  }
  if (-not $cloudReady) { Write-Warning 'Compilação offline: contas e sincronização em nuvem ficarão indisponíveis.' }

  if (-not $AllowOfflineOnly) {
    $privacyFile = Join-Path $root 'public\politica-de-privacidade.html'
    $deletionFile = Join-Path $root 'public\solicitar-exclusao.html'
    if (-not (Test-Path $privacyFile) -or -not (Test-Path $deletionFile)) {
      throw 'As páginas públicas de privacidade e exclusão de conta não foram encontradas.'
    }
    $publicPages = (Get-Content $privacyFile -Raw) + (Get-Content $deletionFile -Raw)
    if ($publicPages -match '\[[A-Z_ÁÉÍÓÚÂÊÔÃÕÇ /-]+\]') {
      throw 'Preencha todos os campos entre colchetes nas páginas public/politica-de-privacidade.html e public/solicitar-exclusao.html antes da versão pública.'
    }
    if (-not (Test-Path (Join-Path $root 'supabase\functions\delete-account\index.ts'))) {
      throw 'A função segura de exclusão de conta está ausente.'
    }
  }

  $keystore = $KeystorePath
  if (-not [System.IO.Path]::IsPathRooted($keystore)) { $keystore = Join-Path $root $keystore }
  if (-not (Test-Path $keystore)) {
    throw "Keystore não encontrado: $keystore. Execute scripts\create-release-keystore-windows.ps1 primeiro."
  }

  if (-not (Test-Path 'node_modules\.bin\vite.cmd') -or -not (Test-Path 'node_modules\.bin\tsc.cmd')) {
    Write-Host 'Instalando dependências npm...' -ForegroundColor Yellow
    npm install
    if ($LASTEXITCODE -ne 0) { throw 'npm install falhou.' }
  }

  Write-Host 'Validando a planilha e compilando a aplicação web...' -ForegroundColor Yellow
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Build web/TypeScript falhou.' }

  if (-not (Test-Path 'android')) {
    Write-Host 'Gerando a plataforma Android...' -ForegroundColor Yellow
    npx cap add android
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível gerar a plataforma Android.' }
  }

  npx cap sync android
  if ($LASTEXITCODE -ne 0) { throw 'Capacitor sync falhou.' }

  $variables = Join-Path $root 'android\variables.gradle'
  if (Test-Path $variables) {
    $variablesText = Get-Content $variables -Raw
    if ($variablesText -notmatch 'targetSdkVersion\s*=\s*36') {
      throw 'O projeto Android não está configurado para targetSdkVersion 36. Confira android\variables.gradle antes da publicação.'
    }
  } else {
    throw 'android\variables.gradle não encontrado; não foi possível confirmar a API de destino.'
  }

  $storeSecure = Read-Host 'Senha da keystore' -AsSecureString
  $keySecure = Read-Host 'Senha da chave (alias)' -AsSecureString
  $bstrStore = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($storeSecure)
  $bstrKey = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($keySecure)
  try {
    $env:ANDROID_KEYSTORE_PATH = (Resolve-Path $keystore).Path
    $env:ANDROID_KEYSTORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstrStore)
    $env:ANDROID_KEY_ALIAS = $KeyAlias
    $env:ANDROID_KEY_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstrKey)
    $env:ANDROID_RELEASE_TYPE = $ReleaseType

    Write-Host "Compilando versão assinada: $ReleaseType ..." -ForegroundColor Yellow
    npx cap build android --androidreleasetype $ReleaseType --signing-type apksigner
    if ($LASTEXITCODE -ne 0) { throw 'A compilação Android falhou. Verifique o primeiro erro do Gradle.' }
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstrStore)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstrKey)
    Remove-Item Env:ANDROID_KEYSTORE_PATH -ErrorAction SilentlyContinue
    Remove-Item Env:ANDROID_KEYSTORE_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:ANDROID_KEY_ALIAS -ErrorAction SilentlyContinue
    Remove-Item Env:ANDROID_KEY_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:ANDROID_RELEASE_TYPE -ErrorAction SilentlyContinue
  }

  if ($ReleaseType -eq 'APK') {
    $outDir = Join-Path $root 'android\app\build\outputs\apk\release'
    $artifact = Get-ChildItem $outDir -Filter '*.apk' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  } else {
    $outDir = Join-Path $root 'android\app\build\outputs\bundle\release'
    $artifact = Get-ChildItem $outDir -Filter '*.aab' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  }
  if (-not $artifact) { throw "O Gradle terminou mas o artefato $ReleaseType não foi localizado em $outDir." }

  $hash = (Get-FileHash $artifact.FullName -Algorithm SHA256).Hash
  Write-Host ''
  Write-Host 'ARTEFATO DE LANÇAMENTO GERADO' -ForegroundColor Green
  Write-Host $artifact.FullName -ForegroundColor Green
  Write-Host "SHA-256: $hash" -ForegroundColor Green
  if ($ReleaseType -eq 'AAB') {
    Write-Host 'AAB pronto para upload na Play Console, sujeito à revisão de metadados e políticas.' -ForegroundColor Yellow
  } else {
    Write-Host 'APK assinado. Faça testes de instalação/atualização em aparelhos reais antes da distribuição.' -ForegroundColor Yellow
  }
} finally {
  Pop-Location
}
