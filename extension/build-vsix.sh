#!/bin/bash
# Builds download/dsa-lodestar-<version>.vsix and installs nothing.
set -e
cd "$(dirname "$0")/.."
node extension/sync-site.mjs --check
node tools/build-themes.mjs --check
rm -rf dist/stage && mkdir -p dist/stage download
cp -r extension/{package.json,README.md,CHANGELOG.md,extension.js,lib,media,snippets,themes,harness} LICENSE dist/stage/
v=$(node -p "require('./extension/package.json').version")
(cd dist/stage && npx --yes @vscode/vsce package -o "../../download/dsa-lodestar-$v.vsix")
