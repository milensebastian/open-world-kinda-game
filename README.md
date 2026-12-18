# Sora Bay

A free-roaming island city built with Three.js, TypeScript, React and Vite. Both / and /world open at Central Plaza.

Run npm ci and npm run dev for development. Build with npm run build and serve dist at the site root.

Use WASD to walk, Shift to run, Space to jump, E to ride or park a bicycle, M to travel and Esc for controls and sound. The camera follows your heading. Hold W with A or D to steer, drag to look around and scroll to zoom.

## Models

The 27 GLBs in public/city are Kenney CC0 assets from [tge-assets](https://github.com/Hidencod/tge-assets/tree/910146fb1a9e598f9eafd3bf0fa6ef8294d5f693/packs). Buildings come from City Kit Commercial and City Kit Suburban, vehicles from Car Kit and street furniture from Retro Urban Kit. The [Industrial kit](https://kenney.nl/assets/city-kit-industrial) supplies the water towers, chimneys, solar arrays and tanks. The awnings, doors, balconies and bins use [Retro Urban Kit](https://kenney.nl/assets/retro-urban-kit). The ink shader, cable spans and satchels are original additions.

The three original animated character bases in public/people are optimized adaptations of VRoid AvatarSample A, B and C from [madjin/vrm-samples](https://github.com/madjin/vrm-samples/tree/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/stable). These are subject to [VRoid sample terms](https://vroid.pixiv.help/hc/en-us/articles/4402394424089). Keep them separate from the CC0 license. The game uses a runtime animation adapter in src/characterArt.ts.

Six additional NPC models come from the [VRoid beta collection](https://github.com/madjin/vrm-samples/tree/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta). HairSample_Male, HairSample_Female, Sakurada_Fumiriya, Sendagaya_Shino, Victoria_Rubin and Vita each declare CC0 in the original VRM metadata. The player uses AvatarC. NPCs have individual profiles in src/profiles.ts. Their tools and wearables live in src/wardrobe.ts and their motion in src/poses.ts.

To regenerate the character assets, save the three original stable VRM files as AvatarA.vrm, AvatarB.vrm and AvatarC.vrm. Keep the beta model filenames as listed above. Run the converter with Pillow installed.

```sh
python scripts/avatar.py AvatarA.vrm AvatarB.vrm AvatarC.vrm
python scripts/avatar.py HairSample_Male.vrm HairSample_Female.vrm Sakurada_Fumiriya.vrm Sendagaya_Shino.vrm Victoria_Rubin.vrm Vita.vrm
```

## Verification

The smoke test uses the GLB skeletons with image decoding stubbed out. It checks building counts, spawn clearance, route creation and animated bone transforms. Check textures and lighting in a WebGL browser.

```sh
npx esbuild scripts/check.mjs --bundle --platform=node --format=esm --outfile=node_modules/check.mjs
node node_modules/check.mjs
```

Run npm run dev and open /cast.html to inspect the ten central roles. Use /cast.html?1, /cast.html?2 and /cast.html?3 for the remaining residents. This development review page is excluded from the production build.

## Movement

The VRoid rig uses a distance-driven stride, a two-segment knee solver, terrain sampling and blended upper-body motion. The game uses metres and seconds, with 9.81 m/s² gravity during free flight. This is a kinematic controller on the globe. Clothing, impacts and muscles are not simulated.

Design references include [Three.js skeletal animation blending](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_animation_skinning_blending.html) and [ecctrl character movement](https://github.com/pmndrs/ecctrl). The motion samples are bundled locally. Open /cast.html?motion on the development server for a side-view walk and run comparison. The checks above also exercise grip positions, foot motion, coasting and ballistic jumps at 30, 60 and 120 Hz.

### Motion capture credits

The standing, walking and jogging samples come from the [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/), supported by NSF grant 0196217. BVH conversions by Bruce Hahne (cgspeed), distributed via [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap). Source takes are [77_02](https://github.com/una-dinosauria/cmu-mocap/blob/master/data/077/77_02.bvh), [02_01](https://github.com/una-dinosauria/cmu-mocap/blob/master/data/002/02_01.bvh) and [02_03](https://github.com/una-dinosauria/cmu-mocap/blob/master/data/002/02_03.bvh).

To regenerate `src/cmu.json`, place those three BVH files in one directory and run `python scripts/mocap.py <directory>` with NumPy and SciPy installed. The baker trims the reference poses, removes travel and resamples looped body directions and ankle trajectories. The game blends them by distance and speed, preserving terrain contact through leg IK. Other activities use the existing procedural poses.
