import * as T from 'three';

// A mirrored render from the roof, with the player's shell out of frame.
// Render just the small inset at its native aspect, without a second shadow pass.
export function rearView(renderer: T.WebGLRenderer, scene: T.Scene) {
  const rear = new T.PerspectiveCamera(33, 4, 0.09, 320);
  const target = new T.WebGLRenderTarget(480, 120);
  const quad = new T.Scene(),
    screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const plane = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({ map: target.texture, depthTest: false, depthWrite: false }),
  );
  plane.scale.x = -1;
  quad.add(plane);
  screen.position.z = 1;
  const direction = new T.Vector3();
  return (player: T.Group, angle: number, slope: number) => {
    const w = Math.min(352, Math.max(148, Math.round(innerWidth * 0.29))),
      h = Math.round(w / 4);
    direction.set(-Math.sin(angle), -slope - 0.093, Math.cos(angle));
    rear.position.copy(player.position);
    rear.position.y += 1.65;
    rear.lookAt(direction.add(rear.position));
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    player.visible = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, rear);
    renderer.setRenderTarget(null);
    player.visible = true;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.autoClear = false;
    renderer.setViewport(Math.round((innerWidth - w) / 2), innerHeight - h - (innerWidth < 700 ? 61 : 14), w, h);
    renderer.render(quad, screen);
    renderer.setViewport(0, 0, innerWidth, innerHeight);
    renderer.autoClear = true;
  };
}
