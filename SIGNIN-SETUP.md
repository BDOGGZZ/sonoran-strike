# Turning on Google sign in (free)

Outfits already work without this: coins and outfits are saved on each device. These steps turn on
**Sign in with Google**, so that buying an outfit needs a Google sign in and your coins and outfits are
saved to your Google account and follow you to any phone or computer.

Everything here uses Firebase's free **Spark** plan. It needs no credit card. Never click **Upgrade** or
pick the **Blaze** plan, and nothing will ever cost money. The free plan allows about 50,000 saves read
and 20,000 written every day, far more than this game needs.

Only the owner of the Google account can do these steps (they need your own sign in). They take about
ten minutes. Each step says exactly where to tap.

## 1. Make the Firebase project

1. Open **console.firebase.google.com** and sign in with your Google account.
2. Tap **Create a project** (or **Add project**). Name it `Paintball Park`. Tap Continue.
3. Turn **Google Analytics** off (the game does not use it). Tap **Create project**, then Continue.

## 2. Turn on Google sign in

1. In the left menu open **Build**, then **Authentication**, then tap **Get started**.
2. On the **Sign-in method** tab tap **Google**, switch it to **Enable**, pick your email as the
   support email, and tap **Save**.
3. Open the **Settings** tab, then **Authorized domains**, tap **Add domain** and type
   `bdoggzz.github.io`. Tap Add.

## 3. Make the database

1. In the left menu open **Build**, then **Firestore Database**, then **Create database**.
2. Pick a location close to you (for example `nam5 (United States)`), then **Start in production mode**,
   then **Create**.
3. Open the **Rules** tab. Delete what is there and paste everything from the file
   [`firestore.rules`](firestore.rules) in this repo. Tap **Publish**.
   These rules let each player read and change only their own coins and outfits.

## 4. Connect the web game

1. Tap the gear next to **Project Overview**, then **Project settings**.
2. Under **Your apps** tap the **Web** button (it looks like `</>`). Name it `Paintball Park web`.
   Leave Firebase Hosting unticked. Tap **Register app**.
3. Firebase shows a block of code with `const firebaseConfig = { apiKey: ..., authDomain: ..., ... }`.
   Copy just that `{ ... }` part and either:
   * paste it to Claude in the chat, and it will put it in the game for you, or
   * open [`firebase-config.js`](firebase-config.js) on GitHub, tap the pencil, replace `null` with it,
     and commit.

These values are not secret. Every Firebase web app ships them in its page; the database rules
above are what keep each player's data private.

Once that is in, the website shows **Sign in with Google** in the menu, and the shop asks you to sign
in before buying.

## 5. Connect the Android app

The Android app signs in with Google's own sign in sheet, which needs two more things.

**A. The app's signing key** (so Google knows the app is really yours)

1. Claude made a signing key for the app and sent it to you in the chat as a file named
   `ANDROID_SIGNING.txt`. Keep a copy somewhere private, like your own Google Drive. Never post it
   anywhere public. Without it you cannot release updates that install over the old app.
2. On GitHub open this repo, then **Settings**, then **Secrets and variables**, then **Actions**.
3. Tap **New repository secret**. Name: `ANDROID_SIGNING`. Value: everything in `ANDROID_SIGNING.txt`
   (both the first line and the long block under it). Tap **Add secret**.

From the next build on, the Android app is a proper signed release, and an Android App Bundle
(`PaintballPark.aab`, the file the Play Store wants) is published next to the APK. Phones that have the
older test version need to uninstall it once before installing the signed one.

**B. Register the app in Firebase**

1. In Firebase open **Project settings** again, and under **Your apps** tap **Add app**, then **Android**.
2. Package name: `com.paintballpark.game`. Nickname: `Paintball Park Android`.
3. **Debug signing certificate SHA-1**: paste
   `71:DA:53:39:E4:98:04:EB:0E:9D:A0:49:C5:B7:B5:63:B4:8C:CF:3F`
4. Tap **Register app**, then **Download google-services.json**. Skip the remaining steps.
5. Back in **Project settings**, find the Android app, tap **Add fingerprint**, and also add the SHA-256:
   `0C:A5:F7:E6:C2:BB:56:DD:80:11:1F:7E:18:60:41:CB:AD:79:57:9E:1B:19:02:6D:A5:B4:EE:A1:AF:F7:A7:E0`
6. Put `google-services.json` in the top folder of this repo: on GitHub tap **Add file**, then
   **Upload files**, and commit. (Or send it to Claude.) Like the web config, it is not a secret.

The next Android build includes Google sign in. Until both A and B are done, the app keeps working
with outfits saved on the phone only.

## Good to know

* Coins are counted by the game itself, so a determined cheater could give themselves coins. That only
  affects their own outfits, never anyone else's game, and outfits are purely cosmetic.
* Outfits are bought with coins earned by playing, never with real money. Selling things for real money
  in the Play Store would need a Google Play developer account, which costs a one time $25 fee, so it
  is not set up.
* Publishing on the Play Store also needs that $25 account. The website and the APK download from the
  Releases page stay free.
