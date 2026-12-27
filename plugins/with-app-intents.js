/* global __dirname */
// Adds Siri and Shortcuts (App Intents) to the iOS app: copies RattilIntents.swift into the
// app target on every prebuild. App Intents must compile in the app itself for Siri to see them.
const { IOSConfig, withDangerousMod, withXcodeProject } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const FILE = 'RattilIntents.swift';

const withAppIntents = (config) => {
  config = withDangerousMod(config, [
    'ios',
    (cfg) => {
      const target = path.join(cfg.modRequest.platformProjectRoot, cfg.modRequest.projectName, FILE);
      fs.copyFileSync(path.join(__dirname, 'app-intents', FILE), target);
      return cfg;
    },
  ]);
  return withXcodeProject(config, (cfg) => {
    const name = cfg.modRequest.projectName;
    const project = cfg.modResults;
    if (!project.hasFile(`${name}/${FILE}`)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath: `${name}/${FILE}`, groupName: name, project });
    }
    return cfg;
  });
};

module.exports = withAppIntents;
