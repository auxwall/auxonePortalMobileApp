"""Validate Expo-generated files, without compiling or signing a binary.

Run after `expo prebuild --no-install` in an isolated copy of this source.
Set AUXONE_GENERATED_ROOT to that copy. Never point synthetic fixtures at a
real Firebase project or include generated client files in the source ZIP.
"""
import json
import os
import re
from pathlib import Path
import plistlib
import xml.etree.ElementTree as ET

root = Path(os.environ['AUXONE_GENERATED_ROOT'])
checks = []
android_ns = 'http://schemas.android.com/apk/res/android'
tools_ns = 'http://schemas.android.com/tools'

def check(value, label):
    assert value, label
    checks.append(label)

manifest = ET.parse(root / 'android/app/src/main/AndroidManifest.xml').getroot()
application = manifest.find('application')
permissions = {row.attrib.get('{' + android_ns + '}name'): row for row in manifest.findall('uses-permission')}
check('android.permission.POST_NOTIFICATIONS' in permissions, 'Android notification permission generated')
for name in ['android.permission.ACCESS_BACKGROUND_LOCATION', 'android.permission.RECORD_AUDIO', 'com.google.android.gms.permission.AD_ID']:
    check(permissions[name].attrib.get('{' + tools_ns + '}node') == 'remove', name + ' blocked in manifest merging')
check(any(row.attrib.get('{' + android_ns + '}name') == 'com.google.firebase.messaging.default_notification_channel_id' and row.attrib.get('{' + android_ns + '}value') == 'auxone_alerts_v2' for row in application.findall('meta-data')), 'Android channel matches the existing server payload')
check((root / 'android/app/src/main/res/drawable/ic_stat_auxone.xml').exists(), 'A1 Android small-icon resource generated')
gradle = (root / 'android/app/build.gradle').read_text()
settings = json.loads((root / 'project.settings.json').read_text())
version = json.loads((root / 'app.json').read_text())['expo']['version']
check(re.search(r'''applicationId\s+['"]'''+re.escape(settings['androidPackage'])+r'''['"]''', gradle) and 'com.google.gms.google-services' in gradle, 'Android production identifier and Google Services plugin generated')
check('versionCode ' + str(settings['androidVersionCode']) in gradle, 'Android store version code matches the source')
properties = json.loads((root / 'ios/Podfile.properties.json').read_text())
check(properties['ios.useFrameworks'] == 'dynamic', 'Firebase Apple SDK SPM dynamic linkage generated')
check(properties['ios.deploymentTarget'] == '16.4', 'iOS deployment target matches Expo SDK')
ios_app=next((root/'ios').glob('*/Info.plist')).parent
info = plistlib.loads((ios_app / 'Info.plist').read_bytes())
check('remote-notification' in info.get('UIBackgroundModes', []), 'iOS remote notification background mode generated')
check('location' not in info.get('UIBackgroundModes', []) and not info.get('NSLocationAlwaysAndWhenInUseUsageDescription') and not info.get('NSLocationAlwaysUsageDescription'), 'iOS foreground-only location declaration')
check(not info.get('NSMicrophoneUsageDescription'), 'QR scanning does not request microphone access')
check(not info.get('NSMotionUsageDescription'), 'Unused iOS motion activity permission omitted')
check(not info.get('NSFaceIDUsageDescription'), 'Unused biometric permission omitted')
entitlements = plistlib.loads((next(ios_app.glob('*.entitlements'))).read_bytes())
check('aps-environment' in entitlements, 'APNs entitlement generated for EAS signing')
check('FirebaseApp.configure()' in (ios_app / 'AppDelegate.swift').read_text(), 'Firebase application configured by its Expo config plugin')
updates = plistlib.loads((ios_app / 'Supporting/Expo.plist').read_bytes())
check(updates['EXUpdatesRuntimeVersion'] == version + '-store', 'Expo production update runtime matches the app version')
if os.getenv('EAS_PROJECT_ID') or settings.get('projectId'):
    check(updates['EXUpdatesEnabled'] and updates['EXUpdatesURL'].startswith('https://u.expo.dev/'), 'Linked Expo project update URL is present')
ios_project = next((root / 'ios').glob('*.xcodeproj')) / 'project.pbxproj'
check(settings['iosBundle'] in [v.strip('"') for v in re.findall(r'PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);', ios_project.read_text())], 'iOS bundle identifier matches the store identifier')
print(json.dumps({'native_configuration_checks_passed': len(checks), 'checks': checks}, indent=2))
