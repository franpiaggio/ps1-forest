# Infinite Forest

A photo hunt in an endless procedural forest, seen through a PS1 camera.

[Play the published version](https://franpiaggio.github.io/ps1-forest/)

## The roll

Eight frames, two per season. Each pair starts at a different trailhead with a wide lens. There are no mandatory subjects or time limits. A gold star in the viewfinder means the camera has spotted a new tag. Look for a gesture, or change the angle to discover a landscape detail.

| Season | Wildlife | Another shot |
| --- | --- | --- |
| Summer | A stag grazing by the bank | Ripples and cattails |
| Autumn | A red fox following a scent | Mushrooms beside fallen timber |
| Winter | A snow hare raising its ears | Tracks, cracked ice or the northern lights |
| Spring | A spotted fawn nibbling grass | Butterflies, lupines and flowering trees |

Pick the starting season in Settings. To explore without using film, open Explore → Walk, then pause and choose Next season.

Try for a season pair. Photograph an animal with its head and hindquarters in the frame, then capture a local detail in a separate photo. The two shots can be taken in either order. A checkmark in the finder indicates a pair worth 160 extra points within the frame cap.

Switch on follow while the animal is visible to keep it in frame as you zoom or crouch. Pan manually to release it. Running startles animals from farther away. When an animal looks up, crouching or backing away can keep it from bolting.

Keep a photo to advance, or spend the roll's single retake. A blank shot costs nothing. At the end select any frame to download its PNG or save the contact sheet. The device stores the best score and graphics tier. Photos stay in memory until you leave the roll.

### Look at the animation

Add `?fauna` to the game URL. Pick an animal with 1–4, drag to orbit and use the wheel to zoom. Pause with Space or slow playback to a quarter of normal speed. The alert button simulates an approach.

## Run locally

```sh
npm ci
npm run dev
node --test
npm run build
```

Vite serves the game at `http://localhost:5188/ps1-forest/`. Add `?seed=8732` to repeat a forest with the same settings and tier. The Pages workflow deploys pushes to `main`. Feature branches can be tested with the local server.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD, Shift to run | Left stick |
| Look | Mouse, drag or arrows | Drag outside the stick |
| Take a photo | Space or click with mouse captured | Shutter |
| Follow / release | F or hold right mouse | Tap animal name |
| Lens (1×, 1.6×, 2.5×, 3.5×) | Z or wheel | Lens button |
| Crouch / stand | C | Low |
| Thirds grid | G | Grid |
| Keep / retake | Space / R | Keep / Retake |
| Pause | Esc or P | Pause button |

Pause to toggle ambience, music and supported motion controls. Press O on desktop to hide or restore the HUD. Explore includes Walk, Demo and Tree studio. In Walk or Demo, R rerolls the forest. Use `?debug` on desktop for the live render controls or `#record` for demo capture.

## Scoring

Each frame earns up to 1,000 points. Composition considers placement, size and overlapping trunks. Scoring uses the actual camera, lens and distance to the fog. The subject check is geometric and approximate. Dense foliage can still obscure some detected subjects.

New tags pay full value. Repeated tags pay 40% except for composition and the season pair bonus. A very similar camera position, view and focal length multiplies the score by 0.55. Background tags share a budget so that collecting distant trees alone is less effective than composing a subject. Frame grades start at D, C (300), B (520), A (720) and S (880). The roll grade uses average points per frame.

## Rendering

- The title is a small procedural canvas. The 3D game loads on entry. Audio waits for playback and the leaf atlas waits for autumn.
- Seeded chunks cache tree matrices. A stationary camera reuses the previous frustum results. Grass clumps use two crossed quads with vertex wind. Tree shadows refresh periodically or after larger movements.
- The normal renderer uses one low-resolution colour target and one full-screen triangle for grading, dithering and quantisation. The original composer is available via `?debug`.
- Seasonal sites mix a stable salt into the seed and weight species without modifying the forest settings. The same creek field drives placement, terrain, grass and the photo meter. Winter skips deciduous leaf draws and their shadows. Water, ice and night sky use the existing ground and sky passes.
- Each animal uses an indexed surface built from joint-attached cross sections. The torso, ears, head, feet and tail share one draw. A separate contact shadow follows the ground instead of waiting for the forest shadow cache. Plants and butterfly wings use instanced batches.
- The walk stores foot contacts in world space. Elbows and hind knees bend in opposite directions. The hare uses separate take-off and landing poses. The camera checks the head, body and rump against the frustum, terrain and trunks before awarding a portrait.
- Review, pause and the contact sheet suspend world rendering. Shots copy the actual PS1 buffer without overlays. PNG encoding only runs on download.

## Credits

The trees come from Daniel Greenheck's [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT), and this project started from his Codrops article [Fractals to Forests](https://tympanus.net/codrops/2025/01/27/fractals-to-forests-creating-realistic-3d-trees-with-three-js/).

The grass technique — crossed alpha cards with a base-to-tip gradient and noise-driven wind — is adapted from [FluffyGrass](https://github.com/thebenezer/FluffyGrass) by Ebenezer (MIT), along with its blade and noise textures.

Bark and leaf textures are editable copies extracted from ez-tree; their original photo sources are listed in [`src/assets/trees/CREDITS.txt`](src/assets/trees/CREDITS.txt).

Built with [Three.js](https://threejs.org/), [postprocessing](https://github.com/pmndrs/postprocessing), [three-good-godrays](https://github.com/Ameobea/three-good-godrays), GSAP and lil-gui.

## License

MIT — see [LICENSE](LICENSE).
