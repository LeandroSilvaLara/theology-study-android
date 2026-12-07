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
  Write-Host 'Plano Teológico 2027 — compilação nativa de lançamento (Kotlin + Compose + Gradle)' -ForegroundColor Cyan

  $javaText = (& java -version 2>&1 | Out-String)
  if ($javaText -notmatch '17\.') {
    Write-Warning "Recomendado JDK 17 (Temurin/Android Studio). Versão detectada: $javaText"
  }

  $sdk = $env:ANDROID_SDK_ROOT
  if (-not $sdk) { $sdk = $env:ANDROID_HOME }
  if (-not $sdk -or -not (Test-Path (Join-Path $sdk 'platforms\android-35\android.jar'))) {
    throw 'Android SDK Platform 35 não encontrado. Instale Android 15 / API 35 no SDK Manager e configure ANDROID_SDK_ROOT.'
  }

  $envFile = Join-Path $root '.env'
  if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
      if ($_ -match '^\s*(VITE_SUPABASE_URL|VITE_SUPABASE_ANON_KEY|VITE_GOOGLE_WEB_CLIENT_ID|SUPABASE_URL|SUPABASE_ANON_KEY|GOOGLE_WEB_CLIENT_ID)=(.+)$') {
        $k = $Matches[1].Trim()
        $v = $Matches[2].Trim()
        if ($k -eq 'VITE_SUPABASE_URL') { $env:SUPABASE_URL = $v }
        if ($k -eq 'VITE_SUPABASE_ANON_KEY') { $env:SUPABASE_ANON_KEY = $v }
        if ($k -eq 'VITE_GOOGLE_WEB_CLIENT_ID') { $env:GOOGLE_WEB_CLIENT_ID = $v }
        if ($k -eq 'SUPABASE_URL') { $env:SUPABASE_URL = $v }
        if ($k -eq 'SUPABASE_ANON_KEY') { $env:SUPABASE_ANON_KEY = $v }
        if ($k -eq 'GOOGLE_WEB_CLIENT_ID') { $env:GOOGLE_WEB_CLIENT_ID = $v }
      }
    }
  }

  $cloudReady = ($env:SUPABASE_URL -match '^https://') -and (-not [string]::IsNullOrWhiteSpace($env:SUPABASE_ANON_KEY))
  if (-not $cloudReady -and -not $AllowOfflineOnly) {
    throw 'Configure SUPABASE_URL, SUPABASE_ANON_KEY e GOOGLE_WEB_CLIENT_ID no .env (ou passe -AllowOfflineOnly para build 100% offline).'
  }
  if (-not $cloudReady) {
    Write-Warning 'Compilação offline: login com Google e sincronização em nuvem ficarão desativados neste APK/AAB.'
  }

  $keystore = $KeystorePath
  if (-not [System.IO.Path]::IsPathRooted($keystore)) { $keystore = Join-Path $root $keystore }
  if (-not (Test-Path $keystore)) {
    throw "Keystore não encontrado: $keystore. Execute scripts\create-release-keystore-windows.ps1 primeiro."
  }

  if (Get-Command node -ErrorAction SilentlyContinue) {
    Write-Host 'Validando currículo oficial 2027...' -ForegroundColor Yellow
    node scripts\validate-plan-data.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Validação curricular falhou.' }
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

    $gradleTask = if ($ReleaseType -eq 'AAB') { ':app:bundleRelease' } else { ':app:assembleRelease' }
    Push-Location (Join-Path $root 'android')
    try {
      $hasWrapperJar = Test-Path 'gradle\wrapper\gradle-wrapper.jar'
      Write-Host "Compilando versão nativa assinada ($gradleTask)..." -ForegroundColor Yellow
      if ($hasWrapperJar) {
        .\gradlew.bat testDebugUnitTest $gradleTask --stacktrace --no-daemon
      } elseif (Get-Command gradle -ErrorAction SilentlyContinue) {
        gradle testDebugUnitTest $gradleTask --stacktrace --no-daemon
      } else {
        throw 'gradle-wrapper.jar ausente e comando gradle indisponível no PATH.'
      }
      if ($LASTEXITCODE -ne 0) { throw 'A compilação Android nativa falhou.' }
    } finally {
      Pop-Location
    }
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstrStore)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstrKey)
    Remove-Item Env:ANDROID_KEYSTORE_PATH -ErrorAction SilentlyContinue
    Remove-Item Env:ANDROID_KEYSTORE_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:ANDROID_KEY_ALIAS -ErrorAction SilentlyContinue
    Remove-Item Env:ANDROID_KEY_PASSWORD -ErrorAction SilentlyContinue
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
  Write-Host 'ARTEFATO ANDROID NATIVO GERADO' -ForegroundColor Green
  Write-Host $artifact.FullName -ForegroundColor Green
  Write-Host "SHA-256: $hash" -ForegroundColor Green
} finally {
  Pop-Location
}
