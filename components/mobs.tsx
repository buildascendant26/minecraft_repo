"use client"

import { useRef, useMemo, useEffect } from "react"
import { useFrame } from "@react-three/fiber"
import { useGLTF } from "@react-three/drei"
import * as THREE from "three"
import { useMobsStore, type Mob } from "@/lib/mobs-store"
import { useWorldStore } from "@/lib/store"
import { collidesAt } from "@/lib/physics"
import { terrainHeight } from "@/lib/store"

useGLTF.preload("/minecraft_cow.glb")

const GRAVITY = 20
const COW_SPEED = 1.8
const COW_HALF_WIDTH = 0.45
const COW_HEIGHT = 1.4

// Red debug box so we can confirm spawn positions are visible
const debugGeo = new THREE.BoxGeometry(1, 1, 1)
const debugMat = new THREE.MeshBasicMaterial({ color: "red" })

function CowEntity({ mob }: { mob: Mob }) {
  const groupRef = useRef<THREE.Group>(null)
  const pos      = useRef(new THREE.Vector3(mob.x, mob.y, mob.z))
  const vel      = useRef(new THREE.Vector3())
  const onGround = useRef(false)
  const aiTimer  = useRef(Math.random() * 3)
  const moveDir  = useRef(new THREE.Vector3())
  const walking  = useRef(false)
  const smoothRot = useRef(0)
  const walkBob = useRef(0)
  const smoothVel = useRef(new THREE.Vector3())

  const { scene } = useGLTF("/minecraft_cow.glb")

  const clone = useMemo(() => {
    const c = scene.clone(true)
    let meshCount = 0
    c.traverse((n) => {
      const mesh = n as THREE.Mesh
      if (mesh.isMesh) {
        meshCount++
        mesh.castShadow = true
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => m.clone())
        } else {
          mesh.material = mesh.material.clone()
        }
      }
    })
    const box = new THREE.Box3().setFromObject(c)
    const size = new THREE.Vector3()
    box.getSize(size)
    console.log(`[Cow GLB] meshes=${meshCount} size=`, size, `suggestedScale=`, (1.5 / Math.max(size.x, size.y, size.z, 0.001)).toFixed(4))
    return c
  }, [scene])

  useFrame((state, rawDelta) => {
    const delta  = Math.min(rawDelta, 0.05)
    const blocks = useWorldStore.getState().blocks
    const group  = groupRef.current
    if (!group) return

    aiTimer.current -= delta
    if (aiTimer.current <= 0) {
      walking.current = !walking.current
      if (walking.current) {
        const a = Math.random() * Math.PI * 2
        moveDir.current.set(Math.sin(a), 0, Math.cos(a))
        aiTimer.current = 2 + Math.random() * 3
      } else {
        moveDir.current.set(0, 0, 0)
        aiTimer.current = 1 + Math.random() * 2
      }
    }

    const p = pos.current, v = vel.current
    const targetVx = walking.current ? moveDir.current.x * COW_SPEED : 0
    const targetVz = walking.current ? moveDir.current.z * COW_SPEED : 0
    
    // Smooth velocity interpolation for fluid start/stop
    const accel = walking.current ? 6 : 4
    smoothVel.current.x = THREE.MathUtils.lerp(smoothVel.current.x, targetVx, Math.min(1, delta * accel))
    smoothVel.current.z = THREE.MathUtils.lerp(smoothVel.current.z, targetVz, Math.min(1, delta * accel))
    
    v.x = smoothVel.current.x
    v.z = smoothVel.current.z
    v.y -= GRAVITY * delta

    const next = p.clone()
    next.x += v.x * delta
    if (collidesAt(next, COW_HALF_WIDTH, COW_HEIGHT, blocks)) { next.x = p.x; v.x = 0; moveDir.current.x *= -1 }
    next.z += v.z * delta
    if (collidesAt(next, COW_HALF_WIDTH, COW_HEIGHT, blocks)) { next.z = p.z; v.z = 0; moveDir.current.z *= -1 }
    next.y += v.y * delta
    if (collidesAt(next, COW_HALF_WIDTH, COW_HEIGHT, blocks)) { onGround.current = v.y < 0; next.y = p.y; v.y = 0 }
    else { onGround.current = false }

    p.copy(next)
    group.position.set(p.x, p.y, p.z)

    // Smooth rotation interpolation
    if (walking.current && (Math.abs(v.x) > 0.05 || Math.abs(v.z) > 0.05)) {
      const targetRot = Math.atan2(v.x, v.z)
      // Smooth rotation with shortest path
      let diff = targetRot - smoothRot.current
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      smoothRot.current += diff * Math.min(1, delta * 6)
    }
    group.rotation.y = smoothRot.current

    // Walking bob animation
    const hSpeed = Math.sqrt(v.x * v.x + v.z * v.z)
    if (onGround.current && hSpeed > 0.1) {
      walkBob.current += delta * hSpeed * 4
      const bobAmount = Math.sin(walkBob.current) * 0.03 * Math.min(hSpeed / COW_SPEED, 1)
      group.position.y += bobAmount
    } else {
      walkBob.current = 0
    }
  })

  return (
    <group ref={groupRef} position={[mob.x, mob.y, mob.z]}>
      <primitive object={clone} scale={1} />
    </group>
  )
}

function CowSpawner() {
  const spawned = useRef(false)
  useEffect(() => {
    if (spawned.current) return
    spawned.current = true
    // Clear any existing mobs from previous chunk-spawning
    const store = useMobsStore.getState()
    // Spawn a single cow directly in front of spawn (0,0,0)
    const x = 3, z = 3
    const y = terrainHeight(x, z) + 1
    console.log("[CowSpawner] spawning at", x, y, z)
    store.spawnMob("cow", x, y, z)
  }, [])
  return null
}

export function Mobs() {
  const mobs = useMobsStore((s) => s.mobs)
  return (
    <>
      <CowSpawner />
      {mobs.map((mob) => (
        <CowEntity key={mob.id} mob={mob} />
      ))}
    </>
  )
}
