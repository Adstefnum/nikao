// iOS blocking setup for prebuild: entitlements for Screen Time (FamilyControls),
// the DNS-over-HTTPS profile (Network Extension "DNS Settings") and the shared app
// group, plus two app extensions copied from plugins/ios/:
//   NikaoContentBlocker  Safari content blocker (rules written by the app)
//   NikaoShield          the screen iOS shows over a blocked app or site
// Hand-written instead of @bacons/apple-targets to avoid a new dependency.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withEntitlementsPlist, withXcodeProject, withInfoPlist } = require('expo/config-plugins');

const GROUP = 'group.com.nikao.app';
const DEPLOYMENT_TARGET = '16.4';

// NIKAO_SCREEN_TIME=0: no FamilyControls (Apple must approve it for TestFlight/App Store).
// The app then ships with the DNS filter and the Safari blocker only, and no Shield extension.
const SCREEN_TIME = process.env.NIKAO_SCREEN_TIME !== '0';

const TARGETS = [
  {
    name: 'NikaoContentBlocker',
    suffix: 'ContentBlocker',
    files: ['ContentBlockerRequestHandler.swift'],
    resources: ['blockerList.json'],
    extension: { NSExtensionPointIdentifier: 'com.apple.Safari.content-blocker', NSExtensionPrincipalClass: '$(PRODUCT_MODULE_NAME).ContentBlockerRequestHandler' },
    entitlements: { 'com.apple.security.application-groups': [GROUP] },
  },
  {
    name: 'NikaoShield',
    suffix: 'Shield',
    files: ['ShieldConfigurationExtension.swift'],
    resources: ['shield.png'], // the emblem, shown as the shield's icon
    extension: { NSExtensionPointIdentifier: 'com.apple.ManagedSettingsUI.shield-configuration-service', NSExtensionPrincipalClass: '$(PRODUCT_MODULE_NAME).ShieldConfigurationExtension' },
    entitlements: { 'com.apple.developer.family-controls': true, 'com.apple.security.application-groups': [GROUP] },
  },
].filter((t) => SCREEN_TIME || t.name !== 'NikaoShield');

