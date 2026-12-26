#!/usr/bin/env bash
# Build "Solar X-ray History.app" and install it to /Applications (or the folder given as $1).
# The app runs the server from this checkout, so rebuild it if you move the folder.
set -euo pipefail
cd "$(dirname "$0")"
PROJECT="$(cd .. && pwd)"
DEST="${1:-/Applications}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
APP="$TMP/Solar X-ray History.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -o "$APP/Contents/MacOS/SolarXrayHistory" main.swift -framework Cocoa -framework WebKit
cp AppIcon.icns "$APP/Contents/Resources/"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Solar X-ray History</string>
  <key>CFBundleDisplayName</key><string>Solar X-ray History</string>
  <key>CFBundleIdentifier</key><string>com.lonestarobservatories.solarhist</string>
  <key>CFBundleExecutable</key><string>SolarXrayHistory</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>12.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.education</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSRemovableVolumesUsageDescription</key><string>The app's code and downloaded solar data are stored on this drive.</string>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
/usr/libexec/PlistBuddy -c "Add :SolarHistProject string $PROJECT" "$APP/Contents/Info.plist"
codesign --force --sign - "$APP"
rm -rf "$DEST/Solar X-ray History.app"
ditto "$APP" "$DEST/Solar X-ray History.app"
echo "Installed $DEST/Solar X-ray History.app"
