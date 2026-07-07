"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { createCrackTextures, miningState } from "@/lib/mining"

// Renders the Minecraft-style crack decal on the block currently being mined.
export function CrackOverlay() {
  const meshRef = useRef<THREE.Mesh>(null)
  const textures = useMemo(() => createCrackTextures(), [])
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
    [],
  )

  useFrame(() => {
    const mesh = meshRef.current
    if (!mesh) return

    if (!miningState.target || miningState.progress <= 0.02) {
      mesh.visible = false
      return
    }

    mesh.visible = true
    mesh.position.set(...miningState.target)

    const stage = Math.min(9, Math.floor(miningState.progress * 10))
    if (material.map !== textures[stage]) {
      material.map = textures[stage]
      material.needsUpdate = true
    }
  })

  return (
    <mesh ref={meshRef} material={material} visible={false}>
      <boxGeometry args={[1.002, 1.002, 1.002]} />
    </mesh>
  )
}
