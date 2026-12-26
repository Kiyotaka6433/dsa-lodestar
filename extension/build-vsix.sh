#!/bin/bash
# Builds download/dsa-cockpit-<version>.vsix and installs nothing.
set -e
cd "$(dirname "$0")/.."
rm -rf dist/stage && mkdir -p dist/stage download
cp -r extension/{package.json,extension.js,lib,media,snippets,harness} dist/stage/
echo '# DSA Cockpit' > dist/stage/README.md
v=$(node -p "require('./extension/package.json').version")
(cd dist/stage && npx --yes @vscode/vsce package --allow-missing-repository --skip-license -o "../../download/dsa-cockpit-$v.vsix")
