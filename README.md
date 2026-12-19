# Pulse Player

![Latest release](https://img.shields.io/github/v/release/djs122/PULSE-PLAYER)

An open-source Windows media player for Xtream Codes IPTV services: live TV, movies and series, with support for multiple playlists.

Pulse Player is only a player. It includes no channels, movies, playlists or subscriptions. Use it only with content you have the right to watch.

## Install
[Download the latest installer](https://github.com/djs122/PULSE-PLAYER/releases/latest/download/Pulse-Player-Setup.exe), then run it. This link always points to the newest version, so these instructions never need updating.

The installer puts Pulse Player in Program Files, adds Desktop and Start Menu shortcuts, and lists it under Settings > Apps. Windows SmartScreen may warn about an unsigned app: choose More info, then Run anyway.

All releases are on the [Releases](../../releases) page.

## Build from source
Requires Node.js 18 or newer.

    npm install
    npm start          # run in development
    npm run dist       # build the installer into dist/

## Release a new version
1. Change `version` in package.json, for example to 1.6.0.
2. Commit and push, then push a matching tag:

       git tag v1.6.0
       git push origin v1.6.0

GitHub Actions builds the installer and publishes it to a new release automatically.

## Licenses
Pulse Player is MIT licensed. It uses Electron (MIT), hls.js and mpegts.js (Apache-2.0), and IBM Plex (SIL Open Font License).
