"use client"

import { useMemo, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { useInventoryStore } from "@/lib/inventory"
import {
  createBlockMaterial,
  getItemSpriteCanvas,
  isBlockItem,
  type ItemType,
} from "@/lib/blocks"
import { miningState, SWING_DURATION } from "@/lib/mining"

function toolMaterial(item: ItemType): THREE.Material {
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

// Easing functions for smooth animations
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
}

// First-person arm holding the selected item, parented to the camera.
// Swings continuously while mining and does a one-shot swing when placing.
export function Hand() {
  const { camera } = useThree()
  const swingRef = useRef<THREE.Group>(null)
  const smoothSwing = useRef(0)
  const smoothBob = useRef(new THREE.Vector3())
  const lastMining = useRef(false)

  const heldItem = useInventoryStore((s) => s.slots[s.selected]?.item)
  const heldMaterial = useMemo(() => {
    if (!heldItem) return null
    return isBlockItem(heldItem) ? createBlockMaterial(heldItem) : toolMaterial(heldItem)
  }, [heldItem])

  const armMaterial = useMemo(() => new THREE.MeshLambertMaterial({ color: "#d7a97c" }), [])
  const sleeveMaterial = useMemo(() => new THREE.MeshLambertMaterial({ color: "#3aa0a8" }), [])

  useFrame((state) => {
    const group = swingRef.current
    if (!group) return

    const t = state.clock.elapsedTime
    const now = performance.now()
    const delta = state.clock.getDelta()

    // swing amount 0..1 with smooth transitions
    let targetSwing = 0
    if (miningState.mining) {
      // continuous mining swing with easing
      const rawSwing = Math.abs(Math.sin(t * 8))
      targetSwing = easeInOutQuad(rawSwing)
    } else {
      // one-shot swing (placing) with smooth decay
      const elapsed = now - miningState.swingStart
      if (elapsed < SWING_DURATION) {
        const progress = elapsed / SWING_DURATION
        targetSwing = easeOutCubic(Math.sin(progress * Math.PI))
      }
    }

    // Smooth swing interpolation for fluid transitions
    const swingSpeed = miningState.mining ? 12 : 8
    smoothSwing.current = THREE.MathUtils.lerp(smoothSwing.current, targetSwing, Math.min(1, delta * swingSpeed))
    const swing = smoothSwing.current

    // More natural idle bobbing with breathing rhythm
    const breathPhase = t * 0.8
    const microSway = Math.sin(t * 2.1) * 0.003
    const bobY = Math.sin(breathPhase) * 0.012 + Math.sin(t * 3.7) * 0.004
    const bobX = Math.cos(breathPhase * 0.7) * 0.006 + microSway
    
    // Smooth bob interpolation
    const targetBobX = bobX
    const targetBobY = bobY
    smoothBob.current.x = THREE.MathUtils.lerp(smoothBob.current.x, targetBobX, Math.min(1, delta * 6))
    smoothBob.current.y = THREE.MathUtils.lerp(smoothBob.current.y, targetBobY, Math.min(1, delta * 6))

    // Combine position with smooth swing and bob
    const posX = 0.55 + smoothBob.current.x - swing * 0.14
    const posY = -0.5 + smoothBob.current.y - swing * 0.1
    const posZ = -0.85 - swing * 0.2
    
    // Smooth position interpolation
    group.position.x = THREE.MathUtils.lerp(group.position.x, posX, Math.min(1, delta * 15))
    group.position.y = THREE.MathUtils.lerp(group.position.y, posY, Math.min(1, delta * 15))
    group.position.z = THREE.MathUtils.lerp(group.position.z, posZ, Math.min(1, delta * 15))
    
    // Smooth rotation with different speeds for each axis
    const targetRotX = -swing * 1.1
    const targetRotY = swing * 0.4
    const targetRotZ = swing * 0.18
    
    group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, targetRotX, Math.min(1, delta * 12))
    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetRotY, Math.min(1, delta * 10))
    group.rotation.z = THREE.MathUtils.lerp(group.rotation.z, targetRotZ, Math.min(1, delta * 10))

    lastMining.current = miningState.mining
  })

  return (
    <primitive object={camera}>
      <group ref={swingRef} position={[0.55, -0.5, -0.85]}>
        {/* sleeve (upper arm, further from camera center) */}
        <mesh position={[0.16, -0.28, 0.35]} rotation={[0.9, -0.25, 0.1]} material={sleeveMaterial}>
          <boxGeometry args={[0.26, 0.26, 0.42]} />
        </mesh>
        {/* forearm / hand */}
        <mesh position={[0.06, -0.1, 0.12]} rotation={[0.9, -0.25, 0.1]} material={armMaterial}>
          <boxGeometry args={[0.24, 0.24, 0.5]} />
        </mesh>
        {/* held item: block cube, or flat tool sprite */}
        {heldItem && heldMaterial && isBlockItem(heldItem) && (
          <mesh position={[-0.02, 0.05, -0.12]} rotation={[0.2, 0.8, 0]} material={heldMaterial}>
            <boxGeometry args={[0.36, 0.36, 0.36]} />
          </mesh>
        )}
        {heldItem && heldMaterial && !isBlockItem(heldItem) && (
          <mesh
            position={[-0.02, 0.12, -0.18]}
            rotation={[0.1, -0.5, 0.35]}
            material={heldMaterial}
          >
            <planeGeometry args={[0.55, 0.55]} />
          </mesh>
        )}
      </group>
    </primitive>
  )
}
