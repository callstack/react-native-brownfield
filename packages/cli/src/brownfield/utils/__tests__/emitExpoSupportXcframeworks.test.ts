import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as childProcess from 'node:child_process';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ALL_EXPO_SUPPORT_XCFRAMEWORK_NAMES,
  emitExpoSupportXcframeworks,
} from '../emitExpoSupportXcframeworks.js';
import * as projectUtils from '../project.js';

vi.mock('node:child_process', () => ({
  execFileSync: vi.fn(),
}));

vi.mock('../project.js', async (importOriginal) => {
  const actual = await importOriginal<typeof projectUtils>();
  return {
    ...actual,
    getExpoSdkMajor: vi.fn(),
    getExpoIosUsePrecompiledModules: vi.fn(),
    isExpoProject: vi.fn(),
  };
});

function createSignedMockXcframework(rootDir: string, name: string) {
  const frameworkDir = path.join(
    rootDir,
    `${name}.xcframework`,
    'ios-arm64_x86_64-simulator',
    `${name}.framework`
  );
  fs.mkdirSync(path.join(frameworkDir, '_CodeSignature'), { recursive: true });
  fs.writeFileSync(path.join(frameworkDir, name), 'mock-binary');
  fs.writeFileSync(
    path.join(frameworkDir, '_CodeSignature', 'CodeResources'),
    'signature'
  );
}

function createAllRequiredExpoSupportXcframeworks(projectRoot: string) {
  for (const frameworkName of ALL_EXPO_SUPPORT_XCFRAMEWORK_NAMES) {
    const parentDir =
      frameworkName === 'ExpoModulesJSI'
        ? path.join(
            projectRoot,
            'node_modules',
            'expo-modules-jsi',
            'apple',
            'Products'
          )
        : [
              'SDWebImage',
              'SDWebImageSVGCoder',
              'SDWebImageWebPCoder',
              'SDWebImageAVIFCoder',
              'libavif',
            ].includes(frameworkName)
          ? path.join(projectRoot, 'ios', 'Pods', 'ExpoImage')
          : path.join(projectRoot, 'ios', 'Pods', frameworkName);

    createSignedMockXcframework(parentDir, frameworkName);
  }
}

