@rem ##########################################################################
@rem  Gradle startup script for Windows (Gradle 8.10.2 wrapper)
@rem ##########################################################################
@if "%DEBUG%"=="" @echo off
setlocal

set DIRNAME=%~dp0
if "%DIRNAME%"=="" set DIRNAME=.
set APP_HOME=%DIRNAME%
set WRAPPER_JAR=%APP_HOME%gradle\wrapper\gradle-wrapper.jar

if not exist "%WRAPPER_JAR%" (
    echo ERRO: "%WRAPPER_JAR%" nao encontrado.
    echo Execute "gradle wrapper --gradle-version 8.10.2" em uma maquina com Gradle/JDK 17 ou abra a pasta android/ no Android Studio.
    exit /b 1
)

if defined JAVA_HOME (
    set JAVA_EXE=%JAVA_HOME%\bin\java.exe
) else (
    set JAVA_EXE=java.exe
)

"%JAVA_EXE%" -Xmx256m -Xms64m %GRADLE_OPTS% "-Dorg.gradle.appname=gradlew.bat" -classpath "%WRAPPER_JAR%" org.gradle.wrapper.GradleWrapperMain %*
endlocal
