# Paintball Park

A first person paintball game in a sunny city park. You and your buddies take one team, the other side takes the other, and one hit means you are out. Win three rounds to take the match.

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

**Phone:** left thumb moves, right thumb looks, the big button fires, the small button crouches. Turn the phone sideways.

**Computer:** WASD to move, mouse to aim, click to shoot, C to crouch, Esc to pause.

## Tech

Plain JavaScript and [three.js](https://threejs.org), no build step and no server to pay for. Online play uses [PeerJS](https://peerjs.com) (WebRTC). Smooth rounded models, real time shadows, a soft sky and synthesized sound. Low, Medium and High graphics settings keep phones running smoothly.

The Android app is built by GitHub Actions with Capacitor (`.github/workflows/android.yml`).
