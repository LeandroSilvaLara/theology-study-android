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

        fun isPlaceholder(raw: String): Boolean {
            val lower = raw.trim().lowercase()
            return lower.contains("seu-projeto") ||
                lower.contains("sua-chave") ||
                lower.contains("cole_seu") ||
                lower.contains("your-project") ||
                lower.contains("your-anon-key") ||
                lower.contains("placeholder")
        }

        fun isForbiddenSupabaseSecret(raw: String): Boolean {
            val trimmed = raw.trim()
            val lower = trimmed.lowercase()
            if (lower.startsWith("sb_secret_") || lower.contains("sb_secret_") || lower.contains("service_role")) {
                return true
            }
            val parts = trimmed.split(".")
            if (parts.size == 3 && parts[0].startsWith("eyJ")) {
                val decoded = runCatching {
                    String(java.util.Base64.getUrlDecoder().decode(parts[1]), Charsets.UTF_8)
                }.getOrNull().orEmpty()
                if (decoded.contains("\"role\":\"service_role\"", ignoreCase = true) ||
                    decoded.contains("\"role\": \"service_role\"", ignoreCase = true)
                ) {
                    return true
                }
            }
            return false
        }

        val rawSupabaseUrl = (project.findProperty("SUPABASE_URL") as? String
            ?: System.getenv("SUPABASE_URL")
            ?: System.getenv("VITE_SUPABASE_URL")
            ?: "").trim().trimEnd('/')
        val rawSupabaseAnonKey = (project.findProperty("SUPABASE_ANON_KEY") as? String
            ?: System.getenv("SUPABASE_ANON_KEY")
            ?: System.getenv("VITE_SUPABASE_ANON_KEY")
            ?: "").trim()
        val rawGoogleWebClientId = (project.findProperty("GOOGLE_WEB_CLIENT_ID") as? String
            ?: System.getenv("GOOGLE_WEB_CLIENT_ID")
            ?: System.getenv("VITE_GOOGLE_WEB_CLIENT_ID")
            ?: "").trim()

        require(!isForbiddenSupabaseSecret(rawSupabaseAnonKey)) {
            "Chave privada do Supabase (sb_secret_ ou service_role) não pode ser embutida no APK Android."
        }

        val supabaseUrl = if (isPlaceholder(rawSupabaseUrl)) "" else rawSupabaseUrl
        val supabaseAnonKey = if (isPlaceholder(rawSupabaseAnonKey)) "" else rawSupabaseAnonKey
        val googleWebClientId = if (isPlaceholder(rawGoogleWebClientId)) "" else rawGoogleWebClientId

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
