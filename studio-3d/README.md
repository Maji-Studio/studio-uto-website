# Studio Uto reconstruction

Open `Studio Uto.blend` in Blender. The scene selector contains **01 • Architectural cutaway** and **02 • Inside Studio Uto**. The interior scene includes the roof and the entrance wall. Numpad 0 shows its entrance camera. The floor photograph is packed into the file.

The model uses the studio’s published dimensions of 14 × 7 m, a 7 × 7 m shooting bay, a 5.7 m high ceiling over the shooting bay and a 2.7 m ceiling over the kitchen. The supplied floor drawing labels the room 12.5 × 6.5 m. Openings, fixtures and furniture were placed by eye using the three phone photographs, the walkthrough and the studio’s existing photographs. Dimensions should be checked on site for production planning.

`Studio Uto - Gaussian splat.ply` contains the full photographic reconstruction in its own camera coordinate system. COLMAP registered 68 frames sampled at 4 fps from IMG_8108.MOV. Brush trained 330,000 Gaussians in 10,000 steps with seven frames held out. The first part of the pan and views far from the camera path show ghosting. The footage also includes people and part of the landing.

The website at `/studio-3d/` shows the cutaway with baked light in four light scenes (see below). The splat is not on the website. The earlier viewer that used it, with its compressed SPZ and fitted camera poses, is kept on the branch `prototype/studio-3d-variants`.

## Hero photograph and blackout set

Start both scripts on the checked-in blend. They call `remodel.apply()` on the architectural scene in memory. The editable source file retains the original furniture and room. The rendered/exported model has the two-storey glazing, heating pier, gathered curtains, ceiling rafts, lattice and stage lights reconstructed from `media/sicht-von-der-kueche-original.jpg`. A wheeled stool replaces the folding table.

`photo_solve.py` contains the half-resolution image picks, the full-frame pinhole fit and the window-to-shadow correspondences. Its main entry point prints the solved camera and sun in the conventions used by the stage. For the hero lens, apply the reported positive roll about local camera Z after aiming. The raw roof stays at 5.7 m. The visible acoustic ceiling finish and its services hang below it.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b "studio-3d/Studio Uto.blend" --python studio-3d/photo_solve.py
/Applications/Blender.app/Contents/MacOS/Blender -b "studio-3d/Studio Uto.blend" --python-exit-code 1 --python studio-3d/match.py -- <comparison-dir> 100 96
```

The comparison script writes the photo-camera render, an edge overlay, a 50% blend and a paired comparison. The paired comparison includes a full-frame pair above a native-resolution detail pair. It also renders the daylight cutaway and two views of the blackout set. The default hero frame is 1500 × 1000. The exterior cameras use 1500 × 938 for the 16:10 stage crop. The two optional arguments are resolution percentage and Cycles samples.

## Baked light for the website

`bake.py` exports `studio-baked.glb` with a shared lighting atlas in TEXCOORD_0. Cycles bakes diffuse direct and indirect light separately with five diffuse bounces. Each of the seven layers has an atlas PNG and a corresponding ground PNG.

| Layer | Sources and room |
| --- | --- |
| fill | Sky with roof and entrance open |
| sky | Sky through the closed shell |
| sun | Photo-matched midday sun |
| evening | Original low evening sun |
| tubes | Four kitchen luminaires, curtains drawn |
| spot | Truss spot, curtains drawn |
| set | Softbox and fresnel, curtains drawn |

The six `Film set • ` meshes have their own atlas region. This region is zero in daylight. The sweep unrolls as one chart. Each rod has one strip and separate caps. Film charts leave eight texels between islands at 2048 px.

The stool occupies a separate region which is zero in the three blackout layers. Both configurations are present in the GLB. The consumer controls visibility. The two gathered shooting-bay curtains use the stage's equal-span closure. The floor, shooting wall, high glazing and pier receive priority during UV packing. The truss chords and braces have continuous cylindrical strips in their own region. The material is `Truss aluminium`.

`bake.json` includes each new map’s square-root decoding scale, ground dimensions and floor-to-UV correspondence. Its additional `set` object contains `softbox` and `fresnel` entries with `position` and `target`, and a `camera` with `position`, `target` and vertical `fov`. Positions use website coordinates in metres.

`Interior • entrance return`, `Interior • raw ceiling`, `Interior • kitchen soffit` and `Interior • acoustic rafts` are inward-facing sheets. Use front-face rendering or hide them for cutaway views. The solid lighting roof and its kitchen overhang are occluders and stay out of the export. The exterior renders keep the sky-facing cut open.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b "studio-3d/Studio Uto.blend" --python-exit-code 1 --python studio-3d/bake.py -- <smoke-dir> 512 8
```

The gridded softbox lights the paper and the side of the camera. The fresnel crosses the set from camera right. The set camera sits at `[2.8, 1.5, 0]` and looks at `[-7, 2.5, 0]` with a 50° vertical field of view.

Cycles bakes direct and indirect irradiance separately. An emission pass labels each UV island and its padding. The filter averages only matching labels. Direct sun and evening shadows retain their original samples.

For delivery proofs, add a layer list and a render directory after the sample count. Use all seven layers for all views. The proof resizes the maps with Lanczos and encodes them as quality-90 WebP in memory. It uses the stage’s squared texels, scales, gains, card colours and ACES display transform.

The study bake writes direct and indirect comparisons. Its AO atlas uses a 35 cm contact radius. The production directory contains the seven atlas and ground pairs, the GLB and the metadata.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b "studio-3d/Studio Uto.blend" --python-exit-code 1 --python studio-3d/bake.py -- <mid-dir> 2048 128 fill,sky,sun,evening,tubes,spot,set <render-dir>
/Applications/Blender.app/Contents/MacOS/Blender -b "studio-3d/Studio Uto.blend" --python-exit-code 1 --python studio-3d/bake.py -- <production-dir> 4096 512 fill,sky,sun,evening,tubes,spot,set <render-dir>
```

Production settings are 4096 px and 512 samples. `pack-bake.mjs` takes the bake directory and delivery size. It converts the maps to WebP and copies the GLB and metadata into `public/studio-3d/baked/`. Replace the GLB, metadata and maps together so that their UVs match. Recapture the two fallback posters from the Tag canvas at 1440 × 900 and 390 × 844 after updating the published bake.
