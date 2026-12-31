#!/bin/bash
# Run on macOS with Xcode and the iOS Simulator runtime installed.
set -euo pipefail
cd "$(dirname "$0")/../ios"
plutil -lint Info.plist PrivacyInfo.xcprivacy RewindMatch3.xcodeproj/project.pbxproj
root=$(mktemp -d)
xcodebuild -project RewindMatch3.xcodeproj -scheme RewindMatch3 -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath "$root" CODE_SIGNING_ALLOWED=NO build
app="$root/Build/Products/Debug-iphonesimulator/RewindMatch3.app"
diff -qr ../site/dist "$app/dist"
echo "Simulator build and bundle comparison succeeded: $app"
if [ -n "${SIMULATOR_UDID:-}" ]; then
 xcrun simctl bootstatus "$SIMULATOR_UDID" -b
 xcrun simctl install "$SIMULATOR_UDID" "$app"
 xcrun simctl launch "$SIMULATOR_UDID" io.github.hanqi3.rewindmatch3
fi
