"use client"

import { useLayoutEffect, useMemo, useRef, Suspense } from "react"
import * as THREE from "three"
import { useWorldStore } from "@/lib/store"
import { BLOCK_TYPES, type BlockType, createBlockMaterial, parseKey } from "@/lib/blocks"
import { Mobs } from "@/components/mobs"

const boxGeometry = new THREE.BoxGeometry(1, 1, 1)
const tempMatrix = new THREE.Matrix4()

function BlockLayer({
  type,
  positions,
  material,
}: {
  type: BlockType
  positions: [number, number, number][]
  material: THREE.Material | THREE.Material[]
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    positions.forEach(([x, y, z], i) => {
      tempMatrix.setPosition(x, y, z)
      mesh.setMatrixAt(i, tempMatrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [positions])

  if (positions.length === 0) return null

  return (
    <instancedMesh
      ref={meshRef}
      key={`${type}-${positions.length}`}
      args={[boxGeometry, material, positions.length]}
      userData={{ blockType: type, positions }}
      castShadow
      receiveShadow
    />
  )
}

export function World() {
  const blocks = useWorldStore((s) => s.blocks)

  const materials = useMemo(() => {
    const map = {} as Record<BlockType, THREE.Material | THREE.Material[]>
    for (const type of BLOCK_TYPES) {
      map[type] = createBlockMaterial(type)
    }
    return map
  }, [])

  const positionsByType = useMemo(() => {
    const byType = {} as Record<BlockType, [number, number, number][]>
    for (const type of BLOCK_TYPES) byType[type] = []
    blocks.forEach((type, key) => {
      const pos = parseKey(key)
      const [x, y, z] = pos
      const checkOpaque = (nx: number, ny: number, nz: number) => {
        const t = blocks.get(`${nx},${ny},${nz}`)
        return t && t !== "leaves"
      }
      if (
        !checkOpaque(x + 1, y, z) ||
        !checkOpaque(x - 1, y, z) ||
        !checkOpaque(x, y + 1, z) ||
        !checkOpaque(x, y - 1, z) ||
        !checkOpaque(x, y, z + 1) ||
        !checkOpaque(x, y, z - 1)
      ) {
        byType[type].push(pos)
      }
    })
    return byType
  }, [blocks])

  return (
    <group name="world">
      {BLOCK_TYPES.map((type) => (
        <BlockLayer key={type} type={type} positions={positionsByType[type]} material={materials[type]} />
      ))}
      <Suspense fallback={null}>
        <Mobs />
      </Suspense>
    </group>
  )
}