const plist = (obj) => {
  const v = (x, ind) => {
    const pad = '\t'.repeat(ind);
    if (Array.isArray(x)) return `<array>\n${x.map((e) => `${pad}\t${v(e, ind + 1)}`).join('\n')}\n${pad}</array>`;
    if (typeof x === 'boolean') return x ? '<true/>' : '<false/>';
    if (typeof x === 'object') return `<dict>\n${Object.entries(x).map(([k, e]) => `${pad}\t<key>${k}</key>\n${pad}\t${v(e, ind + 1)}`).join('\n')}\n${pad}</dict>`;
    return `<string>${x}</string>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n${v(obj, 0)}\n</plist>\n`;
};

const withEntitlements = (config) =>
  withEntitlementsPlist(config, (cfg) => {
    if (SCREEN_TIME) cfg.modResults['com.apple.developer.family-controls'] = true;
    else delete cfg.modResults['com.apple.developer.family-controls'];
    cfg.modResults['com.apple.developer.networking.networkextension'] = ['dns-settings'];
    cfg.modResults['com.apple.security.application-groups'] = [GROUP];
    return cfg;
  });

const withFiles = (config) =>
  withDangerousMod(config, [
    'ios',
    (cfg) => {
      const root = cfg.modRequest.platformProjectRoot;
      for (const t of TARGETS) {
        const dir = path.join(root, t.name);
        fs.mkdirSync(dir, { recursive: true });
        for (const f of [...t.files, ...t.resources]) fs.copyFileSync(path.join(__dirname, 'ios', t.name, f), path.join(dir, f));
        fs.writeFileSync(
          path.join(dir, 'Info.plist'),
          plist({
            CFBundleDevelopmentRegion: '$(DEVELOPMENT_LANGUAGE)',
            CFBundleDisplayName: t.name === 'NikaoShield' ? 'Nikao Shield' : 'Nikao',
            CFBundleExecutable: '$(EXECUTABLE_NAME)',
            CFBundleIdentifier: '$(PRODUCT_BUNDLE_IDENTIFIER)',
            CFBundleInfoDictionaryVersion: '6.0',
            CFBundleName: '$(PRODUCT_NAME)',
            CFBundlePackageType: '$(PRODUCT_BUNDLE_PACKAGE_TYPE)',
            CFBundleShortVersionString: cfg.version ?? '1.0.0',
            CFBundleVersion: cfg.ios?.buildNumber ?? '1',
            NSExtension: t.extension,
          }),
        );
        fs.writeFileSync(path.join(dir, `${t.name}.entitlements`), plist(t.entitlements));
      }
      return cfg;
    },
  ]);

const withTargets = (config) =>
  withXcodeProject(config, (cfg) => {
    const proj = cfg.modResults;
    const appId = cfg.ios?.bundleIdentifier;
    const objects = proj.hash.project.objects;
    // xcode's addTarget assumes these sections exist.
    objects.PBXTargetDependency = objects.PBXTargetDependency || {};
    objects.PBXContainerItemProxy = objects.PBXContainerItemProxy || {};

    const mainSettings = Object.values(proj.pbxXCBuildConfigurationSection()).find((c) => c.buildSettings?.PRODUCT_BUNDLE_IDENTIFIER?.replace(/"/g, '') === appId)?.buildSettings ?? {};

    for (const t of TARGETS) {
      if (proj.pbxTargetByName(t.name)) continue;
      const group = proj.addPbxGroup([...t.files, ...t.resources, 'Info.plist', `${t.name}.entitlements`], t.name, t.name);
      const mainGroup = proj.getFirstProject().firstProject.mainGroup;
      proj.addToPbxGroup(group.uuid, mainGroup);

      const target = proj.addTarget(t.name, 'app_extension', t.name, `${appId}.${t.suffix}`);
      proj.addBuildPhase(t.files, 'PBXSourcesBuildPhase', 'Sources', target.uuid);
      proj.addBuildPhase(t.resources, 'PBXResourcesBuildPhase', 'Resources', target.uuid);
      proj.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid);

      for (const c of Object.values(proj.pbxXCBuildConfigurationSection())) {
        if (c.buildSettings?.PRODUCT_NAME !== `"${t.name}"`) continue;
        Object.assign(c.buildSettings, {
          INFOPLIST_FILE: `${t.name}/Info.plist`,
          CODE_SIGN_ENTITLEMENTS: `${t.name}/${t.name}.entitlements`,
          CODE_SIGN_STYLE: 'Automatic',
          IPHONEOS_DEPLOYMENT_TARGET: DEPLOYMENT_TARGET,
          TARGETED_DEVICE_FAMILY: '"1,2"',
          SWIFT_VERSION: '5.0',
          CLANG_ENABLE_MODULES: 'YES',
          APPLICATION_EXTENSION_API_ONLY: 'YES',
          GENERATE_INFOPLIST_FILE: 'NO',
          SDKROOT: 'iphoneos',
          ...(mainSettings.DEVELOPMENT_TEAM ? { DEVELOPMENT_TEAM: mainSettings.DEVELOPMENT_TEAM } : {}),
        });
      }
    }

    // addTarget makes one "Copy Files" phase per extension but puts every .appex in the
    // first. Keep that one as "Embed App Extensions" (PlugIns), drop the empty ones and
    // move it right after Resources: after the script phases Xcode reports a cycle.
    const app = proj.getFirstTarget().firstTarget;
    const phases = objects.PBXCopyFilesBuildPhase ?? {};
    for (const [key, phase] of Object.entries(phases)) {
      if (typeof phase !== 'object' || (phase.name !== '"Copy Files"' && phase.name !== 'Copy Files')) continue;
      app.buildPhases = app.buildPhases.filter((p) => p.value !== key);
      if (!phase.files?.length) {
        delete phases[key];
        delete phases[`${key}_comment`];
        continue;
      }
      phase.dstSubfolderSpec = 13;
      phase.name = '"Embed App Extensions"';
      phases[`${key}_comment`] = 'Embed App Extensions';
      const at = app.buildPhases.findIndex((p) => p.comment === 'Resources') + 1;
      app.buildPhases.splice(at || app.buildPhases.length, 0, { value: key, comment: 'Embed App Extensions' });
    }
    return cfg;
  });

const withIpad = (config) =>
  withInfoPlist(config, (cfg) => {
    // iPad: all orientations (the layout is a centred column), as App Store review expects.
    cfg.modResults['UISupportedInterfaceOrientations~ipad'] = [
      'UIInterfaceOrientationPortrait',
      'UIInterfaceOrientationPortraitUpsideDown',
      'UIInterfaceOrientationLandscapeLeft',
      'UIInterfaceOrientationLandscapeRight',
    ];
    return cfg;
  });

module.exports = (config) => withIpad(withTargets(withFiles(withEntitlements(config))));
