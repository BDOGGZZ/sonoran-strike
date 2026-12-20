# Sonoran Strike

A first person shooter set on **real Arizona terrain**. Fight waves of armed raiders across four real places, built from real elevation data:

| Map | Area | Elevation |
| --- | --- | --- |
| Sedona: Cathedral Rock | 34.82N 111.79W | 3,910 to 5,729 ft |
| Grand Canyon: South Rim | 36.06N 112.11W | 3,021 to 7,275 ft |
| Phoenix: Camelback Mountain | 33.51N 111.96W | 1,193 to 2,681 ft |
| Monument Valley: The Mittens | 36.99N 110.09W | 5,017 to 6,584 ft |

There is also a **neighborhood map** of the blocks around 3301 W Paradise Dr, Phoenix (85029), built from real OpenStreetMap data: the real streets with their names, every house at its real footprint and height, real backyard pool locations, parks and school grounds. The family that lives there (Justin, Meg, Judah and Cohen) are fictional characters you can talk to for supplies.

Each map is a 6 km square of real ground from the public Terrain Tiles dataset (USGS based elevation), at 1:1 scale. Landmarks such as Mather Point, Cathedral Rock and the Camelback summit sit at their real coordinates, and the HUD shows your live latitude, longitude and elevation.

## Play

* **In a browser (phone or computer):** open the GitHub Pages link for this repository.
* **Install as an app on iPhone:** open the link in Safari, tap Share, then **Add to Home Screen**.
* **Install as an app on Android:** open the link in Chrome and tap **Install app**, or download `SonoranStrike.apk` from the **Releases** page.

It works offline after the first load.

## Weapons and supplies

You carry three guns, each with its own feel: an **M4 carbine** (full auto, red dot sight), an **M17 pistol** (fast and accurate) and an **M870 pump shotgun** (one shell at a time, devastating up close). Recoil climbs while you hold the trigger and settles back when you let go, aiming down the sights tightens your shots, and headshots do extra damage.

**Ammo boxes** and **medkits** are scattered around every map. Look for the light beams (amber for ammo, green for health) and walk over them to pick them up. Each one comes back 35 seconds after you take it. Raiders also drop supplies.

## Controls

**Phone:** left thumb moves (push to the edge to sprint), right thumb looks around. Hold FIRE and drag it to aim while shooting. AIM zooms in, R reloads, GUN switches weapons. Tap the minimap for the full map.

**Computer:** click to start, WASD to move, mouse to look, left click to fire, right click to aim, Shift to sprint, Space to jump, R to reload, 1 2 3 or the mouse wheel to switch guns, Q for your last gun, E to talk, M for the map, Esc to pause.

## Tech

Plain JavaScript and [three.js](https://threejs.org), no build step. Physically based lighting, an atmospheric sky, real time shadows, instanced desert plants (saguaros, junipers, ponderosa pines), particle effects and synthesized sound. Graphics settings (Low, Medium, High) keep phones running smoothly.

The Android app is built by GitHub Actions with Capacitor (`.github/workflows/android.yml`).

Elevation data: Terrain Tiles on AWS (Mapzen terrarium format), derived from USGS 3DEP and other public sources.

Neighborhood map data: OpenStreetMap contributors and the Overture Maps Foundation, available under the Open Database License (ODbL). The file `maps/home_osm.json` is built by `tools/build_home_map.py` from the free public Overture Maps release on AWS.
