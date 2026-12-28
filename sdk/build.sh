#!/bin/sh
# Run from the Blood research workspace. Keep the demo engine untouched.
set -eu
sdk=$(cd "$(dirname "$0")" && pwd)
build=".refs/hemolysis-sdk-build"
mkdir -p "$build"
cp ./*.blood build.sh "$build/"
cp "$sdk"/blood/*.blood "$build/"
BLOOD_DB="${BLOOD_DB:-$(mktemp -d "${TMPDIR:-/tmp}/hemolysis-store.XXXXXXXX")}" sh "$build/build.sh"
node "$sdk/pack.mjs" "$build/studies.wasm"
