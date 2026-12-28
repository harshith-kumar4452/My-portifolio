import { BoxGeometry, Group, Mesh, MeshBasicMaterial, type Object3D } from "three";

export function mountClock(room: Group, hour: Object3D, minute: Object3D) {
  // The exported meshes are centred on each hand, above the spindle in things.py.
  function pivot(hand: Object3D) {
    const group = new Group();
    group.position.set(-0.89, 2.02, hand.position.z);
    hand.position.sub(group.position);
    group.add(hand);
    room.add(group);
    return group;
  }
  const hours = pivot(hour), minutes = pivot(minute);
  const needle = new Mesh(new BoxGeometry(0.004, 0.14, 0.0015), new MeshBasicMaterial({ color: 0xc84926, toneMapped: false }));
  needle.position.copy(minutes.position);
  needle.position.y += 0.046;
  needle.position.z += 0.003;
  const seconds = pivot(needle);
  let previous = -1;
  return {
    tick(still: boolean, time = Date.now()) {
      const tick = Math.floor(time / (still ? 60000 : 1000));
      if (previous === tick && seconds.visible === !still) return false;
      previous = tick;
      seconds.visible = !still;
      const now = new Date(time);
      const s = still ? 0 : now.getSeconds();
      const m = now.getMinutes() + s / 60;
      hours.rotation.z = -(now.getHours() % 12 + m / 60) * Math.PI / 6;
      minutes.rotation.z = -m * Math.PI / 30;
      seconds.rotation.z = -s * Math.PI / 30;
      return true;
    },
    dispose() { needle.material.dispose(); }, // Room disposes all mesh geometries.
  };
}
