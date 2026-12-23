# Three.js

Atlas does not use Three.js, so none of the Three.js-specific techniques apply. The equivalents in CesiumJS:

| Topic                   | State                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| Instancing and batching | Far crowds and vehicles are already single batched primitives                            |
| Pooling                 | People, fleet, animals and birds use bounded pools                                       |
| Skeletal animation      | Fixed: joint matrices were solved once per node, now once per frame (`engine/joints.ts`) |
| Geometry builds         | Meadow now builds one chunk per frame; roofs and street detail were already budgeted     |
| Shadows                 | Unchanged at High and Auto. 1024 texels only at the sustained low tier                   |

The joint fix wraps a private method on each skinned model's scene graph. `engine/joints.cesium.test.ts` fails when an upgrade removes the upstream loop, so the wrapper can then be deleted.
