---
'@callstack/brownfield-cli': patch
---

Ship `libdav1d.xcframework` with the prebuilt Expo support XCFrameworks when expo-image bundles it (Expo SDK 58.1 and later). Without it, the host app crashed at launch with `Library not loaded: @rpath/libdav1d.framework/libdav1d`. Older expo-image versions that do not bundle it are unaffected.
