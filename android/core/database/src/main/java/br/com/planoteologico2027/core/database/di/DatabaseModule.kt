package br.com.planoteologico2027.core.database.di

import android.content.Context
import androidx.room.Room
import br.com.planoteologico2027.core.common.CurriculumJsonParser
import br.com.planoteologico2027.core.database.PlanoDatabase
import br.com.planoteologico2027.core.database.PlanoMigrations
import br.com.planoteologico2027.core.database.dao.CurriculumDao
import br.com.planoteologico2027.core.database.dao.DynamicPlanDao
import br.com.planoteologico2027.core.database.dao.EdTechDao
import br.com.planoteologico2027.core.database.dao.UserProgressDao
import br.com.planoteologico2027.core.database.repository.OfflineFirstPlanoRepository
import br.com.planoteologico2027.core.database.repository.PlanoRepository
import br.com.planoteologico2027.core.database.sync.CloudSyncGateway
import br.com.planoteologico2027.core.database.sync.SupabaseCloudSyncGateway
import dagger.Binds
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import okhttp3.OkHttpClient
import java.util.concurrent.TimeUnit
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object DatabaseProvidesModule {

    /**
     * Constrói o Room Database exclusivamente com migrações versionadas e não-destrutivas.
     * Jamais utiliza fallback destrutivo para proteger dados pessoais do estudante.
     */
    @Provides
    @Singleton
    fun providePlanoDatabase(@ApplicationContext context: Context): PlanoDatabase =
        Room.databaseBuilder(
            context,
            PlanoDatabase::class.java,
            PlanoDatabase.DATABASE_NAME
        )
            .addMigrations(
                PlanoMigrations.MIGRATION_1_2,
                PlanoMigrations.MIGRATION_2_3,
                PlanoMigrations.MIGRATION_3_4,
                PlanoMigrations.MIGRATION_4_5
            )
            .build()

    @Provides
    fun provideCurriculumDao(db: PlanoDatabase): CurriculumDao = db.curriculumDao()

    @Provides
    fun provideUserProgressDao(db: PlanoDatabase): UserProgressDao = db.userProgressDao()

    @Provides
    fun provideEdTechDao(db: PlanoDatabase): EdTechDao = db.edTechDao()

    @Provides
    fun provideDynamicPlanDao(db: PlanoDatabase): DynamicPlanDao = db.dynamicPlanDao()

    @Provides
    @Singleton
    fun provideCurriculumJsonParser(): CurriculumJsonParser = CurriculumJsonParser()

    @Provides
    @Singleton
    fun provideOkHttpClient(): OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class DatabaseBindsModule {

    @Binds
    @Singleton
    abstract fun bindPlanoRepository(impl: OfflineFirstPlanoRepository): PlanoRepository

    @Binds
    @Singleton
    abstract fun bindCloudSyncGateway(impl: SupabaseCloudSyncGateway): CloudSyncGateway
}
