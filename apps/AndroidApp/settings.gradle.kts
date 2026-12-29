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
        mavenLocal()
        maven {
            url = uri("${rootDir}/node_modules/detox/Detox-android")
        }
        google()
        mavenCentral()
    }
}

rootProject.name = "Android Brownfield App"
include(":app")

// Detox is built from source with .yarn/patches/detox-*.patch, because the released Detox does not
// work with React Native 0.89 (wix/Detox#4999). Remove once Detox ships a fix, together with the
// patch: resolution in package.json, the Detox block in build.gradle.kts and the :detox lines in
// app/build.gradle.kts (back to androidTestImplementation("com.wix:detox:+")). Until then the
// Detox-android repository above is unused.
include(":detox")
project(":detox").projectDir = file("node_modules/detox/android/detox")
