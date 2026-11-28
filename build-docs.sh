#!/bin/sh
# Builds the documentation in every language into site/ (English at the root,
# the others in site/<lang>/). Run from the repository root; needs zensical.
set -e
# The copies of the screenshots are removed on exit, even after a failed build.
trap 'rm -rf docs-i18n/*/screenshots' EXIT
rm -rf site
zensical build --strict -f zensical.toml
for lang in fr de it es; do
  # The screenshots are shared: copied into each translation before its build.
  rm -rf "docs-i18n/$lang/screenshots"
  cp -r docs/screenshots "docs-i18n/$lang/screenshots"
  zensical build --strict -f "zensical.$lang.toml"
done
