// Installers: .dmg for macOS (Apple Silicon and Intel) and .exe (NSIS) for Windows.
// Not code-signed yet; see the README for the first-launch steps.
const electronVersion = require('electron/package.json').version;
const { version } = require('./package.json');

module.exports = {
  appId: 'dev.jasonmello.istreampad',
  productName: 'iStreamPad',
  copyright: 'Copyright © 2026 Jason Mello. GPL-3.0-or-later.',
  electronVersion,
  npmRebuild: false, // nut-js ships prebuilt N-API binaries
  directories: { app: '../release/stage', output: '../release/dist', buildResources: 'assets' },
  asar: true,
  asarUnpack: ['**/*.node'],
  artifactName: 'iStreamPad-${version}-${os}-${arch}.${ext}',
  mac: {
    target: [{ target: 'dmg', arch: ['arm64', 'x64'] }],
    category: 'public.app-category.video',
    icon: 'assets/icon.png',
    identity: '-', // ad-hoc signature: required to run on Apple Silicon without a paid certificate
    hardenedRuntime: false, // only needed for notarization, which needs a paid Apple certificate
    extendInfo: {
      LSUIElement: true, // tray app: no Dock icon
      NSAppleEventsUsageDescription: 'iStreamPad sends keyboard shortcuts you set on your keys.',
    },
  },
  dmg: { title: `iStreamPad ${version}` },
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'assets/icon.png',
  },
  nsis: {
    oneClick: true,
    perMachine: false, // installs for the current user, no admin prompt
    artifactName: 'iStreamPad-Setup-${version}.${ext}',
    shortcutName: 'iStreamPad',
  },
};
