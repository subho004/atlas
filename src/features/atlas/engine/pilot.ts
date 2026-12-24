import { asset } from "@/lib/assets";
import { oneSolve } from "./joints";
import type { Matrix4, Scene, Model } from "cesium";
import type { Library } from "./environment";
import type { createNavigation } from "./navigation";
import { wardrobe } from "./living/wardrobe";
import { humanPoses } from "./living/poses";
import { playerWear } from "./living/player-wear";
import { walkCamera } from "./navigation/walk-camera";
import { createFootwork } from "./navigation/footwork";
import { patch, useAtlas } from "../store";

type Nav = ReturnType<typeof createNavigation>;
type Motion = ReturnType<Nav["update"]>;
const rad = Math.PI / 180;

export function pilot(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
  nav: Nav,
  walking = false,
) {
  let model: Model | undefined;
  let loading = false;
  // A fixed trial per page load avoids switching skeletons mid-stride.
  let trial =
    walking && new URLSearchParams(location.search).get("walker") === "skinned";
  let shader: ReturnType<typeof wardrobe> | undefined;
  let failed = false;
  function release() {
    shader?.destroy();
    shader = undefined;
    trial = false;
  }
  if (trial) signal.addEventListener("abort", release, { once: true });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wear = walking ? playerWear(C, scene, frame, signal) : undefined;
  async function load() {
    loading = true;
    try {
      if (trial) {
        // Match the baseline teal jacket and dark trousers in linear RGB.
        shader = wardrobe(C);
        shader.setUniform("u_top", new C.Cartesian3(0.044, 0.074, 0.092));
        shader.setUniform("u_bottom", new C.Cartesian3(0.052, 0.044, 0.04));
        shader.setUniform("u_skin", new C.Cartesian3(0.36, 0.164, 0.083));
        shader.setUniform("u_hair", new C.Cartesian3(0.027, 0.016, 0.012));
        shader.setUniform("u_accent", new C.Cartesian3(0.33, 0.14, 0.038));
        shader.setUniform("u_fabric", new C.Cartesian3(0, 9, 0.1));
        shader.setUniform("u_fill", 0.16);
      }
      const suit = await C.Model.fromGltfAsync({
        customShader: shader ?? wear?.shader,
        url: trial
          ? asset("/atlas/people-casual.glb")
          : walking
            ? asset("/atlas/walker.glb")
            : asset("/atlas/pilot.glb"),
        upAxis: C.Axis.Z,
        forwardAxis: C.Axis.X,
        allowPicking: false,
        shadows: C.ShadowMode.ENABLED,
        lightColor: new C.Cartesian3(2.6, 2.6, 2.6),
      });
      if (signal.aborted) {
        suit.destroy();
        return;
      }
      if (trial)
        suit.errorEvent.addEventListener(() => {
          failed = true;
        });
      oneSolve(suit);
      suit.show = false;
      scene.primitives.add(suit);
      model = suit;
    } catch {
      if (trial) release();
      else if (!signal.aborted)
        patch({
          thirdPerson: false,
          selection: "Character unavailable. Try switching view again.",
        });
    } finally {
      loading = false;
    }
  }
  const { Matrix3: M, Matrix4: T, Cartesian3: V } = C;
  function joint(
    suit: Model,
    name: string,
    pitch: number,
    roll: number,
    scale = 1,
  ) {
    const node = suit.getNode(name);
    if (!node) return;
    const rotation = M.multiply(
      M.fromRotationX(pitch),
      M.fromRotationY(roll),
      new M(),
    );
    const pose = T.multiplyTransformation(
      node.originalMatrix,
      T.fromRotationTranslation(rotation),
      new T(),
    );
    node.matrix = T.multiplyByScale(pose, new V(1, 1, scale), pose);
  }
  function animate(suit: Model, p: Motion, time: number) {
    const lean = p.falling
      ? 0.92
      : Math.max(-0.24, p.forwardThrust * (p.boost ? 1.34 : 1.13));
    const pulse = reduced ? 0 : Math.sin(time * 0.004);
    const yaw = M.fromRotationZ(-p.heading * rad);
    const turn = M.multiply(yaw, M.fromRotationY(p.bank * 0.52), new M());
    const rot = M.multiply(turn, M.fromRotationX(-lean), new M());
    const local = T.fromRotationTranslation(
      rot,
      new V(p.x, p.y, p.z + pulse * 0.021),
    );
    suit.modelMatrix = T.multiplyTransformation(frame, local, new T());
    if (!suit.ready) return;
    joint(suit, "head", lean * 0.67 + p.pitch * rad * 0.32, -p.bank * 0.25);
    for (const s of [-1, 1]) {
      const side = s < 0 ? "left" : "right";
      joint(
        suit,
        side + "Arm",
        lean * 0.15 - 0.1,
        s * (p.falling ? -1.19 : -0.27 - 0.11 * Math.abs(lean)) - p.bank * 0.32,
      );
      joint(suit, side + "Leg", s * 0.1 + 0.12 * lean, -s * 0.09);
      joint(
        suit,
        side + "Jet",
        0,
        0,
        p.falling
          ? 0.001
          : (p.boost ? 1.62 : p.vertical > 0 ? 1.45 : 0.65) + pulse * 0.09,
      );
    }
  }
  const walkPose = walking ? humanPoses(C, frame) : undefined;
  const footwork = createFootwork(nav.terrain);
  function onFoot(body: Model, p: Motion, time: number) {
    if (!body.ready || !walkPose) return;
    const { human, action } = footwork(p, time);
    const { weather, season } = useAtlas.getState();
    // Both hands are busy in the water.
    const umbrella = weather === "Rain" && !p.immersion;
    wear?.winter(season === "Winter");
    shader?.setUniform("u_wool", season === "Winter" ? 1 : 0);
    walkPose(body, human, time * 0.001, {
      shader,
      umbrella: umbrella ? -1 : undefined,
      action: shader ? { ...action, articulatedShoe: true } : action,
    });
    return umbrella ? human : undefined;
  }
  function trail(body: Model, p: Motion) {
    const heading = p.heading + p.orbit;
    const yaw = heading * rad;
    const aspect =
      scene.canvas.clientWidth / Math.max(1, scene.canvas.clientHeight);
    const { range, pitch, focus } = walkCamera(
      aspect,
      useAtlas.getState().preferences.fov,
      p.pitch,
    );
    const target = p.feetZ + focus - 0.42 * p.crouchAmount + 0.32 * p.immersion;
    // Retract the boom before it crosses a facade or drops below the shoreline.
    let view = p;
    for (let d = 0.16; d <= range; d += 0.16) {
      const x = p.x - Math.sin(yaw) * Math.cos(pitch) * d;
      const y = p.y - Math.cos(yaw) * Math.cos(pitch) * d;
      const z = Math.max(
        target - Math.sin(pitch) * d,
        p.feetZ + 0.28 + 0.9 * p.immersion,
      );
      if (nav.clearance(x, y, 0.16) - 0.8 > z) break;
      if (d >= 0.95)
        view = {
          ...p,
          x,
          y,
          z,
          heading,
          pitch: Math.atan2(target - z, d * Math.cos(pitch)) / rad,
        };
    }
    body.show = view !== p;
    return view;
  }
  return (p: Motion, active: boolean, time: number) => {
    // Cesium can report texture errors during traversal. Retire the trial
    // between frames and let the normal lazy loader request the rigid GLB.
    if (failed && model) {
      scene.primitives.remove(model);
      model = undefined;
      release();
      failed = false;
    }
    if (active && !model && !loading) void load();
    if (model) model.show = active;
    if (!active || !model) {
      wear?.umbrella();
      return p;
    }
    if (walking) {
      const human = onFoot(model, p, time);
      const view = model.ready ? trail(model, p) : p;
      // After trail(), which hides the character when the camera is too close.
      wear?.umbrella(model, human);
      return view;
    }
    animate(model, p, time);
    if (!model.ready) return p;
    // Raise the camera boom over nearby roofs, keeping the pilot below centre.
    const pitch = p.pitch * rad;
    const heading = p.heading + p.orbit;
    const yaw = heading * rad;
    const range = Math.max(
      4.15,
      (3.85 * scene.canvas.clientWidth) /
        Math.max(scene.canvas.clientHeight, 1),
    );
    const back = range * Math.cos(pitch) - 0.32 * Math.sin(pitch);
    const dx = -Math.sin(yaw) * back,
      dy = -Math.cos(yaw) * back;
    let rise = 0.32 * Math.cos(pitch) - range * Math.sin(pitch);
    for (let i = 1; i <= 6; i++) {
      const f = i / 6;
      rise = Math.max(
        rise,
        (nav.clearance(p.x + dx * f, p.y + dy * f) - p.z) / f,
      );
    }
    const corrected = Math.atan2(0.32, range) - Math.atan2(rise, back);
    return {
      ...p,
      heading,
      x: p.x + dx,
      y: p.y + dy,
      z: p.z + rise,
      pitch: Math.max(-89, Math.min(85, corrected / rad)),
    };
  };
}
