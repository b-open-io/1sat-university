# Lesson 5: App Store Distribution and Code Signing

## Introduction

Building a great BSV application is only half the challenge. Getting it into users' hands requires navigating complex distribution channels, code signing requirements, and platform-specific review processes. Whether you're targeting iOS App Store, Google Play Store, Mac App Store, or Windows Store, each platform has unique requirements and best practices.

This lesson covers the complete journey from finished application to published product, including code signing, app store submission, continuous deployment, and post-launch maintenance.

## Learning Objectives

- Understand code signing requirements for each platform
- Navigate app store review processes successfully
- Implement continuous integration for native app builds
- Configure automatic updates for desktop applications
- Handle app store metadata and marketing materials
- Plan for post-launch maintenance and updates

## Prerequisites

- Completed applications from previous lessons
- Developer accounts (Apple, Google, etc.)
- Basic understanding of CI/CD concepts
- Familiarity with git and version control

## Part 1: Code Signing Fundamentals

### Why Code Signing Matters

Code signing serves three critical purposes:

1. **Authentication**: Proves you created the application
2. **Integrity**: Ensures the app hasn't been tampered with
3. **Trust**: Allows operating systems to verify the source

Without proper code signing, modern operating systems will block or warn users about your application.

### Platform Requirements

| Platform | Certificate Type | Renewal | Cost |
|----------|------------------|---------|------|
| **macOS** | Apple Developer ID | Annual | $99/year |
| **iOS** | iOS Developer | Annual | $99/year |
| **Windows** | Code Signing Certificate | 1-3 years | $200-500/year |
| **Android** | Self-signed Keystore | No renewal | Free |
| **Linux** | None required | N/A | Free |

## Part 2: macOS Code Signing

### Setting Up Apple Developer Account

