---
'@callstack/react-native-brownfield': patch
---

Fix the iOS build of the React Native (non-Expo) host on React Native 0.89 by removing the `sourceURL(for:)` override that React Native 0.89 dropped from `RCTDefaultReactNativeFactoryDelegate`. On React Native 0.82 and newer (New Architecture only) the factory loads the bundle from `bundleURL()`, so nothing changes there. The iOS host no longer supports React Native 0.81 or older with the legacy architecture.
