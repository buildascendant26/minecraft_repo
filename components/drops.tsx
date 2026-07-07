"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { useWorldStore } from "@/lib/store"
import { useInventoryStore } from "@/lib/inventory"
import { useDropsStore, playerPosition, type Drop } from "@/lib/drops"
import {
  type ItemType,
  blockKey,
  createBlockMaterial,
  getItemSpriteCanvas,
  isBlockItem,
} from "@/lib/blocks"

const DROP_GRAVITY = 18
const PICKUP_RADIUS = 1.6
const MAGNET_RADIUS = 2.8
const PICKUP_DELAY_MS = 400

const dropCubeGeometry = new THREE.BoxGeometry(0.28, 0.28, 0.28)
const dropPlaneGeometry = new THREE.PlaneGeometry(0.45, 0.45)

interface DropPhysics {
  pos: THREE.Vector3
  vel: THREE.Vector3
}

function spriteMaterial(item: ItemType): THREE.Material {
  const canvas = getItemSpriteCanvas(item)!
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    side: THREE.DoubleSide,
    alphaTest: 0.1,
  })
}

function DropEntity({ drop, physics }: { drop: Drop; physics: DropPhysics }) {
  const groupRef = useRef<THREE.Group>(null)
  const smoothPos = useRef(new THREE.Vector3(drop.x, drop.y, drop.z))
  const smoothRot = useRef(0)

  const material = useMemo(
    () => (isBlockItem(drop.item) ? createBlockMaterial(drop.item) : spriteMaterial(drop.item)),
    [drop.item],
  )

  useFrame((state, rawDelta) => {
    const group = groupRef.current
    if (!group) return
    const delta = Math.min(rawDelta, 0.05)
    const { pos, vel } = physics
    const blocks = useWorldStore.getState().blocks

    const age = performance.now() - drop.spawnedAt
    const playerCenter = playerPosition.clone().add(new THREE.Vector3(0, 0.9, 0))
    const dist = pos.distanceTo(playerCenter)

    if (age > PICKUP_DELAY_MS && dist < MAGNET_RADIUS) {
      // magnet toward the player with smooth acceleration
      const pull = playerCenter.clone().sub(pos).normalize().multiplyScalar(7 * delta)
      pos.add(pull)
      if (dist < PICKUP_RADIUS) {
        const leftover = useInventoryStore.getState().addItem(drop.item, 1)
        if (leftover === 0) {
          useDropsStore.getState().removeDrop(drop.id)
          return
        }
      }
    } else {
      // gravity + simple ground rest on the block grid
      vel.y -= DROP_GRAVITY * delta
      pos.x += vel.x * delta
      pos.y += vel.y * delta
      pos.z += vel.z * delta

      const bx = Math.round(pos.x)
      const bz = Math.round(pos.z)
      const by = Math.round(pos.y - 0.2)
      if (blocks.has(blockKey(bx, by, bz))) {
        pos.y = by + 0.5 + 0.2
        vel.x *= 0.6
        vel.z *= 0.6
        vel.y = 0
      }
      if (pos.y < -30) {
        useDropsStore.getState().removeDrop(drop.id)
        return
      }
    }

    // Smooth position interpolation
    smoothPos.current.lerp(pos, Math.min(1, delta * 15))
    
    // Smooth rotation with easing
    const targetRot = state.clock.elapsedTime * 1.6 + drop.id
    smoothRot.current = THREE.MathUtils.lerp(smoothRot.current, targetRot, Math.min(1, delta * 8))
    
    // More natural bobbing with multiple sine waves
    const t = state.clock.elapsedTime
    const bob1 = Math.sin(t * 2.2 + drop.id) * 0.05
    const bob2 = Math.sin(t * 3.7 + drop.id * 0.5) * 0.02
    const totalBob = bob1 + bob2
    
    group.position.set(smoothPos.current.x, smoothPos.current.y + totalBob, smoothPos.current.z)
    group.rotation.y = smoothRot.current
    
    // Add subtle tilt based on movement
    const speed = Math.sqrt(vel.x * vel.x + vel.z * vel.z)
    const tiltX = Math.sin(t * 4) * speed * 0.1
    const tiltZ = Math.cos(t * 4) * speed * 0.1
    group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, tiltX, Math.min(1, delta * 6))
    group.rotation.z = THREE.MathUtils.lerp(group.rotation.z, tiltZ, Math.min(1, delta * 6))
  })

  return (
    <group ref={groupRef} position={[drop.x, drop.y, drop.z]}>
      {isBlockItem(drop.item) ? (
        <mesh geometry={dropCubeGeometry} material={material} castShadow />
      ) : (
        <mesh geometry={dropPlaneGeometry} material={material} />
      )}
    </group>
  )
}

export function Drops() {
  const drops = useDropsStore((s) => s.drops)
  // physics state lives outside React so it survives re-renders of the list
  const physicsMap = useRef(new Map<number, DropPhysics>())

  // prune stale entries
  const alive = new Set(drops.map((d) => d.id))
  physicsMap.current.forEach((_, id) => {
    if (!alive.has(id)) physicsMap.current.delete(id)
  })

  return (
    <group>
      {drops.map((drop) => {
        let physics = physicsMap.current.get(drop.id)
        if (!physics) {
          const angle = Math.random() * Math.PI * 2
          physics = {
            pos: new THREE.Vector3(drop.x, drop.y, drop.z),
            vel: new THREE.Vector3(Math.cos(angle) * 1.5, 3.5, Math.sin(angle) * 1.5),
          }
          physicsMap.current.set(drop.id, physics)
        }
        return <DropEntity key={drop.id} drop={drop} physics={physics} />
      })}
    </group>
  )
}
