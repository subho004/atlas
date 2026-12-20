import type { Collider, World } from "@dimforge/rapier3d-compat";
import type { indexObstacles } from "./obstacles";

async function loadRapier() {
  const rapier = await import("@dimforge/rapier3d-compat");
  await rapier.init();
  return rapier;
}
let runtime: ReturnType<typeof loadRapier> | undefined;

export async function createCollision(
  obstacles: ReturnType<typeof indexObstacles>,
) {
  const { World, ColliderDesc } = await (runtime ??= loadRapier().catch(
    (error) => {
      runtime = undefined;
      throw error;
    },
  ));
  let world: World | undefined;
  let originX = Infinity,
    originY = Infinity;
  let player: Collider;
  let controller: ReturnType<World["createCharacterController"]>;
  // Footprints are swept in plan. Rapier Y is vertical, and the terrain grid supplies eye elevation.
  function rebuild(x: number, y: number) {
    world?.free();
    world = new World({ x: 0, y: 0, z: 0 });
    originX = x;
    originY = y;
    const vertices: number[] = [],
      indices: number[] = [];
    for (const { ring } of obstacles.nearby(x, y)) {
      const start = vertices.length / 3;
      ring.forEach(([east, north], i) => {
        vertices.push(east - x, -3, north - y, east - x, 3, north - y);
        const a = start + 2 * i,
          b = start + 2 * ((i + 1) % ring.length);
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      });
    }
    if (indices.length)
      world.createCollider(
        ColliderDesc.trimesh(
          new Float32Array(vertices),
          new Uint32Array(indices),
        ),
      );
    player = world.createCollider(ColliderDesc.capsule(0.55, 0.35));
    controller = world.createCharacterController(0.02);
    world.step();
  }

  function sweep(x: number, y: number, dx: number, dy: number) {
    if (Math.max(Math.abs(x - originX), Math.abs(y - originY)) > 40)
      rebuild(x, y);
    player.setTranslation({ x: x - originX, y: 0, z: y - originY });
    controller.computeColliderMovement(player, { x: dx, y: 0, z: dy });
    const delta = controller.computedMovement();
    return {
      x: x + delta.x,
      y: y + delta.z,
      blocked: controller.numComputedCollisions() > 0,
    };
  }
  return {
    sweep,
    destroy() {
      world?.free();
      world = undefined;
      originX = originY = Infinity;
    },
  };
}
