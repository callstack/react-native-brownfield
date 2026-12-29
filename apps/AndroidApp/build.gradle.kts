// Top-level build file where you can add configuration options common to all sub-projects/modules.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.compose) apply false
}

// Temporary, for the Detox source project (wix/Detox#4999, see settings.gradle.kts).
extra["compileSdkVersion"] = 37
extra["targetSdkVersion"] = 36
extra["minSdkVersion"] = 24
extra["detoxKotlinVersion"] = libs.versions.kotlin.get()
extra["detoxReactNativeVersion"] = "0.89.1"

// Detox's own unit tests don't compile here, and E2E needs only its library, so its unit-test
// variants are not created (keeps `./gradlew test` and `./gradlew lint` working).
project(":detox") {
    plugins.withId("com.android.library") {
        extensions.configure<com.android.build.api.variant.LibraryAndroidComponentsExtension> {
            beforeVariants { variant ->
                variant.hostTests[com.android.build.api.variant.HostTestBuilder.UNIT_TEST_TYPE]
                    ?.enable = false
            }
        }
    }
}
