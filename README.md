# Paintball Park

A first person paintball game in a sunny city park. You and your buddies take one team, the other side takes the other, and one hit means you are out. Win three rounds to take the match.

Everyone wears a jetpack. Hold the jet to fly over bunkers, hover for a shot, or land on the inflatable decks and bunkers that float on tethers above the field. Fuel lasts a few seconds and refills once you are standing on something.

## Play

* **In a browser (phone or computer):** https://bdoggzz.github.io/sonoran-strike/
* **Install on iPhone:** open the link in Safari, tap Share, then **Add to Home Screen**.
* **Install on Android:** open the link in Chrome and tap **Install app**, or download `PaintballPark.apk` from the **Releases** page.

## Play with friends online

1. One person taps **Host online game**. A four letter room code shows up.
2. Everyone else types that code and taps **Join**.
3. In the lobby each player picks Blue or Red. Empty spots can be filled with bots.
4. The host taps **Start match**.

Online play is free. Players connect straight to each other (peer to peer), and the host's device runs the match. Some cell networks block direct connections, so if a friend cannot join, try WiFi.

## Controls

**Phone:** left thumb moves (push all the way to sprint), right thumb looks. Hold the paint button to fire and slide it to aim while you shoot. Hold the flame button to fly (you can slide it to aim too). The scope button zooms and the arrows button crouches. Turn the phone sideways.

**Computer:** WASD to move, Shift to sprint, hold Space to fly, mouse to aim, left click to shoot, right click to zoom, C to crouch, Esc to pause.

## Tech

Plain JavaScript and [three.js](https://threejs.org), no build step and no server to pay for. Online play uses [PeerJS](https://peerjs.com) (WebRTC). The look is a comic book finish on smooth rounded models: ink outlines, printed halftone dots in the shadows, monochrome team colored players and pop up comic words when you tag someone. Real time shadows, a soft sky and synthesized sound. Low, Medium and High graphics settings, plus automatic resolution scaling, keep phones running smoothly.

The Android app is built by GitHub Actions with Capacitor (`.github/workflows/android.yml`).