1. Enroll at [developer.apple.com](https://developer.apple.com)
2. Pay the $99 annual fee
3. Accept agreements and set up two-factor authentication
4. Request Developer ID certificates

### Creating Certificates

```bash
# Install Xcode command line tools
xcode-select --install

# Generate certificate signing request
# Open Keychain Access > Certificate Assistant > Request Certificate from CA

# Download Developer ID Application certificate from Apple Developer portal
# Install by double-clicking the .cer file
```

### Configuring Wails for macOS Signing

```json
// wails.json
{
  "name": "bsv-wallet",
  "outputfilename": "BSV Wallet",
  "info": {
    "companyName": "Your Company",
    "productName": "BSV Wallet",
    "productVersion": "1.0.0",
    "copyright": "Copyright © 2024 Your Company"
  }
}
```

### Entitlements Configuration

```xml
<!-- build/darwin/entitlements.plist -->
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <!-- Required for Hardened Runtime -->
    <key>com.apple.security.cs.allow-jit</key>
    <true/>
    <key>com.apple.security.cs.allow-unsigned-executable-memory</key>
    <true/>
    <key>com.apple.security.cs.disable-library-validation</key>
    <true/>

    <!-- Network access -->
    <key>com.apple.security.network.client</key>
    <true/>

    <!-- Keychain access -->
    <key>keychain-access-groups</key>
    <array>
        <string>$(AppIdentifierPrefix)com.yourcompany.bsvwallet</string>
    </array>
</dict>
</plist>
```

### Building and Signing

```bash
# Build the application
wails build -platform darwin/universal

# Sign the application bundle
codesign --deep --force --verify --verbose \
  --sign "Developer ID Application: Your Name (TEAM_ID)" \
  --options runtime \
  --entitlements build/darwin/entitlements.plist \
  "build/bin/BSV Wallet.app"

# Verify the signature
codesign --verify --verbose "build/bin/BSV Wallet.app"
spctl --assess --verbose "build/bin/BSV Wallet.app"
```

### Notarization for macOS

Apple requires notarization for apps distributed outside the Mac App Store:

```bash
# Create a ZIP of your app
ditto -c -k --keepParent "build/bin/BSV Wallet.app" "BSVWallet.zip"

# Submit for notarization (requires app-specific password)
xcrun notarytool submit BSVWallet.zip \
  --apple-id "your.email@example.com" \
  --team-id "TEAM_ID" \
  --password "app-specific-password" \
  --wait

# If successful, staple the notarization ticket
xcrun stapler staple "build/bin/BSV Wallet.app"

# Verify notarization
spctl --assess -vvv --type install "build/bin/BSV Wallet.app"
```

### Creating a DMG Installer

```bash
# Install create-dmg
brew install create-dmg

# Create DMG
create-dmg \
  --volname "BSV Wallet" \
  --volicon "assets/icon.icns" \
  --window-pos 200 120 \
  --window-size 600 400 \
  --icon-size 100 \
  --icon "BSV Wallet.app" 175 120 \
  --hide-extension "BSV Wallet.app" \
  --app-drop-link 425 120 \
  "BSVWallet-1.0.0.dmg" \
  "build/bin/BSV Wallet.app"
```

## Part 3: Windows Code Signing

### Obtaining a Code Signing Certificate

1. Purchase from a trusted CA (DigiCert, Sectigo, SSL.com)
2. Complete identity verification process
3. Receive certificate file (.pfx or .p12)
4. Store securely (required for all builds)

### Signing Windows Executables

```bash
# Using signtool (Windows SDK)
signtool sign /f "certificate.pfx" /p "password" \
  /t http://timestamp.digicert.com \
  /fd SHA256 \
  "build/bin/BSVWallet.exe"

# Verify signature
signtool verify /pa "build/bin/BSVWallet.exe"
```

### NSIS Installer Configuration

```nsis
; installer.nsi
!define APPNAME "BSV Wallet"
!define COMPANYNAME "Your Company"
!define DESCRIPTION "Secure Bitcoin SV wallet"
!define VERSIONMAJOR 1
!define VERSIONMINOR 0
!define VERSIONBUILD 0

Name "${APPNAME}"
OutFile "BSVWallet-Setup-${VERSIONMAJOR}.${VERSIONMINOR}.${VERSIONBUILD}.exe"
InstallDir "$PROGRAMFILES64\${COMPANYNAME}\${APPNAME}"

; Request admin privileges
RequestExecutionLevel admin

; Include Modern UI
!include "MUI2.nsh"

; Pages
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "LICENSE.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; Languages
!insertmacro MUI_LANGUAGE "English"

; Installer sections
Section "Install"
    SetOutPath "$INSTDIR"
    File "build\bin\BSVWallet.exe"
    File /r "build\bin\resources\"

    ; Create start menu shortcut
    CreateDirectory "$SMPROGRAMS\${COMPANYNAME}"
    CreateShortcut "$SMPROGRAMS\${COMPANYNAME}\${APPNAME}.lnk" "$INSTDIR\BSVWallet.exe"

    ; Create desktop shortcut
    CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\BSVWallet.exe"

    ; Write uninstaller
    WriteUninstaller "$INSTDIR\Uninstall.exe"

    ; Add to Add/Remove Programs
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" \
                     "DisplayName" "${APPNAME}"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" \
                     "UninstallString" "$INSTDIR\Uninstall.exe"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}" \
                     "DisplayVersion" "${VERSIONMAJOR}.${VERSIONMINOR}.${VERSIONBUILD}"
SectionEnd

Section "Uninstall"
    Delete "$INSTDIR\BSVWallet.exe"
    Delete "$INSTDIR\Uninstall.exe"
    RMDir /r "$INSTDIR\resources"
    RMDir "$INSTDIR"

    Delete "$SMPROGRAMS\${COMPANYNAME}\${APPNAME}.lnk"
    RMDir "$SMPROGRAMS\${COMPANYNAME}"
    Delete "$DESKTOP\${APPNAME}.lnk"

    DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPNAME}"
SectionEnd
```

### Building Windows Installer

```bash
# Compile NSIS installer
makensis installer.nsi

# Sign the installer
signtool sign /f "certificate.pfx" /p "password" \
  /t http://timestamp.digicert.com \
  /fd SHA256 \
  "BSVWallet-Setup-1.0.0.exe"
```

## Part 4: iOS App Store

### Preparing for Submission

1. **App Store Connect Setup**:
   - Create app record
   - Set bundle ID (com.yourcompany.bsvwallet)
   - Configure app information
   - Add screenshots and descriptions

2. **Provisioning Profile**:
```bash
# Managed automatically by Xcode, or create manually in Apple Developer portal
```

3. **Build Configuration**:

```xml
<!-- ios/BSVWallet/Info.plist -->
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleDisplayName</key>
    <string>BSV Wallet</string>
    <key>CFBundleIdentifier</key>
    <string>com.yourcompany.bsvwallet</string>
    <key>CFBundleVersion</key>
    <string>1</string>
    <key>CFBundleShortVersionString</key>
    <string>1.0.0</string>

    <!-- Privacy descriptions -->
    <key>NSCameraUsageDescription</key>
    <string>We need camera access to scan QR codes for addresses</string>
    <key>NSFaceIDUsageDescription</key>
    <string>Use Face ID to secure your wallet</string>

    <!-- Background modes if needed -->
    <key>UIBackgroundModes</key>
    <array>
        <string>fetch</string>
    </array>
</dict>
</plist>
```

### Building for App Store

```bash
# Using React Native
cd ios
pod install

# Archive the app (in Xcode)
# Product > Archive
# Then upload to App Store Connect

# Or via command line
xcodebuild archive \
  -workspace BSVWallet.xcworkspace \
  -scheme BSVWallet \
  -archivePath BSVWallet.xcarchive

xcodebuild -exportArchive \
  -archivePath BSVWallet.xcarchive \
  -exportPath . \
  -exportOptionsPlist exportOptions.plist
```

### App Review Preparation

**Required Materials**:
- App description (clear explanation of BSV wallet functionality)
- Screenshots (5.5", 6.5" iPhone, 12.9" iPad)
- Privacy policy URL
- Support URL
- Demo account (if login required)
- Age rating questionnaire

**Common Rejection Reasons**:
- Incomplete app functionality
- Crashes or bugs
- Misleading screenshots
- Missing privacy policy
- Cryptocurrency guidelines violations

### Apple Cryptocurrency Guidelines

For BSV wallets, Apple requires:
- Clear disclosure that app is a cryptocurrency wallet
- Not marketed for illegal activities
- Compliance with local laws
- Clear fee structure
- No mining functionality on iOS devices

## Part 5: Google Play Store

### Preparing Android Release

1. **Generate Release Keystore**:

```bash
# Create keystore (SAVE THIS SECURELY - cannot be recovered!)
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore bsv-wallet-release.keystore \
  -alias bsv-wallet \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

2. **Configure Signing in Android**:

```gradle
// android/app/build.gradle
android {
    signingConfigs {
        release {
            storeFile file('../bsv-wallet-release.keystore')
            storePassword System.getenv('KEYSTORE_PASSWORD')
            keyAlias 'bsv-wallet'
            keyPassword System.getenv('KEY_PASSWORD')
        }
    }

    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
}
```

3. **Build Release AAB**:

```bash
# Build Android App Bundle
cd android
./gradlew bundleRelease

# Output: android/app/build/outputs/bundle/release/app-release.aab
```

### Google Play Console Setup

1. Create app in Play Console
2. Fill out store listing:
   - Title, description
   - Screenshots (phone, tablet, TV if applicable)
   - Feature graphic (1024x500)
   - App icon (512x512)
3. Content rating questionnaire
4. Privacy policy
5. Target audience
6. App category

### Play Store Requirements for Crypto Apps

- Clear disclosure of cryptocurrency functionality
- Warning about volatility and risks
- Compliance with local regulations
- No gambling or games of chance
- Transaction transparency
- Clear fee disclosure

### Release Tracks

```
Internal Testing → Closed Testing → Open Testing → Production
```

**Best Practice**: Use internal testing for team, closed testing for beta users, then open testing before production.

## Part 6: Continuous Integration

### GitHub Actions for Multi-Platform Builds

```yaml
# .github/workflows/release.yml
name: Release

on:
  push:
    tags:
      - 'v*'

jobs:
  build-macos:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v3

      - name: Set up Go
        uses: actions/setup-go@v4
        with:
          go-version: '1.21'

      - name: Install Wails
        run: go install github.com/wailsapp/wails/v2/cmd/wails@latest

      - name: Install dependencies
        run: |
          cd frontend
          bun install

      - name: Build application
        run: wails build -platform darwin/universal

      - name: Import certificates
        env:
          CERTIFICATE_BASE64: ${{ secrets.MACOS_CERTIFICATE_BASE64 }}
          CERTIFICATE_PASSWORD: ${{ secrets.MACOS_CERTIFICATE_PASSWORD }}
        run: |
          echo $CERTIFICATE_BASE64 | base64 --decode > certificate.p12
          security create-keychain -p actions build.keychain
          security default-keychain -s build.keychain
          security unlock-keychain -p actions build.keychain
          security import certificate.p12 -k build.keychain -P $CERTIFICATE_PASSWORD -T /usr/bin/codesign
          security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k actions build.keychain

      - name: Sign application
        env:
          DEVELOPER_ID: ${{ secrets.DEVELOPER_ID }}
        run: |
          codesign --deep --force --verify --verbose \
            --sign "$DEVELOPER_ID" \
            --options runtime \
            --entitlements build/darwin/entitlements.plist \
            "build/bin/BSV Wallet.app"

      - name: Notarize application
        env:
          APPLE_ID: ${{ secrets.APPLE_ID }}
          APPLE_PASSWORD: ${{ secrets.APPLE_PASSWORD }}
          TEAM_ID: ${{ secrets.TEAM_ID }}
        run: |
          ditto -c -k --keepParent "build/bin/BSV Wallet.app" "BSVWallet.zip"
          xcrun notarytool submit BSVWallet.zip \
            --apple-id "$APPLE_ID" \
            --team-id "$TEAM_ID" \
            --password "$APPLE_PASSWORD" \
            --wait
          xcrun stapler staple "build/bin/BSV Wallet.app"

      - name: Create DMG
        run: |
          brew install create-dmg
          create-dmg \
            --volname "BSV Wallet" \
            --window-size 600 400 \
            --icon-size 100 \
            --app-drop-link 425 120 \
            "BSVWallet-${{ github.ref_name }}.dmg" \
            "build/bin/BSV Wallet.app"

      - name: Upload artifact
        uses: actions/upload-artifact@v3
        with:
          name: macos-dmg
          path: BSVWallet-${{ github.ref_name }}.dmg

  build-windows:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v3

      - name: Set up Go
        uses: actions/setup-go@v4
        with:
          go-version: '1.21'

      - name: Install Wails
        run: go install github.com/wailsapp/wails/v2/cmd/wails@latest

      - name: Install dependencies
        run: |
          cd frontend
          bun install

      - name: Build application
        run: wails build -platform windows/amd64

      - name: Sign executable
        env:
          CERTIFICATE_BASE64: ${{ secrets.WINDOWS_CERTIFICATE_BASE64 }}
          CERTIFICATE_PASSWORD: ${{ secrets.WINDOWS_CERTIFICATE_PASSWORD }}
        run: |
          [Convert]::FromBase64String($env:CERTIFICATE_BASE64) | Set-Content -Path certificate.pfx -Encoding Byte
          & "C:\Program Files (x86)\Windows Kits\10\bin\10.0.22000.0\x64\signtool.exe" sign `
            /f certificate.pfx `
            /p $env:CERTIFICATE_PASSWORD `
            /t http://timestamp.digicert.com `
            /fd SHA256 `
            build\bin\BSVWallet.exe

      - name: Create installer
        run: makensis installer.nsi

      - name: Sign installer
        env:
          CERTIFICATE_PASSWORD: ${{ secrets.WINDOWS_CERTIFICATE_PASSWORD }}
        run: |
          & "C:\Program Files (x86)\Windows Kits\10\bin\10.0.22000.0\x64\signtool.exe" sign `
            /f certificate.pfx `
            /p $env:CERTIFICATE_PASSWORD `
            /t http://timestamp.digicert.com `
            /fd SHA256 `
            "BSVWallet-Setup-${{ github.ref_name }}.exe"

      - name: Upload artifact
        uses: actions/upload-artifact@v3
        with:
          name: windows-installer
          path: BSVWallet-Setup-${{ github.ref_name }}.exe

  create-release:
    needs: [build-macos, build-windows]
    runs-on: ubuntu-latest
    steps:
      - name: Download artifacts
        uses: actions/download-artifact@v3

      - name: Create Release
        uses: softprops/action-gh-release@v1
        with:
          files: |
            macos-dmg/*
            windows-installer/*
          draft: false
          prerelease: false
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

## Part 7: Automatic Updates

### Electron Auto-Update

```typescript
// main.ts
import { autoUpdater } from 'electron-updater'
import { app, dialog } from 'electron'

autoUpdater.autoDownload = false

autoUpdater.on('update-available', () => {
  dialog.showMessageBox({
    type: 'info',
    title: 'Update Available',
    message: 'A new version is available. Download now?',
    buttons: ['Yes', 'No']
  }).then((result) => {
    if (result.response === 0) {
      autoUpdater.downloadUpdate()
    }
  })
})

autoUpdater.on('update-downloaded', () => {
  dialog.showMessageBox({
    type: 'info',
    title: 'Update Ready',
    message: 'Update downloaded. Restart now?',
    buttons: ['Restart', 'Later']
  }).then((result) => {
    if (result.response === 0) {
      autoUpdater.quitAndInstall()
    }
  })
})

app.on('ready', () => {
  // Check for updates on startup
  autoUpdater.checkForUpdates()

  // Check every 6 hours
  setInterval(() => {
    autoUpdater.checkForUpdates()
  }, 6 * 60 * 60 * 1000)
})
```

### Wails Auto-Update (Custom Implementation)

```go
// app.go
package main

import (
    "encoding/json"
    "net/http"
    "runtime"
)

type UpdateInfo struct {
    Version     string `json:"version"`
    DownloadURL string `json:"download_url"`
    Notes       string `json:"notes"`
}

func (a *App) CheckForUpdates() (*UpdateInfo, error) {
    currentVersion := "1.0.0" // Read from build info

    // Check your update server
    resp, err := http.Get("https://updates.yourapp.com/latest.json")
    if err != nil {
        return nil, err
    }
    defer resp.Body.Close()

    var update UpdateInfo
    if err := json.NewDecoder(resp.Body).Decode(&update); err != nil {
        return nil, err
    }

    // Compare versions
    if update.Version > currentVersion {
        return &update, nil
    }

    return nil, nil
}
```

## Hands-On Exercise

### Exercise 1: Complete Release Pipeline

Set up a complete release pipeline for your BSV wallet.

**Requirements**:
1. Configure code signing for macOS and Windows
2. Set up GitHub Actions for automated builds
3. Create installers for both platforms
4. Implement version bumping strategy
5. Test the complete release process

### Exercise 2: App Store Submission

Submit a test application to TestFlight and Google Play internal testing.

**Requirements**:
1. Complete all required app metadata
2. Create all required screenshots
3. Write privacy policy
4. Submit to internal testing track
5. Document the submission process and timeline

### Exercise 3: Auto-Update System

Implement an automatic update system for your desktop wallet.

**Requirements**:
1. Create update server or use GitHub releases
2. Implement update checking on app startup
3. Show update notification to users
4. Download and apply updates
5. Handle failures gracefully

## Quiz

### Question 1
Why is notarization required for macOS apps?

A) To list in the Mac App Store
B) To prevent Gatekeeper warnings on macOS 10.15+
C) To enable iCloud integration
D) To use system keychain

**Answer**: B - Apple requires notarization for apps distributed outside the Mac App Store to prevent Gatekeeper security warnings on macOS Catalina and later.

### Question 2
What happens if you lose your Android release keystore?

A) You can generate a new one
B) Google can recover it for you
C) You cannot update your app, must publish new one
D) Users lose access to the app

**Answer**: C - If you lose your Android keystore, you cannot sign updates to your app and must publish a completely new app with a different package name.

### Question 3
What is the maximum file size for an iOS app binary?

A) 100 MB
B) 200 MB
C) 500 MB
D) No limit

**Answer**: B - iOS apps have a 200 MB over-the-air download limit. Apps larger than this require WiFi connection.

### Question 4
Which Windows certificate type is required for kernel-mode drivers?

A) Code Signing Certificate
B) EV Code Signing Certificate
C) Standard SSL Certificate
D) No certificate required

**Answer**: B - Extended Validation (EV) Code Signing Certificates are required for kernel-mode drivers on Windows 10+, though standard Code Signing works for applications.

### Question 5
How often should desktop apps check for updates?

A) Every app launch
B) Every hour
C) Every 6-24 hours
D) Only when user manually checks

**Answer**: C - Check every 6-24 hours to balance staying current with not overwhelming update servers or annoying users.

## Summary

In this lesson, you learned:

- Code signing requirements and processes for all major platforms
- Navigating iOS App Store and Google Play Store submission
- Building release pipelines with continuous integration
- Creating professional installers for desktop applications
- Implementing automatic update systems
- Planning for post-launch maintenance

Successfully distributing applications requires attention to detail and patience with platform requirements. With proper code signing, thorough testing, and automated build processes, you can reliably deliver your BSV applications to users across all platforms.

## Additional Resources

- [Apple Developer Documentation](https://developer.apple.com/documentation/)
- [Google Play Console Help](https://support.google.com/googleplay/android-developer)
- [Microsoft App Certification](https://learn.microsoft.com/windows/apps/develop/)
- [Electron Builder Documentation](https://www.electron.build/)
- [Fastlane for Mobile CI/CD](https://fastlane.tools/)

## Course Completion

You've completed Module 16 and Level 4 of 1Sat University. You've now mastered:

- Desktop application development with Wails
- Mobile development strategies (PWA and React Native)
- Hardware wallet integration
- Cross-platform deployment
- App store distribution and code signing

You're now equipped to build and distribute professional BSV applications across all major platforms. Whether you're creating wallets, blockchain explorers, or specialized BSV tools, you have the skills to deliver secure, performant applications to users worldwide.

## Weekend Project

Build and publish a complete desktop wallet application that includes:

- Multi-platform support (macOS, Windows, Linux)
- Secure key storage with system keychain
- Transaction history and BMAP data display
- 1Sat Ordinals gallery
- Hardware wallet support
- Professional installers with code signing
- Automatic update mechanism

Deploy your application and share it with the 1Sat University community!

[← Back to Module Overview](./README.md) | [🎓 Complete Final Project](../final-project.md)
