# Bengaluru mesh generation

Atlas combines the HSR detail pipeline below with the [regional mesh compiler](city_streaming_architecture.md). For a full release, follow the [citywide rebuild sequence](data.md) and verify that the published meshes and Walk obstacles agree.

## HSR detail tiles

After [preparing the data](data.md), install the locked JavaScript dependencies with `pnpm install --frozen-lockfile`. The mesh step also uses Python 3.12, NumPy, Shapely 2.1+, Pillow 13.0.0 and mapbox-earcut 2.1.0. Run from the project root in an offline build directory before copying the release into a running server.

```sh
python pipeline/mesh.py
python pipeline/amenities.py
node pipeline/mesh-compress.mjs
python pipeline/mesh_test.py
python pipeline/occlusion.py
python pipeline/skyline.py
python pipeline/rickshaw.py
python pipeline/fleet.py
node pipeline/fleet-views.mjs
python pipeline/people.py /path/to/base.obj /path/to/makehuman_system_assets_cc0.zip /path/to/makehuman/data/targets
python pipeline/canine.py
python pipeline/feline.py
python pipeline/bovid.py
python pipeline/metro.py
python pipeline/life.py
python pipeline/materials.py
python -m unittest discover -s pipeline -p '*_test.py'
```

Supply the [pinned MakeHuman CC0 mesh](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj) used for the hiker as `base.obj`. The crowd compiler also needs the [CC0 system pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), FFmpeg and the [targets directory at that same revision](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/targets). See [crowd assets and reproduction](living_city.md#rebuilding-the-pedestrians). Keep the source cache from `sources.py` available. `life_sources.py` reads supplemental access and road flags from the same pinned Parquet files using HTTP byte ranges during generation. See the [street simulation](living_city.md) for assumptions and checks.

The [dog](../pipeline/canine.py), [cat](../pipeline/feline.py), [goat and cow](../pipeline/bovid.py) are original procedurally skinned meshes. They share the [mesh writer](../pipeline/canine_mesh.py) and a 23-joint parent hierarchy. All offsets are in metres. [The limb solver](../src/features/atlas/engine/living/quadruped-gait.ts) reads bone lengths from each released model. Recheck sole height, body centre, footprint and stride in [the species table](../src/features/atlas/engine/living/animals.ts) after changing proportions. The Python tests inspect the released assets, and the runtime tests reconstruct planted paws and hooves from joint rotations.

### Moving fixtures and vehicle parts

The near layer shares material batches with the existing entrances. Rebuild via `pipeline/amenities.py` followed by `pipeline/mesh-compress.mjs`. Publish the 64 near GLBs together with the matching `tileset.json`. Leave the coarser layers intact when only hardware changes.

- `frontages.py` encodes two banks of four display types with UV V offsets 4 and 5. Texture repeat keeps the four rear images available while the foreground contents follow the sign. The sign uses offset 2.
- `street_hardware.py` packs slat and rail depth below the head box in V with offsets 10 and 20 respectively. U modulo 10 is travel in metres. `roller.ts` clamps individual slats under the housing and translates the pull bar as a rigid assembly. Hardware sits within the existing entrance envelope.
- `extras.shopLights` in the tileset stores the facade centre and signed half-span in east/north metres. Outward is the clockwise perpendicular. Missing metadata disables shop spill without disabling headlights. These positions follow the inferred frontage geometry.
- Fleet UV V above 0.1 marks a tyre radius, with longitudinal hub position in U. Negative V marks articulated blades with spindle in U and radial distance in −1−V. `wipers.py` and `engine/living/wipers.ts` must use the same crown, anchors and glass dimensions. The wipers share a draw with the cabin. Both auto-rickshaws have named wheel nodes under the sprung body.

`fleet.py` combines the passenger profiles in `car_panels.py` and `car_details.py` with the two-wheelers in `two_wheelers.py` and passenger and goods carriers in `local_transport.py`. Regenerate the `public/atlas/fleet-*.glb` files together. Keep the body dimensions, glass tags and model-space axes aligned with `engine/living/cabin.ts`. The headrests and driver are shaded through the window surfaces. The [Walk benchmark](realism_benchmark.md) checks the side view and an approaching car after a rebuild.

After either moving vehicle generator or any change to the ordering of `fleetKinds`, run [the view baker](../pipeline/fleet-views.mjs) with Node and FFmpeg. It reads the uncompressed meshes and projects 12 azimuths and a roof view for each vehicle. Each 48 × 32 cell has a diffuse image and a matching paint, clothing and lamp mask in the right half of `fleet-views.webp`. The baker checks coverage, distinct rows, lamps at both ends and an encoded size below 1 MiB before writing. Publish the sheet and the model registry together. The [view mapping](../src/features/atlas/engine/living/fleet-views.ts) uses the same projection offline and in the browser.

The 64 base tiles cover an eight-by-eight grid of 512 m cells. Each base GLB includes the terrain, parks, paths, roads, trees and buildings. Cesium streams the visible cells and adds detail tiles for rooftop structures and smaller branches and roots using an 8 m geometric error. Empty detail cells have no children. The 3D Tiles 1.1 root is in metres east, north and up at the origin in [data.md](data.md). The application supplies the Earth-fixed transform. A standalone loader needs the same transform.

The compiler uses the southwest-to-northeast diagonal for each terrain cell and clips merged road ribbons and park polygons against these triangles before interpolating height. Paths, shoulders and stripes sit a few centimetres above their underlying surface. At street level, offsets and simplified junctions can be visible. Water is a separate runtime layer.

Footprints determine the mesh and centroid-based cell assignment. The vertex colours darken toward the ground to approximate ambient occlusion. Wall colour, bay spacing, painted windows, flat roofs, concrete parapets, stair enclosures and water tanks are procedural. A shared 512 × 512 repeating PNG referenced from the base tiles supplies windows, balcony railings and air conditioners. A nearby road guides front wall selection. The lowest row includes doors, metal gates and rolling shutters. The detail layer projects balcony slabs, rails, fins and sunshades from selected frontages. Some return walls are blank or finished with contrasting cladding. Entrances are illustrative and closed. The canopy combines input points with seeded park and verge sampling, excluding points near buildings, roads and water. The 26,673 rendered trunk locations are available for walking collisions in `public/atlas/tiles/trees.json`. The original location seed still sets height and radius. The species and branching are inferred. Base tiles now carry connected primary limbs and three to five leaf clusters per tree. Detail tiles add root flares and smaller forks.

[Growth profiles](../pipeline/tree-forms.json) are shared between the [tile compiler](../pipeline/arbor.py) and the [close leaf renderer](../src/features/atlas/engine/botanical.ts). Each lobe records azimuth in radians, radial offset as a fraction of crown radius, relative height, relative width and relative depth. The runtime places leaf sprays at the same tips using rounded map coordinates and dimensions. Keep the zero-green wood palette separate from other untextured surfaces. Run the street geometry tests on a staged build to check that the wood survives quantisation, every spray centre falls within 6 cm of a supporting tip and wall and wire layouts stay intact.

The generator verifies triangulated area against each source polygon. Positions use tile-local signed 16-bit coordinates, at 1 cm or 2 cm resolution. The compressor checks decoded attributes byte-for-byte and checks triangle winding allowing cyclic rotations. The Python tests check the binary headers, nested bounds, ground interpolation and polygon handling. The formats follow [3D Tiles transforms](https://github.com/CesiumGS/3d-tiles/blob/main/specification/README.adoc#gltf-transforms) and the [meshopt extension](https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Vendor/EXT_meshopt_compression).

The HSR rooftop release generated 7,400,236 triangles in the base and first detail layers. Base content totals 32,535,724 bytes across 64 files, with the largest at 1,764,852 bytes. The 64 detail tiles add 39,699,836 bytes. This exceeds the proposed 25 MB district target and the 400 KB maximum tile target, mainly because detailed crowns and street geometry are merged. These are file sizes before HTTP compression, independent of the browser's tile cache. See [data.md](data.md) for provenance, attribution and height uncertainty.

The lighting step, `pipeline/occlusion.py`, bakes the footprint and tree contact shade into `shade.jpg` and writes paired tree heights and radii at 5 cm precision into `sizes.bin`, in trunk order. Regenerate these with the tiles. Close to the ground the renderer places procedural leaf clusters around the corresponding crowns.

The six 1K diffuse textures in `public/atlas/materials/` are WebP encodings of the supplied JPEG [Poly Haven CC0 assets](https://polyhaven.com/license). Charlotte Baglioni created [Grass Ground](https://polyhaven.com/a/grass_ground) and [Leafy Grass](https://polyhaven.com/a/leafy_grass). Rob Tuytel created [Dirty Concrete](https://polyhaven.com/a/dirty_concrete) and [Bark Brown 02](https://polyhaven.com/a/bark_brown_02). The [1K bark source](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_diff_1k.jpg) matches the authoring service’s listed checksum `6669cca520594bdca19f94084984ab72` (MD5). Amal Kumar created [Concrete Pavers 02](https://polyhaven.com/a/concrete_pavers_02) and [Worn Asphalt](https://polyhaven.com/a/worn_asphalt). These supply material variation and do not depict surveyed HSR surfaces.

## Street references

[Sector 2 street frontage](https://property-img.s3.ap-south-1.amazonaws.com/prop_1685859658.jpeg), [HSR road surface](https://img.staticmb.com/mbphoto/locality/cropped_images/2025/Oct/24/Photo_h600_w900/101906_Streets_and_Roads_72eb1134-ae9_600_900.jpeg) and [Sector 1 lane](https://findmyroom-property-images-india.s3.ap-south-1.amazonaws.com/efhqi-1737364386224-15132.jpg) informed the painted plaster, railings, gate slats, verge colours, cables and edge markings. The release contains no copies of those photos.

`pipeline/street.py` places 8,476 inferred lamp posts outside mapped roadbeds, water, buildings and tree buffers. `tiles/poles.json` supplies walking collisions. Paired wires sag between nearby posts along narrower streets. `pipeline/occlusion.py` also uses SciPy to bake a blurred road mask and a night lighting estimate into the red and green channels of `street.jpg`. The blue channel stores proximity to the bank on either side of mapped water, fading over six metres. Both the terrain and lake sample it for wet sediment, shallow colour and smaller waves. The road and light channels control dust near road edges and warm light around the posts. Leaf sprays fade out by 88 m and the wider crown fringe by 475 m. The mesh continues beyond that range.

## Close-range scenery

Run `pipeline/amenities.py` after mesh generation and before compression. The third layer adds 8,338,952 triangles across 64 independently loaded files totalling 71,024,772 bytes. Its parent has 2.6 m geometric error. The total tile directory, including the collision indexes, is about 155 MB. The renderer streams the visible tiles according to screen-space error.

The near layer includes 34,898 inferred entrances from `pipeline/entrances.py`. Frames, inset panels, pulls and thresholds add depth at the principal openings. The hardware varies by location, with bent metal pulls, bell plates and occasional porch fixtures. Secondary bays use shaded slats on a flat face. Window treatments, cladding joints and surface wear are inferred from the existing bay coordinates and material colours. These details are decorative and do not identify actual addresses or occupants. Doors remain closed and building footprints still determine collision.

The generated details are illustrative. Placement uses nearby water, park boundaries, path directions and road widths. Waterfront railings follow accessible paths, with interruptions at mapped junctions and obstacles. Rocks and reed clusters follow quieter banks. The park layer includes slatted seats, lanterns, planters and paired bins. Streets include painted crossings, signs, kerbs, grates, cabinets and parked cars. Only fixed objects with appreciable height block movement. The original meshes in `pipeline/fixtures.py` are generated locally. The 3,164 parked cars use seven profiles in `pipeline/parked.py`. Four samples under the tyres set the body plane. The same placement seed selects the roof, paint and lamps.

`fixtures.json` stores oriented rectangles as centre X/Y, half-axis X/Y, perpendicular half-depth and height in metres. The navigation index reconstructs these footprints for spawn checks, walking and flight clearance. The shade bake uses the same positions for contact shadows and lantern light. Regenerate the tiles, indexes and lighting together.

## Release dependencies

Keep both content-hashed PNGs beside the GLBs and deploy the images before switching the tiles. The compressor verifies meshopt round trips and external texture hashes. A fresh release needs only the PNGs its tiles reference. Materials use the supplied JPEGs as offline sources. The five WebPs keep the original dimensions. Do not apply lossy compression to the reflection field, which encodes height.

`frontages.py` uses hb-view and the macOS Noto Sans Kannada collection to draw bilingual signs, with an English fallback. Georgia Bold is optional. Different system fonts change the resulting texture digest. Regional buildings with existing equipment in `rooftops.py` reserve their terraces. See [roof equipment and release order](#rooftop-release). Tanks, solar collectors, shop categories, lighting and entrance layouts are illustrative.

`skyline.py` requires the terrain, tree index and sizes. `rickshaw.py` generates separate petrol-style and electric three-wheelers with animated wheels. `fleet.py` builds 37 other vehicle assets. `metro.py` generates the rail alignment, elevated structure and articulated six-coach model. Rebuild the crowd graph after generating fixtures, poles, tree indexes and metro piers. The two station footprints use concourse walls in the city tiles so apartment windows, doors and water tanks do not intersect the decks.

## Rooftop release

Build the district and regional meshes and their matching obstacles first. Run `node pipeline/place-index.mjs`, then `python pipeline/roof_profiles.py` before the frontend build. Commit the resulting `src/features/atlas/engine/roof-profiles.json` with the meshes. The compact lookup uses the first footprint vertex rounded to centimetres, so geometry changes require regeneration. A stale HSR detail release would draw both generations of water tanks.

The exporter retains only a coarse use hint when a place falls inside a sufficiently large footprint. Conflicting categories and duplicate vertex keys are excluded. The current release has 1,048 institutional, 583 office or commercial, 150 industrial and 74 apartment hints. The remaining profiles use geometry and deterministic variation. Even a confirmed school or office address does not identify its rooftop contents.

`roof-layout.ts` uses the longest wall as a local axis. Each pad must pass a polygon edge test with 36 cm clearance and oriented separation tests against earlier equipment. Collectors face south. Solar hot water uses a steeper collector and a horizontal vessel. Large PV systems favour rows with service aisles. Roof edges along regional clipping cuts omit parapets. Regional stairwells and collectors baked by `regional_mesh.py` retain priority on their reserved roofs. HSR station podiums remain clear.

The [visual checks](visual_quality_tracker.md#bengaluru-rooftops) use the navigation controls. Rebuild the HSR detail and runtime together when comparing older releases.
