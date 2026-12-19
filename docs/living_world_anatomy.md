# Pedestrian anatomy and deformation

## What the walk camera exposed

The original crowd already used a textured MakeHuman face, fitted hair, two facial expression channels, skinned clothing, separated digits and toe roll. Close views of Swabhiman Park at simulation ticks 93, 145 and 430 showed small white eye glints, similar facial profiles, an abrupt cheek shadow and stiff hands. The old thoracic joint was at the pelvis, 95 mm below its parent. All four fingers on a hand flexed together. The mouth could smile but the jaw stayed fixed.

Keep the licensed head topology, clothing, contact solver and single skinned primitive. The updated rig changes how those surfaces move and how fine relief catches light. Atlas infers these appearances. No scan, likeness or occupation is associated with a real resident.

## Rest pose and movement

Coordinates are metres in the actor's hips frame. Positive X points right, Y forward and Z up. [The bind skeleton](../pipeline/human_rig.py) preserves the original 23 joint indices and adds 15. All eight outfits now have 38 joints.

| Chain                                                   | What changes                                                                                                                                                                                                                                                          |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hips → spine → chest → neck → head                      | The lumbar, thoracic, neck and head pivots sit 95, 241, 475 and 528 mm above the hips. The thorax sits 12 mm behind the centre. The shirt and bags stay in their original bind positions. Breath adds up to 0.5% expansion at the chest, inherited by the upper body. |
| Head → jaw                                              | A transverse hinge behind the lips rotates up to 0.088 radians. Chin, lip, cheek and neck weights taper across the mandible. The eyelids, nose bridge and hair stay with the skull.                                                                                   |
| Chest → clavicle → arm → elbow → wrist                  | The upper sleeve transfers toward the clavicle, with a half-angle helper on the outside of the bending elbow.                                                                                                                                                         |
| Wrist → shared knuckles → four individual finger hinges | Curved, tapered fingertip sections use different lengths and progressively stronger flexion toward the little finger. An opposed thumb branches directly from each wrist.                                                                                             |
| Hips → thigh → knee → ankle → toe                       | A half-angle helper follows the front of the knee. The existing weighted outsole still matches the heel and toe contact solver.                                                                                                                                       |

[The pose controller](../src/features/atlas/engine/living/poses.ts) consumes attention, conversation, phone use and crouching weights. A speaking envelope drives jaw openings with pauses, while the listener can maintain eye contact. The head turns less than the target angle and the gaze closes the gap. The upper lid closes faster than it reopens. Checking a phone pitches the upper arm, folds the elbow and turns the screen back toward the face. The case and glass share the wrist joint and the regular mesh. The shader collapses both when hidden. The gesture is suppressed for a loaded shopping hand and reduced motion. The existing player keeps its own shorter rig.

## Joint volume

The renderer already supports [glTF skinning](https://github.khronos.org/glTF-Tutorials/gltfTutorial/gltfTutorial_020_Skins.html). Ordinary linear blending shrinks the outside of a bent joint. A vertex shared equally by two rotations 90° apart retains about 71% of its radius. A third influence rotates through half the angle near the outer crease. Its weight falls to zero on the inside and toward either end of the bend. Integer weights always sum to 255.

Across the eight published meshes, the smallest retained radii measured at the sampled outside points were 89.6% at the knee and 89.8% at the elbow. [The test](../pipeline/human_rig_test.py) uses a 90° bend, over 60% helper weight and at least 26 mm clearance from the hinge plane. These are local surface measurements. They do not establish total muscle volume.

[Dual quaternion skinning](https://users.cs.utah.edu/~ladislav/dq/) can better preserve rigid rotations but would need a separate deformation path in this renderer. [Pose-space deformation](https://scribblethink.org/Work/PSD/PSD.pdf) supports artist-sculpted corrections but requires a set of reference poses. Half-angle helpers reuse the existing vertex format. The blink and smile still use source displacements. This is an approximation to soft tissue, with no per-person muscle or cloth solver.

## Faces and materials

[The offline compiler](../pipeline/facial_surface.py) applies a continuous landmark field to the head, eye helpers and hair roots. Each profile varies the orbital spacing and tilt, nasal bridge and tip, malar fullness, ear flare and jaw breadth. Each eye's UV origin follows the fitted globe. Distinct profiles use the same expression topology.

The compiler estimates local diffuse occlusion from facing triangles within 22 mm, following the surface-element approach in [GPU Gems 2](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-14-dynamic-ambient-occlusion-and). It stores the result in the existing material channel. This static estimate improves the nostrils, lip folds and ears. It cannot follow dynamic contact or capture distant blockers.

[The material shader](../src/features/atlas/engine/living/wardrobe.ts) separates iris movement from lid shading and reduces the corneal glint at distance. A broader ambient response counters the narrow primitive normal transition in Cesium 1.148.1. The response depends on the renderer's 0.05 normal shading width. Recheck grazing light when upgrading Cesium. [GPU Gems 3 on skin](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-14-advanced-techniques-realistic-real-time-skin) describes more complete diffusion and specular treatments. Atlas's single pass uses a wrapped diffuse approximation. Hair still uses masked cards and additional tapered, rooted fibres.

## Publishing and checking

Follow the [rebuild procedure](living_city.md#rebuilding-the-pedestrians) with the pinned OBJ, target folder and system pack. MakeHuman identifies the [core base and targets](https://static.makehumancommunity.org/mpfb/faq/build_other_chargen.html) as CC0 and lists licences for the [individual hair and skin assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). The rebuild checks the source digests. The portraits remain unchanged. Deploy the GLBs and shader together.

The eight GLBs total 6,747,060 uncompressed bytes, with 22,002 to 25,502 triangles per mesh. Each uses one primitive and the existing image atlas. The handset shares that primitive even while hidden. The joint palette and vertex count both grew. The geometry budget remains below 27,000 triangles per profile. Measure frame time separately in the [quality tracker](living_world_quality_tracker.md).

Run from the repository root with the pipeline environment active.

```sh
PYTHONPATH=pipeline python -m unittest people_test human_rig_test garments_test workwear_test
pnpm exec vitest run src/features/atlas/engine/living/{biped,people,poses,workwear}.test.ts
```

The tests cover published joint chains, inverse binds, jaw and eye isolation, profile variation, knee and elbow compression, digits, rigid phone attachment, shoe contact, attention, silence, reduced motion and grip reach. Inspect the near camera too. A hand checking a phone follows a fitted pose without collision constraints. The thumb and casing can intersect at some angles. The jaw follows conversation timing without phoneme-level lip sync. Close hair cards can still be visible along the temples. Distant people use the existing sprite tier.
