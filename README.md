# Pulse Player

<p align="center">
  <img src="logo.svg" width="104" height="104" alt="Pulse Player heartbeat and play logo">
</p>

## Firestick / Fire TV

<p align="center">
  <strong>Downloader code</strong><br>
  <strong>6711683</strong>
</p>

Install **Downloader by AFTVnews** on your Fire TV, open it and enter **6711683**. Download and install Pulse Player. You may need to allow installation from unknown apps.

The Android APK works on compatible Fire OS devices. Fire TV devices running Vega OS cannot install Android APKs. You can also [download the latest Android APK directly](https://github.com/PULSE1223/PULSE-PLAYER/releases/latest/download/Pulse-Player-Android.apk).

Pulse Player is an open-source player for Xtream Codes services. Browse Live TV, Movies and Series, and manage multiple playlists in one app. The release workflow targets Windows, macOS, Linux and Android.

Pulse Player provides no channels, content or subscriptions. You need an account from a provider and should only use content you have the right to watch.

## Screenshots

### Home

![Pulse Player home screen](docs/pulse-player-home.png)

### Live TV

![Pulse Player live TV screen with categories, player and channels](docs/pulse-player-browse.png)

## Download and install

Download **Pulse-Player-Setup.exe** from the [latest release](https://github.com/djs122/PULSE-PLAYER/releases/latest/download/Pulse-Player-Setup.exe). Previous versions are available on the [Releases page](https://github.com/djs122/PULSE-PLAYER/releases).

The Windows x64 installer lets you choose an installation folder and creates Desktop and Start Menu shortcuts. It installs for all users and may request administrator access.

Builds made without signing credentials are unsigned. Windows may display a SmartScreen warning. Check the release source before deciding whether to run the installer.

## Get started

1. Open Pulse Player and select **Add playlist**.
2. Enter a playlist name, your provider’s server URL, username and password.
3. Select **Save and connect**.
4. Choose **Live TV**, **Movies** or **Series** from Home.

In Live TV, select a category and channel to start playback. The channel guide appears below the player when your provider supplies programme data. Use the search field to filter the current category.

Use **Playlists** to switch accounts. At every startup, Pulse contacts each saved server and checks the login again. The playlist screen shows whether the login was verified, rejected, or the server could not be reached. Select **Check again** to retry. Opening a playlist also performs a fresh check. A connection failure can mean an incorrect URL, an offline server, or a network problem.

**Settings** includes the live stream format, category visibility, viewing history, time format and a parental PIN for adult categories.

To edit a saved playlist, open **Playlists** and select the pencil beside it. Update the name, server URL, username or password and select **Save changes**. If the connection details changed, select the playlist again to reconnect.

## Live playback and multi-view

Under **Settings → Live stream format**, choose **Auto**, **HLS**, or **MPEG-TS**. Auto evaluates each channel separately. New channels start with MPEG-TS, then try HLS when playback fails, repeatedly stalls, or the player detects a missing audio track. Where HLS provides programme timestamps, the player also checks for large delays. A stable format with a detected audio track is remembered for that channel. The player cannot measure upstream delay when timestamps are unavailable or confirm that an audio track contains audible sound.

Use **Go live** to return to the buffered live edge, **Sound on** to restore volume, or **Try other format** to switch manually in Auto mode. In multi-view, each tile has its own **Go live** button and **Listen** selects the audio feed. Stream codecs, provider delays, bandwidth and device performance still affect playback.

In Live TV, select **Multi-view** to watch two or four channels. Choose **Select** on a view and then choose a channel from the channel list. **Listen** selects the audio feed, and **Remove** clears a view. Select **Single view** to return to one player. Multiple streams use more bandwidth and may exceed your provider’s simultaneous connection limit. Some phones and TVs may struggle with four streams.

## Build from source

On Windows, install Node.js 24 and npm, then run

```powershell
npm install
npm start
```

To build the x64 NSIS installer, run

```powershell
npm run dist
```

The installer is written to `dist/Pulse-Player-Setup.exe`. You can also use `RUN-DEV.bat` or `BUILD-INSTALLER.bat` to install dependencies and run the corresponding command.

On macOS, run `npm run dist:mac` to create Intel and Apple Silicon DMGs. On Linux, run `npm run dist:linux` to create an x64 AppImage. Both commands write to `dist/`.

## Releases and signing

The [release workflow](.github/workflows/release.yml) builds Windows, Android, macOS and Linux when a matching `v*` tag is pushed. The installer, APK, DMGs and AppImage are attached to the same GitHub release after all builds succeed.

Authenticode signing requires a trusted code-signing certificate and access to its private key or an authorized signing service. The workflow accepts an optional certificate through `WINDOWS_CSC_LINK` and `WINDOWS_CSC_KEY_PASSWORD` Actions secrets. Without them, the installer is unsigned. Never commit a private key or password. Verify the resulting installer with `Get-AuthenticodeSignature`. A valid signature can help establish publisher reputation, and SmartScreen warnings may still occur.

See [electron-builder’s signing documentation](https://www.electron.build/v26/docs/features/code-signing/) and [Microsoft’s SmartScreen guidance](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation).

## Mobile and TV

The Capacitor project in `android/` shares the player interface. Phones use a compact layout, tablets use the wider browse layout, and Android TV and Fire TV support directional-pad focus and selection. Android includes a TV launcher entry and banner.

With Node.js 24 installed, prepare the web assets with

```sh
npm ci
npm run build:mobile
npx cap sync android
```

For a debug APK, install Android Studio, the Android SDK and JDK 21, then run

```sh
cd android
./gradlew assembleDebug
```

On Windows use `gradlew.bat assembleDebug`. The APK is in `android/app/build/outputs/apk/debug/`. Test on a phone, tablet and Fire TV before distributing. Playback depends on the device WebView, codecs and provider stream formats. HLS generally offers the best mobile compatibility.

### Automatic Windows and Android releases

The [release workflow](.github/workflows/release.yml) builds the Windows installer and Android APK in parallel. Once both succeed, it attaches `Pulse-Player-Setup.exe` and `Pulse-Player-Android.apk` to the same GitHub release.

Configure Android signing once. Install GitHub CLI and JDK 21, sign in with an account that can manage repository Actions secrets, then run

```powershell
gh auth login
npm run setup:android-signing
```

The setup command prompts for a keystore password, creates a release key in your home directory and uploads the signing secrets to GitHub. It refuses to overwrite existing Android signing secrets. Back up `~/.pulse-player-signing/pulse-release.p12` and its password securely. Future updates must use the same key.

The workflow expects these repository Actions secrets.

- `PULSE_ANDROID_KEYSTORE_BASE64` contains the base64-encoded release keystore.
- `PULSE_ANDROID_STORE_PASSWORD` contains its password.
- `PULSE_ANDROID_KEY_ALIAS` identifies the signing key.
- `PULSE_ANDROID_KEY_PASSWORD` contains the key password.

Android version names and codes are derived from `package.json`. Without signing secrets, the release workflow stops before publishing. The [Android checks workflow](.github/workflows/mobile-check.yml) still produces a debug APK as a workflow artifact.

To release after configuring signing, choose a new version and commit it. For example

```powershell
npm version 1.7.2 --no-git-tag-version
git add .
git commit -m "Release 1.7.2"
git pull origin main --no-rebase --no-edit
git push origin main
git tag v1.7.2
git push origin v1.7.2
```

Choose an unused version and tag. Open **Actions** to monitor the build and **Releases** to download the files. The workflow uploads them automatically after all jobs succeed. To upload manually, open the release on GitHub, select **Edit**, attach the files and save.

The macOS builds are currently distributed without a trusted Developer ID signature or notarization. Public distribution may trigger Gatekeeper warnings. Configure Apple Developer ID signing and notarization before treating the DMGs as production-ready.

Windows builds remain unsigned unless you configure `WINDOWS_CSC_LINK` and `WINDOWS_CSC_KEY_PASSWORD` as Actions secrets for a compatible trusted code-signing certificate. The workflow requires signing when a certificate is supplied.

For Amazon Appstore distribution, submit the signed APK through the Amazon developer portal and complete device compatibility and store review. Direct installation on Fire TV requires the device’s applicable sideloading permissions.


## Channel guides

Pulse Player requests the Xtream programme table, then the short EPG. If neither supplies current or upcoming programmes, it tries the provider’s XMLTV endpoint. You can also enter a provider-supplied XMLTV URL under **Settings → Custom XMLTV guide**. A configured custom guide is tried first for that playlist. XMLTV channels are matched by EPG ID or exact display name. XMLTV responses are cached for the connected session. Some providers omit guide data for event channels or use different channel names, so those channels may still have no guide.

Use HTTPS provider URLs where possible. HTTP connections can expose credentials and stream traffic. Playlist credentials are currently stored in the app’s local web storage. Review secure storage and privacy requirements before public distribution.

## Testing

Run `npm test` for the automated guide, playlist and playback tests. For a local Electron playback smoke test, install FFmpeg with H.264 and AAC encoding support and point to its executable.

```powershell
$env:PULSE_TEST_FFMPEG = "C:\path\to\ffmpeg.exe"
npm.cmd run test:electron
```

The smoke test opens a hidden Electron window and serves generated test streams on localhost. It checks decoded audio, live fallback, delayed feeds, multi-view, movies, episodes, settings and playlist validation. Test files stay under `node_modules/.cache/pulse-smoke/`. No real subscription is needed.

The test window is muted. The build dependency overrides in `package.json` pin patched versions of glob, minimatch, semver and tar. When updating Electron Builder, review these overrides and rerun `npm audit`, the smoke test and installer builds.

## License

Pulse Player is released under the [MIT license](LICENSE). It uses Electron, hls.js, mpegts.js and IBM Plex fonts. Their respective licenses apply.