describe('emitExpoSupportXcframeworks', () => {
  let tempDir: string;
  let projectRoot: string;
  let packageDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'emit-expo-support-xcframeworks-')
    );
    projectRoot = path.join(tempDir, 'project');
    packageDir = path.join(tempDir, 'package');
    fs.mkdirSync(projectRoot, { recursive: true });
    fs.mkdirSync(packageDir, { recursive: true });
    vi.clearAllMocks();
    vi.mocked(projectUtils.getExpoIosUsePrecompiledModules).mockReturnValue(
      undefined
    );
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('resolves and copies Expo SDK 56 support XCFrameworks from the expected sources', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(56);

    createAllRequiredExpoSupportXcframeworks(projectRoot);

    expect(
      emitExpoSupportXcframeworks({
        projectRoot,
        packageDir,
      })
    ).toBe(true);

    for (const frameworkName of ALL_EXPO_SUPPORT_XCFRAMEWORK_NAMES) {
      const copiedFrameworkDir = path.join(
        packageDir,
        `${frameworkName}.xcframework`,
        'ios-arm64_x86_64-simulator',
        `${frameworkName}.framework`
      );

      expect(fs.existsSync(path.join(copiedFrameworkDir, frameworkName))).toBe(
        true
      );
      expect(
        fs.existsSync(
          path.join(copiedFrameworkDir, '_CodeSignature', 'CodeResources')
        )
      ).toBe(false);

      expect(childProcess.execFileSync).toHaveBeenCalledWith(
        'codesign',
        [
          '--remove-signature',
          path.join(
            packageDir,
            `${frameworkName}.xcframework`,
            'ios-arm64_x86_64-simulator',
            `${frameworkName}.framework`,
            frameworkName
          ),
        ],
        expect.objectContaining({ stdio: 'pipe' })
      );
    }

    expect(childProcess.execFileSync).toHaveBeenCalled();
  });

  it('copies libdav1d.xcframework when expo-image bundles it (Expo SDK 58.1+)', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(58);

    createAllRequiredExpoSupportXcframeworks(projectRoot);
    createSignedMockXcframework(
      path.join(projectRoot, 'ios', 'Pods', 'ExpoImage'),
      'libdav1d'
    );

    expect(emitExpoSupportXcframeworks({ projectRoot, packageDir })).toBe(true);

    const copiedFrameworkDir = path.join(
      packageDir,
      'libdav1d.xcframework',
      'ios-arm64_x86_64-simulator',
      'libdav1d.framework'
    );
    expect(fs.existsSync(path.join(copiedFrameworkDir, 'libdav1d'))).toBe(true);
    expect(
      fs.existsSync(
        path.join(copiedFrameworkDir, '_CodeSignature', 'CodeResources')
      )
    ).toBe(false);
    expect(childProcess.execFileSync).toHaveBeenCalledWith(
      'codesign',
      ['--remove-signature', path.join(copiedFrameworkDir, 'libdav1d')],
      expect.objectContaining({ stdio: 'pipe' })
    );
  });

  it('skips libdav1d.xcframework without failing when expo-image does not bundle it', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(57);

    createAllRequiredExpoSupportXcframeworks(projectRoot);
    const onDegradeToSource = vi.fn();

    for (const usePrebuiltExpoExplicit of [true, false]) {
      expect(
        emitExpoSupportXcframeworks({
          projectRoot,
          packageDir,
          usePrebuiltExpo: true,
          usePrebuiltExpoExplicit,
          onDegradeToSource,
        })
      ).toBe(true);
    }

    expect(onDegradeToSource).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(packageDir, 'libdav1d.xcframework'))).toBe(
      false
    );
    expect(fs.existsSync(path.join(packageDir, 'libavif.xcframework'))).toBe(
      true
    );
  });

  it('copies symlinked XCFrameworks as real directories and leaves the link target untouched', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(56);

    createAllRequiredExpoSupportXcframeworks(projectRoot);

    // CocoaPods links expo-image's dependencies into node_modules.
    const linkPath = path.join(
      projectRoot,
      'ios',
      'Pods',
      'ExpoImage',
      'SDWebImage.xcframework'
    );
    const targetDir = path.join(
      projectRoot,
      'node_modules',
      'expo-image',
      'prebuilds',
      'release'
    );
    fs.rmSync(linkPath, { recursive: true, force: true });
    createSignedMockXcframework(targetDir, 'SDWebImage');
    fs.symlinkSync(path.join(targetDir, 'SDWebImage.xcframework'), linkPath);

    emitExpoSupportXcframeworks({ projectRoot, packageDir });

    const copiedXcframework = path.join(packageDir, 'SDWebImage.xcframework');
    expect(fs.lstatSync(copiedXcframework).isSymbolicLink()).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          copiedXcframework,
          'ios-arm64_x86_64-simulator',
          'SDWebImage.framework',
          'SDWebImage'
        )
      )
    ).toBe(true);
    expect(
      fs.existsSync(
        path.join(
          targetDir,
          'SDWebImage.xcframework',
          'ios-arm64_x86_64-simulator',
          'SDWebImage.framework',
          '_CodeSignature',
          'CodeResources'
        )
      )
    ).toBe(true);
  });

  it('emits only ExpoModulesJSI when prebuilt Expo support is disabled', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(56);

    createSignedMockXcframework(
      path.join(projectRoot, 'node_modules', 'expo-modules-jsi', 'apple', 'Products'),
      'ExpoModulesJSI'
    );

    expect(
      emitExpoSupportXcframeworks({
        projectRoot,
        packageDir,
        usePrebuiltExpo: false,
      })
    ).toBe(true);

    expect(
      fs.existsSync(
        path.join(
          packageDir,
          'ExpoModulesJSI.xcframework',
          'ios-arm64_x86_64-simulator',
          'ExpoModulesJSI.framework',
          'ExpoModulesJSI'
        )
      )
    ).toBe(true);
    expect(fs.existsSync(path.join(packageDir, 'ExpoFileSystem.xcframework'))).toBe(
      false
    );
    expect(fs.existsSync(path.join(packageDir, 'ExpoFont.xcframework'))).toBe(
      false
    );
    expect(
      fs.existsSync(path.join(packageDir, 'ExpoModulesCore.xcframework'))
    ).toBe(false);
  });

  it('fails clearly when ExpoFileSystem.xcframework is missing from Pods', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(56);

    createAllRequiredExpoSupportXcframeworks(projectRoot);
    fs.rmSync(
      path.join(
        projectRoot,
        'ios',
        'Pods',
        'ExpoFileSystem',
        'ExpoFileSystem.xcframework'
      ),
      { recursive: true, force: true }
    );

    expect(() =>
      emitExpoSupportXcframeworks({
        projectRoot,
        packageDir,
      })
    ).toThrow(
      'Expected Expo SDK 56+ XCFramework not found: ExpoFileSystem.xcframework at ios/Pods/ExpoFileSystem/ExpoFileSystem.xcframework'
    );
  });

  it('fails clearly when ExpoFont.xcframework is missing from Pods', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(56);

    createAllRequiredExpoSupportXcframeworks(projectRoot);
    fs.rmSync(
      path.join(projectRoot, 'ios', 'Pods', 'ExpoFont', 'ExpoFont.xcframework'),
      { recursive: true, force: true }
    );

    expect(() =>
      emitExpoSupportXcframeworks({
        projectRoot,
        packageDir,
      })
    ).toThrow(
      'Expected Expo SDK 56+ XCFramework not found: ExpoFont.xcframework at ios/Pods/ExpoFont/ExpoFont.xcframework'
    );
  });

  it('skips emission for non-Expo projects and Expo SDK < 56', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(false);

    expect(
      emitExpoSupportXcframeworks({
        projectRoot,
        packageDir,
      })
    ).toBe(false);

    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(55);

    expect(
      emitExpoSupportXcframeworks({
        projectRoot,
        packageDir,
      })
    ).toBe(false);

    expect(fs.readdirSync(packageDir)).toEqual([]);
    expect(childProcess.execFileSync).not.toHaveBeenCalled();
  });

  it('names both remedies and the usePrecompiledModules cause when prebuilts are missing', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(56);
    vi.mocked(projectUtils.getExpoIosUsePrecompiledModules).mockReturnValue(
      false
    );

    createAllRequiredExpoSupportXcframeworks(projectRoot);
    fs.rmSync(path.join(projectRoot, 'ios', 'Pods', 'ExpoFont'), {
      recursive: true,
      force: true,
    });

    const run = () =>
      emitExpoSupportXcframeworks({
        projectRoot,
        packageDir,
        usePrebuiltExpo: true,
        usePrebuiltExpoExplicit: true,
      });
    expect(run).toThrow(/--use-prebuilt-expo false/);
    expect(run).toThrow(/pod install/);
    expect(run).toThrow(/ios\.usePrecompiledModules to false/);
  });

  it('degrades to source builds instead of throwing when usePrebuiltExpo was inferred', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(56);

    createSignedMockXcframework(
      path.join(projectRoot, 'node_modules', 'expo-modules-jsi', 'apple', 'Products'),
      'ExpoModulesJSI'
    );
    const onDegradeToSource = vi.fn();

    expect(
      emitExpoSupportXcframeworks({
        projectRoot,
        packageDir,
        usePrebuiltExpo: true,
        usePrebuiltExpoExplicit: false,
        onDegradeToSource,
      })
    ).toBe(true);

    expect(onDegradeToSource).toHaveBeenCalledTimes(1);
    expect(fs.readdirSync(packageDir)).toEqual(['ExpoModulesJSI.xcframework']);
  });

  it('still throws when usePrebuiltExpo was explicit and prebuilts are missing', () => {
    vi.mocked(projectUtils.isExpoProject).mockReturnValue(true);
    vi.mocked(projectUtils.getExpoSdkMajor).mockReturnValue(56);

    createSignedMockXcframework(
      path.join(projectRoot, 'node_modules', 'expo-modules-jsi', 'apple', 'Products'),
      'ExpoModulesJSI'
    );

    expect(() =>
      emitExpoSupportXcframeworks({
        projectRoot,
        packageDir,
        usePrebuiltExpo: true,
        usePrebuiltExpoExplicit: true,
      })
    ).toThrow(/Expected Expo SDK 56\+ XCFramework not found/);
  });
});
