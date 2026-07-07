import * as THREE from "three"

export function collidesAt(
  pos: THREE.Vector3,
  halfWidth: number,
  height: number,
  blocks: Map<string, string>
): boolean {
  // AABB collision
  const minX = Math.round(pos.x - halfWidth + 0.001)
  const maxX = Math.round(pos.x + halfWidth - 0.001)
  const minY = Math.round(pos.y + 0.001)
  const maxY = Math.round(pos.y + height - 0.001)
  const minZ = Math.round(pos.z - halfWidth + 0.001)
  const maxZ = Math.round(pos.z + halfWidth - 0.001)

  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        const type = blocks.get(`${x},${y},${z}`)
        // water is non-solid
        if (type && type !== "water") return true
      }
    }
  }
  return false
}
