import cliConfigImport from '@react-native-community/cli-config';
import {
  dependencyConfig as androidDependencyConfig,
  projectConfig as androidProjectConfig,
} from '@react-native-community/cli-config-android';
import {
  getDependencyConfig as getAppleDependencyConfig,
  getProjectConfig as getAppleProjectConfig,
} from '@react-native-community/cli-config-apple';
import type { Config } from '@react-native-community/cli-types';

type LoadConfig = (options: {
  projectRoot?: string;
  selectedPlatform?: string;
  platforms?: Config['platforms'];
}) => Config;

// `@react-native-community/cli-config` is CommonJS. Depending on the module
// settings of whoever compiles this file (this package uses `bundler`, the
// create-react-native-brownfield package `NodeNext`), the default import is
// either the function or the module object with the function on `.default`.
const cliConfigModule = cliConfigImport as unknown as
  | LoadConfig
  | { default: LoadConfig };
const loadConfig: LoadConfig =
  typeof cliConfigModule === 'function'
    ? cliConfigModule
    : cliConfigModule.default;

/**
 * The iOS and Android platforms that `@react-native-community/cli` 21 passes to
 * `loadConfig`. React Native 0.89 no longer declares them in its own
 * `react-native.config.js`, so without them the config has no `project.ios`,
 * no `project.android` and no linked native dependencies.
 *
 * The cast mirrors the CLI: the platform packages' functions return `null`,
 * while `PlatformConfig` models these return values as `void`.
 */
export function getCoreCommunityCliPlatforms(): Config['platforms'] {
  return {
    ios: {
      projectConfig: getAppleProjectConfig({ platformName: 'ios' }),
      dependencyConfig: getAppleDependencyConfig({ platformName: 'ios' }),
    },
    android: {
      projectConfig: androidProjectConfig,
      dependencyConfig: androidDependencyConfig,
    },
  } as unknown as Config['platforms'];
}

/**
 * Loads the React Native Community CLI config of a project. Platforms declared
 * by the project or its dependencies (such as `react-native` 0.88 and older)
 * take precedence over the core platforms passed here.
 */
export function loadCommunityCliConfig({
  projectRoot,
  selectedPlatform,
}: {
  projectRoot: string;
  selectedPlatform?: 'ios' | 'android';
}): Config {
  return loadConfig({
    projectRoot,
    selectedPlatform,
    platforms: getCoreCommunityCliPlatforms(),
  });
}
