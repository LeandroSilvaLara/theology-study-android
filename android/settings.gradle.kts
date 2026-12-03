pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "PlanoTeologico2027"

include(":app")
include(":core:model")
include(":core:common")
include(":core:designsystem")
include(":core:ui")
include(":core:database")
include(":core:navigation")
include(":core:testing")
include(":feature:home")
include(":feature:lessons")
include(":feature:devotional")
include(":feature:calendar")
include(":feature:library")
include(":feature:assignments")
include(":feature:notes")
include(":feature:progress")
include(":feature:settings")
