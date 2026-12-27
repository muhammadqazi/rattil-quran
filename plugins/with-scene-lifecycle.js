// Adopts the UIScene life cycle, which iOS 27 requires: apps without a scene manifest
// assert at launch (`_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`).
// Expo ships `ExpoAppSceneDelegate`; this plugin wires the generated app to use it.
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

const SCENE_DELEGATE_CLASS = 'EXExpoAppSceneDelegate';

function withSceneManifest(config) {
  return withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: SCENE_DELEGATE_CLASS,
          },
        ],
      },
    };
    return cfg;
  });
}

function withSceneAwareAppDelegate(config) {
  return withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') {
      throw new Error('with-scene-lifecycle: expected a Swift AppDelegate.');
    }
    let src = cfg.modResults.contents;

    // 1. The scene delegate reads the React Native factory from the app delegate.
    const classDecl = 'class AppDelegate: ExpoAppDelegate {';
    if (src.includes(classDecl)) {
      src = src.replace(
        classDecl,
        'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {'
      );
    } else if (!src.includes('ExpoReactNativeFactoryProvider')) {
      throw new Error('with-scene-lifecycle: AppDelegate class declaration not found.');
    }

    // 2. The scene delegate creates the window and starts React Native, so the app delegate must not.
    const windowStart =
      /#if os\(iOS\) \|\| os\(tvOS\)\s*\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\s*\n\s*factory\.startReactNative\([\s\S]*?\)\s*\n#endif\s*\n/;
    if (windowStart.test(src)) {
      src = src.replace(
        windowStart,
        '    // Window creation and React Native start-up happen in ExpoAppSceneDelegate (UIScene life cycle).\n'
      );
    } else if (src.includes('UIWindow(frame: UIScreen.main.bounds)')) {
      throw new Error('with-scene-lifecycle: could not remove app-delegate window start-up.');
    }

    cfg.modResults.contents = src;
    return cfg;
  });
}

module.exports = function withSceneLifecycle(config) {
  return withSceneAwareAppDelegate(withSceneManifest(config));
};
