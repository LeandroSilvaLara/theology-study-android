# Keep Kotlin Serialization DTOs for JSON backup and Supabase sync contracts
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt

-keep,includedescriptorclasses class br.com.planoteologico2027.core.model.**$$serializer { *; }
-keepclassmembers class br.com.planoteologico2027.core.model.** {
    *** Companion;
}
-keepclasseswithmembers class br.com.planoteologico2027.core.model.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class br.com.planoteologico2027.core.database.sync.**$$serializer { *; }
