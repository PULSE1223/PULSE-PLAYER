# Pulse Player

An open-source Windows media player for Xtream Codes IPTV services: live TV, movies and series, with support for multiple playlists.

Pulse Player is only a player. It includes no channels, movies, playlists or subscriptions. Use it only with content you have the right to watch.

## Install
Download `Pulse-Player-Setup-x.y.z.exe` from the [Releases](../../releases) page and run it. It installs to Program Files and appears in Windows Settings > Apps.

## Build from source
Requires Node.js 18 or newer.

    npm install
    npm start          # run in development
    npm run dist       # build the installer into dist/

## Release
Push a tag such as `v1.1.0` (it must match the version in package.json). GitHub Actions builds the installer and attaches it to a new release.

## Licenses
Pulse Player is MIT licensed. It uses Electron (MIT), hls.js and mpegts.js (Apache-2.0).
