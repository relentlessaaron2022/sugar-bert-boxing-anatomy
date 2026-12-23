# Sugar Bert Boxing Anatomy

Interactive 3D viewer for Sugar Bert Boxing. A full-body anatomy boxer stands in an orthodox stance and loops short boxing scenarios. Muscles light up by role while the heads-up display reads joint angles from the posed model.

## Run

```sh
npm install
npm run dev
```

Open `http://127.0.0.1:4173`.

```sh
npm run build
npm run build:site
```

`npm run build:site` writes a relative-path static build to `website/boxing-anatomy/`. See `WEBSITE_INSTALL.md` for the WordPress embed. This repository does not change sugarbertboxing.com.

## Live demo

The static build is published with GitHub Pages at https://relentlessaaron2022.github.io/sugar-bert-boxing-anatomy/

## Binary assets in this repository

The logo (`sugar-bert-boxing-logo.jpg`) and the 3D rig (`human-muscle-rig.meshopt.glb`) are stored as base64 text in `.binary-src/`. The GitHub Pages workflow restores them automatically. To restore them locally before `npm run dev` or `npm run build`:

```sh
mkdir -p public/brand public/rig
base64 -d .binary-src/sugar-bert-boxing-logo.jpg.b64 > public/brand/sugar-bert-boxing-logo.jpg
cat .binary-src/glb.part0* | base64 -d > public/rig/human-muscle-rig.meshopt.glb
```

## What it shows

Eleven looping scenarios: Jab, Cross, Lead Hook, Rear Uppercut, Jab–Cross, Jab–Cross–Hook, Slip and Counter, Bob and Weave, High Block, Footwork Pivot, and Shadow Boxing.

Each scenario has a timeline, play/pause, 0.25× / 0.5× / 1× speed, camera presets, optional anatomy labels, and click-to-name on a muscle. Elbow and shoulder numbers are computed from the posed joints. Hip rotation is the pose angle. The app does not report measured force or power.

## Sources

- **Human Muscle Rig** v1.1.0 by Robin Neubauer. Viewer posing code is MIT. Release assets are CC BY 4.0, adapted from BodyParts3D. See `public/rig/human-muscle-rig.NOTICE.md` and `third_party/human-muscle-rig-MIT.txt`.
- **MoveKit Exercise Database**. Exercise data by MoveKit, licensed under CC BY 4.0. The Shadow Boxing scenario shows MoveKit muscle groups and the dataset MET estimate. Jump rope, medicine-ball throw, medicine-ball slam, and burpee are listed in Credits as related conditioning rows. Watermarked preview videos are not included.
- **Flexodeal** (LGPL-2.1) is credited as the finite-element muscle library named in the source post. It is not linked or simulated here. Activated muscles use a small visual swell only.
- The Sugar Bert Boxing wordmark is the official logo file, shown unchanged on a white plate.

The Credits panel in the app repeats the required attribution.
