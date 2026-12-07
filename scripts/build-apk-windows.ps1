$ErrorActionPreference = 'Stop'

Write-Host 'Plano Teológico 2027 — compilação nativa do APK Android (Debug)' -ForegroundColor Cyan

$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
  $javaCmd = Get-Command java -ErrorAction SilentlyContinue
  if (-not $javaCmd) {
    throw 'JDK 17 não foi encontrado no PATH. Instale o JDK 17 (Temurin ou JetBrains/Android Studio) e reinicie o PowerShell.'
  }

  $sdk = $env:ANDROID_SDK_ROOT
  if (-not $sdk) { $sdk = $env:ANDROID_HOME }
  if (-not $sdk -or -not (Test-Path (Join-Path $sdk 'platforms\android-35\android.jar'))) {
    throw 'Android SDK Platform 35 não encontrado. Instale Android 15 (API 35) no SDK Manager e configure ANDROID_SDK_ROOT.'
  }

  if (Get-Command node -ErrorAction SilentlyContinue) {
    Write-Host 'Validando integridade do currículo oficial 2027...' -ForegroundColor Yellow
    node scripts\validate-plan-data.mjs
  }

  Push-Location (Join-Path $root 'android')
  try {
    $hasWrapperJar = Test-Path 'gradle\wrapper\gradle-wrapper.jar'
    Write-Host 'Compilando APK Debug nativo (:app:assembleDebug)...' -ForegroundColor Yellow
    if ($hasWrapperJar) {
      .\gradlew.bat :app:assembleDebug --stacktrace --no-daemon
    } elseif (Get-Command gradle -ErrorAction SilentlyContinue) {
      gradle :app:assembleDebug --stacktrace --no-daemon
    } else {
      throw 'android\gradle\wrapper\gradle-wrapper.jar está ausente e o comando gradle não está instalado no PATH. Instale o Gradle 8.10.2 ou abra a pasta android/ no Android Studio.'
    }
    if ($LASTEXITCODE -ne 0) { throw 'A compilação Gradle falhou.' }
  } finally {
    Pop-Location
  }

  $apk = Join-Path $root 'android\app\build\outputs\apk\debug\app-debug.apk'
  if (Test-Path $apk) {
    $hash = (Get-FileHash $apk -Algorithm SHA256).Hash
    Write-Host "APK Debug gerado: $apk" -ForegroundColor Green
    Write-Host "SHA-256: $hash" -ForegroundColor Green
  } else {
    throw 'A compilação terminou sem localizar app-debug.apk. Verifique a saída do Gradle.'
  }
} finally {
  Pop-Location
}
