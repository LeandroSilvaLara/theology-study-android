plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.ksp)
    alias(libs.plugins.hilt)
}

android {
    namespace = "br.com.planoteologico2027.core.database"
    compileSdk = 35

    defaultConfig {
        minSdk = 24
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        val supabaseUrl = (project.findProperty("SUPABASE_URL") as? String
            ?: System.getenv("SUPABASE_URL")
            ?: System.getenv("VITE_SUPABASE_URL")
            ?: "").trim().trimEnd('/')
        val supabaseAnonKey = (project.findProperty("SUPABASE_ANON_KEY") as? String
            ?: System.getenv("SUPABASE_ANON_KEY")
            ?: System.getenv("VITE_SUPABASE_ANON_KEY")
            ?: "").trim()
        val googleWebClientId = (project.findProperty("GOOGLE_WEB_CLIENT_ID") as? String
            ?: System.getenv("GOOGLE_WEB_CLIENT_ID")
            ?: System.getenv("VITE_GOOGLE_WEB_CLIENT_ID")
            ?: "").trim()

        require(!supabaseAnonKey.contains("service_role", ignoreCase = true)) {
            "Chave administrativa service_role não pode ser embutida no APK Android."
        }

        fun escapeBuildConfig(raw: String): String =
            raw.replace("\\", "\\\\").replace("\"", "\\\"")

        buildConfigField("String", "SUPABASE_URL", "\"${escapeBuildConfig(supabaseUrl)}\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"${escapeBuildConfig(supabaseAnonKey)}\"")
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"${escapeBuildConfig(googleWebClientId)}\"")
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    sourceSets {
        getByName("androidTest") {
            assets.srcDir(rootProject.file("app/src/main/assets"))
            assets.srcDir("$projectDir/schemas")
        }
    }
}

ksp {
    arg("room.schemaLocation", "$projectDir/schemas")
}

dependencies {
    implementation(project(":core:model"))
    implementation(project(":core:common"))

    coreLibraryDesugaring(libs.desugar.jdk.libs)

    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)

    implementation(libs.androidx.datastore.preferences)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.kotlinx.coroutines.core)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.okhttp)
    implementation(libs.androidx.credentials)
    implementation(libs.androidx.credentials.play.services.auth)
    implementation(libs.googleid)

    implementation(libs.hilt.android)
    ksp(libs.hilt.compiler)

    testImplementation(libs.junit)
    testImplementation(libs.truth)
    testImplementation(libs.kotlinx.coroutines.test)
    androidTestImplementation(libs.androidx.room.testing)
    androidTestImplementation(libs.androidx.test.ext.junit)
    androidTestImplementation(libs.truth)
    androidTestImplementation(libs.kotlinx.coroutines.test)
}
