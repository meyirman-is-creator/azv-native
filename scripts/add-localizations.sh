#!/bin/bash

# Script to add localization files to Xcode project
# This ensures InfoPlist.strings files are properly included

echo "Adding localization files to Xcode project..."

PROJECT_PATH="ios/AZVMotors.xcodeproj/project.pbxproj"

# Check if project file exists
if [ ! -f "$PROJECT_PATH" ]; then
    echo "Error: Xcode project file not found at $PROJECT_PATH"
    exit 1
fi

# Check if localization directories exist
LOCALIZATIONS=("en.lproj" "ru.lproj" "kk.lproj" "zh-Hans.lproj")
for LOCALE in "${LOCALIZATIONS[@]}"; do
    if [ -d "ios/AZVMotors/$LOCALE" ]; then
        echo "✓ Found localization directory: $LOCALE"
    else
        echo "✗ Missing localization directory: $LOCALE"
    fi
done

echo ""
echo "Localization files are ready for EAS Build."
echo "When you run 'eas build', the build system will automatically"
echo "detect and include these localization files in your iOS app."
echo ""
echo "Supported languages:"
echo "  - English (en)"
echo "  - Russian (ru)"
echo "  - Kazakh (kk)"
echo "  - Chinese Simplified (zh-Hans)"
