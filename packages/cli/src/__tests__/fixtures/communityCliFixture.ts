import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);

function writeFile(root: string, relativePath: string, contents: string) {
  const filePath = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents);
}

/**
 * The `react-native.config.js` that `react-native` 0.88 and older ships: it
 * declares the iOS and Android platforms itself. The Android project config
 * overrides `packageName`, so tests can tell these platforms apart from the
 * ones passed to `@react-native-community/cli-config`.
 */
function getReactNative088Config(): string {
  const apple = JSON.stringify(
    require.resolve('@react-native-community/cli-config-apple')
  );
  const android = JSON.stringify(
    require.resolve('@react-native-community/cli-config-android')
  );

  return `const apple = require(${apple});
const android = require(${android});

module.exports = {
  platforms: {
    ios: {
      projectConfig: apple.getProjectConfig({ platformName: 'ios' }),
      dependencyConfig: apple.getDependencyConfig({ platformName: 'ios' }),
    },
    android: {
      projectConfig: (root, config) => ({
        ...android.projectConfig(root, config),
        packageName: 'com.declared.by.reactnative',
      }),
      dependencyConfig: android.dependencyConfig,
    },
  },
};
`;
}

/**
 * Creates a React Native app with one native dependency in a temporary
 * directory and returns its path. The caller removes it.
 */
export function createCommunityCliFixture({
  reactNativeDeclaresPlatforms,
}: {
  reactNativeDeclaresPlatforms: boolean;
}): string {
  const root = fs.mkdtempSync(
    path.join(os.tmpdir(), 'brownfield-community-cli-')
  );

  writeFile(
    root,
    'package.json',
    JSON.stringify({
      name: 'fixture-app',
      version: '1.0.0',
      dependencies: {
        'react-native': '0.89.1',
        'fake-native-lib': '1.0.0',
      },
    })
  );

  writeFile(
    root,
    'node_modules/react-native/package.json',
    JSON.stringify({ name: 'react-native', version: '0.89.1' })
  );
  if (reactNativeDeclaresPlatforms) {
    writeFile(
      root,
      'node_modules/react-native/react-native.config.js',
      getReactNative088Config()
    );
  }

  writeFile(
    root,
    'node_modules/fake-native-lib/package.json',
    JSON.stringify({ name: 'fake-native-lib', version: '1.0.0' })
  );
  writeFile(
    root,
    'node_modules/fake-native-lib/fake-native-lib.podspec',
    "Pod::Spec.new do |s|\n  s.name = 'fake-native-lib'\nend\n"
  );
  writeFile(
    root,
    'node_modules/fake-native-lib/android/build.gradle',
    "apply plugin: 'com.android.library'\n"
  );
  writeFile(
    root,
    'node_modules/fake-native-lib/android/src/main/AndroidManifest.xml',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.fakenativelib" />\n'
  );
  writeFile(
    root,
    'node_modules/fake-native-lib/android/src/main/java/com/fakenativelib/FakeNativeLibPackage.kt',
    'package com.fakenativelib\n\nimport com.facebook.react.ReactPackage\n\nclass FakeNativeLibPackage : ReactPackage\n'
  );

  writeFile(root, 'ios/FixtureApp.xcodeproj/project.pbxproj', '');
  writeFile(root, 'ios/Podfile', "target 'FixtureApp' do\nend\n");

  writeFile(
    root,
    'android/settings.gradle',
    "rootProject.name = 'FixtureApp'\ninclude ':app'\n"
  );
  writeFile(
    root,
    'android/app/build.gradle',
    'android {\n    namespace "com.fixtureapp"\n}\n'
  );
  writeFile(
    root,
    'android/app/src/main/AndroidManifest.xml',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android" />\n'
  );

  return root;
}
