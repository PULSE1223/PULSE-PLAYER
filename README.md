# Pulse Player

<p align="center">
  <img src="logo.svg" width="104" height="104" alt="Pulse Player heartbeat and play logo">
</p>

Pulse Player is an open-source Windows desktop player for Xtream Codes services. Browse Live TV, Movies and Series, and manage multiple playlists in one app.

Pulse Player provides no channels, content or subscriptions. You need an account from a provider and should only use content you have the right to watch.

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

Use **Playlists** to switch accounts. **Settings** includes the live stream format, category visibility, viewing history, time format and a parental PIN for adult categories.

## Build from source

On Windows, install Node.js 20 and npm, then run

```powershell
npm install
npm start
```

To build the x64 NSIS installer, run

```powershell
npm run dist
```

The installer is written to `dist/Pulse-Player-Setup.exe`. You can also use `RUN-DEV.bat` or `BUILD-INSTALLER.bat` to install dependencies and run the corresponding command.

## Releases and signing

The [release workflow](.github/workflows/release.yml) builds on Windows when a `v*` tag is pushed and attaches the installer to a GitHub release. Set the package version to match the intended tag before releasing.

Authenticode signing requires a trusted code-signing certificate and access to its private key or an authorized signing service. The current workflow does not supply signing credentials. To enable signing, configure electron-builder with the certificate or service credentials using protected CI secrets. For a compatible certificate file, electron-builder supports `CSC_LINK` and `CSC_KEY_PASSWORD`. Never commit a private key or password. Verify the resulting installer with `Get-AuthenticodeSignature` before publishing. A valid signature can help establish publisher reputation, and SmartScreen warnings may still occur.

See [electron-builder’s signing documentation](https://www.electron.build/v26/docs/features/code-signing/) and [Microsoft’s SmartScreen guidance](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation).

## License

Pulse Player is released under the [MIT license](LICENSE). It uses Electron, hls.js, mpegts.js and IBM Plex fonts. Their respective licenses apply.
