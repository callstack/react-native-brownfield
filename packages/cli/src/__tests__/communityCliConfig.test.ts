import fs from 'node:fs';

import { afterEach, describe, expect, it } from 'vitest';

import { loadCommunityCliConfig } from '../communityCliConfig.js';
import { createCommunityCliFixture } from './fixtures/communityCliFixture.js';

describe('loadCommunityCliConfig', () => {
  let tempDir: string | null = null;

  afterEach(() => {
    if (tempDir) {
      fs.rmSync(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('detects the iOS and Android projects when react-native ships no react-native.config.js (RN 0.89+)', () => {
    tempDir = createCommunityCliFixture({
      reactNativeDeclaresPlatforms: false,
    });

    const config = loadCommunityCliConfig({ projectRoot: tempDir });

    expect(config.project.ios?.xcodeProject?.name).toBe(
      'FixtureApp.xcodeproj'
    );
    expect(config.project.android?.packageName).toBe('com.fixtureapp');
  });

  it('links native dependencies on both platforms on RN 0.89+', () => {
    tempDir = createCommunityCliFixture({
      reactNativeDeclaresPlatforms: false,
    });

    const { platforms } =
      loadCommunityCliConfig({ projectRoot: tempDir }).dependencies[
        'fake-native-lib'
      ];

    expect(platforms.ios).not.toBeNull();
    expect(platforms.ios).toBeDefined();
    expect(platforms.android).not.toBeNull();
    expect(platforms.android).toBeDefined();
  });

  it('limits the result to selectedPlatform', () => {
    tempDir = createCommunityCliFixture({
      reactNativeDeclaresPlatforms: false,
    });

    const config = loadCommunityCliConfig({
      projectRoot: tempDir,
      selectedPlatform: 'ios',
    });

    expect(config.project.ios).toBeDefined();
    expect(config.project.android).toBeUndefined();
  });

  it('lets platforms declared by react-native win over the seeded ones (RN 0.88 and older)', () => {
    tempDir = createCommunityCliFixture({ reactNativeDeclaresPlatforms: true });

    const config = loadCommunityCliConfig({ projectRoot: tempDir });
    const { platforms } = config.dependencies['fake-native-lib'];

    expect(config.project.android?.packageName).toBe(
      'com.declared.by.reactnative'
    );
    expect(config.project.ios?.xcodeProject?.name).toBe(
      'FixtureApp.xcodeproj'
    );
    expect(platforms.ios).not.toBeNull();
    expect(platforms.android).not.toBeNull();
  });
});
