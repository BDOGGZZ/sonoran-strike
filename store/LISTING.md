# Play Store listing kit

Everything here is ready to paste into the Google Play Console if you ever publish the app. Making it cost nothing. Publishing needs a Google Play developer account, which has a one time $25 fee, so nothing here has been submitted.

## Files in this folder

| File | Use it for | Size |
| --- | --- | --- |
| `feature-graphic.png` | Feature graphic | 1024 x 500 |
| `1-action.jpg` | Phone screenshot 1 | 1920 x 1080 |
| `2-jetpack.jpg` | Phone screenshot 2 | 1920 x 1080 |
| `3-outfits.jpg` | Phone screenshot 3 | 1920 x 1080 |
| `4-scoreboard.jpg` | Phone screenshot 4 | 1920 x 1080 |
| `5-menu.jpg` | Phone screenshot 5 | 1920 x 1080 |
| `6-flag.jpg` | Phone screenshot 6 | 1920 x 1080 |
| `7-night.jpg` | Phone screenshot 7 | 1920 x 1080 |
| `8-career.jpg` | Phone screenshot 8 | 1920 x 1080 |
| `../icons/icon-512.png` | App icon | 512 x 512 |

The app bundle to upload is `PaintballPark.aab` from the "latest" release on GitHub. It only appears once the `ANDROID_SIGNING` secret is set up (see [SIGNIN-SETUP.md](../SIGNIN-SETUP.md), step 5A).

## Store text

**App name** (30 characters max)

Paintball Park

**Short description** (80 characters max)

Team paintball in the park, day or night. Play bots or friends, unlock outfits.

**Full description**

Grab your buddies, pick a team, and play paintball in the park.

Paintball Park is a fast, clean team shooter where one hit and you're out. Duck behind inflatable bunkers, fire paint across the field, and strap on a jetpack to fly over the action and land on floating platforms.

PLAY YOUR WAY
• Play against bots any time, even offline, on Easy, Normal or Hard
• Host an online game and send friends an invite link, show them a QR code, or share the four letter room code
• Blue team against Red team, 3 v 3, 4 v 4 or 5 v 5, in short, normal or long matches
• Five modes: Elimination; Center flag, where you run the flag from the middle bunker into the other team's ring; Hold the zone; Tag rush, where you are back in seconds and the first team to the tag goal wins; and Takeover, where everyone you tag joins your team
• Four fields to play on, including Sky, a skyway of floating decks you hop between with your jetpack
• Pick your marker: Standard, Rapid or Long barrel, each with its own feel
• Warm up in Target practice: a minute against pop up targets, chasing your best score
• Play by day, at sunset, or at night under the floodlights

LOOK GOOD DOING IT
• Earn coins for every tag, round and match you win, plus a daily first win bonus
• Three new daily challenges every day pay extra coins
• Level up as you play, track your wins, tags and best matches on your Career screen, and earn 23 awards that pay coins
• Spend them on hats and helmets, body styles, jetpack flames, marker finishes and comic tag bursts (POW!) that everyone sees when you tag someone
• Your friends see your outfit in online games
• Outfits are only for looks. They never change how you play.

MADE FOR PHONES
• Simple touch controls: move with your left thumb, aim with your right, and drag the buttons wherever you like
• Optional gyro aim: turn the phone to aim, all the time or only while zoomed in
• Game controllers work too
• Clean comic book style graphics with smooth frame rates
• Relaxed menu music, sound and vibration switches, three graphics levels and adjustable look speed

No ads. No real money purchases.

**Category:** Game, Action

**Contact email:** use an address you are happy to show publicly (the Play Console requires one).

**Privacy policy URL:** https://bdoggzz.github.io/sonoran-strike/privacy.html

## App content answers

These match what the game does today. Answer the Play Console's questions yourself and check them against Google's current wording, since the forms change.

**Ads:** No, the app has no ads.

**In app purchases:** None. Coins are earned only by playing and cannot be bought.

**Target audience:** 13 and over is the simplest choice. Choosing ages under 13 brings in Google's Families rules, which ask for more.

**Content rating (IARC questionnaire):** It is a paintball game. Players are tagged by paint and sit out the round. There is no blood or gore, nobody is shown getting hurt, and there is no bad language, no gambling and no user generated text other than player names. Online play is only with people who have your room code, and there is no chat.

**Data safety:**

* Without Google sign in (how the app ships now): the app collects no personal data. Coins, outfits, the match record and settings stay on the phone.
* With Google sign in turned on: the app stores a Google account ID together with coins, outfits and the player's match record in Firebase, to keep them across devices. It is not shared with anyone, it is sent encrypted, and players can delete it from the menu with "Delete my data".
* Online games connect phones directly to each other. A free public server (PeerJS) introduces them, and like any server it sees IP addresses while connecting. The game does not store them.

## Things Google asks of new accounts

* New personal developer accounts have to run a closed test with a minimum number of testers for two weeks before the app can go public. At the time of writing that is 12 testers for 14 days. Check the Play Console for the current rule.
* Use Play App Signing. The key in `ANDROID_SIGNING` becomes your upload key.
* Phones that installed the old test APK need to uninstall it once before installing a signed build.
