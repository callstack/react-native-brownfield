---
'@callstack/brownfield-cli': patch
'@callstack/react-native-brownfield': patch
---

Support React Native 0.89: seed the core iOS and Android platforms when loading the Community CLI config, because react-native no longer ships react-native.config.js. The scaffold now emits the com.facebook.hermes:hermes-android coordinate for React Native 0.84 and newer, the Hermes version is read from react-native also when it is hoisted to a monorepo root, and the generated Android packaging module sets the Kotlin JVM target with the compilerOptions DSL, because Kotlin 2.3 (React Native 0.89) rejects kotlinOptions.jvmTarget.
