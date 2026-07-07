"use client"

import { useEffect, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { CHUNK_SIZE, useWorldStore, terrainHeight } from "@/lib/store"
import { blockKey, isBlockItem } from "@/lib/blocks"
import { BREAK_TIME, miningState, resetMining, triggerSwing } from "@/lib/mining"
import { miningMultiplier, useInventoryStore } from "@/lib/inventory"
import { dropForBlock, playerPosition, useDropsStore } from "@/lib/drops"
import { usePlayerStore } from "@/lib/player-store"
import { collidesAt } from "@/lib/physics"

const SPEED = 5.5
const JUMP_VELOCITY = 8.5
const GRAVITY = 24
const PLAYER_HEIGHT = 1.8
const PLAYER_HALF_WIDTH = 0.3
const EYE_HEIGHT = 1.6
const REACH = 6
const MOVE_ACCEL = 40
const MOVE_DECEL = 30
const CAMERA_SMOOTH = 12

const boxGeo = new THREE.BoxGeometry(1.001, 1.001, 1.001)
const edgesGeo = new THREE.EdgesGeometry(boxGeo)
const tempDir = new THREE.Vector3()
const tempPos = new THREE.Vector3()
const smoothCamPos = new THREE.Vector3()
const smoothCamTarget = new THREE.Vector3()

export function Player() {
  const { camera, scene, gl } = useThree()
  const position = useRef(new THREE.Vector3(0, terrainHeight(0, 0) + 2, 0))
  const velocity = useRef(new THREE.Vector3())
  const smoothVelocity = useRef(new THREE.Vector3())
  const onGround = useRef(false)
  const keys = useRef<Record<string, boolean>>({})
  const raycaster = useRef(new THREE.Raycaster())
  const lastChunk = useRef<string | null>(null)
  const leftDown = useRef(false)
  const outlineRef = useRef<THREE.LineSegments>(null)
  const highestFallY = useRef<number | null>(null)
  const regenTimer = useRef(0)
  const prevHealth = useRef(20)
  const shakeTimer = useRef(0)
  const shakeIntensity = useRef(0)
  
  // View bobbing state
  const bobPhase = useRef(0)
  const bobOffset = useRef(new THREE.Vector3())

  // load initial chunks around spawn
  useEffect(() => {
    useWorldStore.getState().ensureChunksAround(position.current.x, position.current.z)
  }, [])

  // keyboard input
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current[e.code] = true
      // E toggles the basic 2x2 crafting menu
      if (e.code === "KeyE") {
        const inv = useInventoryStore.getState()
        if (inv.craftingMode) {
          inv.setCraftingMode(null)
        } else if (document.pointerLockElement) {
          inv.setCraftingMode("basic")
          document.exitPointerLock()
        }
      }
    }
    const up = (e: KeyboardEvent) => {
      keys.current[e.code] = false
    }
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
    }
  }, [])

  // mouse input: hold left to mine (handled per-frame), right click places instantly
  useEffect(() => {
    const canvas = gl.domElement

    const handleMouseDown = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return
      if (useInventoryStore.getState().craftingMode) return

      if (e.button === 0) {
        leftDown.current = true
        return
      }

      if (e.button !== 2) return

      const world = scene.getObjectByName("world")
      if (!world) return

      raycaster.current.far = REACH
      raycaster.current.setFromCamera(new THREE.Vector2(0, 0), camera)
      const hits = raycaster.current.intersectObjects(world.children, false)
      const hit = hits[0]
      if (!hit || !hit.face) return

      const normal = hit.face.normal.clone()
      const point = hit.point.clone()

      const state = useWorldStore.getState()

      // right-clicking a crafting table opens the full crafting menu
      const hx = Math.round(point.x - normal.x * 0.5)
      const hy = Math.round(point.y - normal.y * 0.5)
      const hz = Math.round(point.z - normal.z * 0.5)
      if (state.blocks.get(blockKey(hx, hy, hz)) === "crafting_table") {
        useInventoryStore.getState().setCraftingMode("table")
        document.exitPointerLock()
        return
      }

      // place the held block adjacent to the hit face
      const inventory = useInventoryStore.getState()
      const slot = inventory.slots[inventory.selected]
      
      // eating logic
      if (slot && slot.item === "apple") {
        const playerState = usePlayerStore.getState()
        if (playerState.hunger < 20) {
          playerState.addHunger(4)
          inventory.consumeSelected()
        }
        return
      }

      if (!slot || !isBlockItem(slot.item)) return

      const px = Math.round(point.x + normal.x * 0.5)
      const py = Math.round(point.y + normal.y * 0.5)
      const pz = Math.round(point.z + normal.z * 0.5)

      // avoid placing inside the player
      const feet = position.current
      const overlapsPlayer =
        Math.abs(px - feet.x) < 0.5 + PLAYER_HALF_WIDTH &&
        Math.abs(pz - feet.z) < 0.5 + PLAYER_HALF_WIDTH &&
        py + 0.5 > feet.y &&
        py - 0.5 < feet.y + PLAYER_HEIGHT

      if (!overlapsPlayer && !state.blocks.has(blockKey(px, py, pz))) {
        state.addBlock(px, py, pz, slot.item)
        inventory.consumeSelected()
        triggerSwing()
      }
    }

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        leftDown.current = false
        resetMining()
      }
    }

    const handlePointerLockChange = () => {
      if (document.pointerLockElement !== canvas) {
        leftDown.current = false
        resetMining()
      }
    }

    const preventContext = (e: Event) => e.preventDefault()

    canvas.addEventListener("mousedown", handleMouseDown)
    window.addEventListener("mouseup", handleMouseUp)
    document.addEventListener("pointerlockchange", handlePointerLockChange)
    canvas.addEventListener("contextmenu", preventContext)
    return () => {
      canvas.removeEventListener("mousedown", handleMouseDown)
      window.removeEventListener("mouseup", handleMouseUp)
      document.removeEventListener("pointerlockchange", handlePointerLockChange)
      canvas.removeEventListener("contextmenu", preventContext)
    }
  }, [camera, scene, gl])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const blocks = useWorldStore.getState().blocks
    const pos = position.current
    const vel = velocity.current

    // Extract only the yaw rotation to compute stable forward and right vectors
    const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ")
    const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, euler.y, 0))
    const right = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, euler.y, 0))

    const move = new THREE.Vector3()
    if (keys.current["KeyW"]) move.add(forward)
    if (keys.current["KeyS"]) move.sub(forward)
    if (keys.current["KeyD"]) move.add(right)
    if (keys.current["KeyA"]) move.sub(right)
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(SPEED)
      usePlayerStore.getState().addExhaustion(delta * 0.05)
    }

    // Smooth horizontal movement with acceleration/deceleration
    const targetVelX = move.x
    const targetVelZ = move.z
    const accel = move.lengthSq() > 0 ? MOVE_ACCEL : MOVE_DECEL
    smoothVelocity.current.x = THREE.MathUtils.lerp(smoothVelocity.current.x, targetVelX, Math.min(1, delta * accel))
    smoothVelocity.current.z = THREE.MathUtils.lerp(smoothVelocity.current.z, targetVelZ, Math.min(1, delta * accel))
    
    vel.x = smoothVelocity.current.x
    vel.z = smoothVelocity.current.z
    vel.y -= GRAVITY * delta

    if (keys.current["Space"] && onGround.current) {
      vel.y = JUMP_VELOCITY
      onGround.current = false
      usePlayerStore.getState().addExhaustion(0.2)
    }

    // move & collide axis by axis
    const next = pos.clone()

    next.x += vel.x * delta
    if (collidesAt(next, PLAYER_HALF_WIDTH, PLAYER_HEIGHT, blocks)) {
      next.x = pos.x
      vel.x = 0
    }

    next.z += vel.z * delta
    if (collidesAt(next, PLAYER_HALF_WIDTH, PLAYER_HEIGHT, blocks)) {
      next.z = pos.z
      vel.z = 0
    }

    next.y += vel.y * delta
    if (collidesAt(next, PLAYER_HALF_WIDTH, PLAYER_HEIGHT, blocks)) {
      if (vel.y < 0) onGround.current = true
      next.y = pos.y
      vel.y = 0
    } else {
      onGround.current = false
    }

    const playerStore = usePlayerStore.getState()

    if (playerStore.health < prevHealth.current) {
      shakeTimer.current = 0.25
      shakeIntensity.current = 0.4
    }
    prevHealth.current = playerStore.health

    // track fall distance
    if (vel.y < 0 && !onGround.current) {
      if (highestFallY.current === null || pos.y > highestFallY.current) {
        highestFallY.current = pos.y
      }
    }

    // apply fall damage upon landing
    if (onGround.current && highestFallY.current !== null) {
      const fallDist = highestFallY.current - pos.y
      if (fallDist > 3.5) {
        playerStore.takeDamage(Math.floor(fallDist - 3))
      }
      highestFallY.current = null
    }

    // hunger regen & starvation
    regenTimer.current += delta
    if (regenTimer.current > 4) { // tick every 4 seconds
      regenTimer.current = 0
      if (playerStore.hunger >= 18 && playerStore.health < 20) {
        playerStore.heal(1)
        playerStore.addExhaustion(1.0)
      } else if (playerStore.hunger === 0) {
        playerStore.takeDamage(1)
      }
    }

    // respawn if fallen off the world or died
    if (next.y < -20 || playerStore.health <= 0) {
      playerStore.respawn()
      next.set(0, terrainHeight(0, 0) + 2, 0)
      vel.set(0, 0, 0)
      highestFallY.current = null
      bobPhase.current = 0
    }

    // View Bobbing Implementation
    const hSpeed = Math.sqrt(vel.x * vel.x + vel.z * vel.z)
    if (onGround.current && hSpeed > 0.1) {
      // Accumulate phase scaled by delta and horizontal velocity magnitude
      bobPhase.current += delta * (hSpeed * 1.5)
      
      // Dynamic amplitude scaling based on velocity (handles walking vs sprinting naturally)
      const amplitudeY = Math.min(hSpeed * 0.015, 0.08)
      const amplitudeX = Math.min(hSpeed * 0.01, 0.05)
      
      // Dual-Axis Sinusoidal Displacement:
      // Absolute sine for bouncy Y cadence, cosine at half freq for lateral shoulder sway
      const targetY = Math.abs(Math.sin(bobPhase.current)) * amplitudeY
      const targetX = Math.cos(bobPhase.current * 0.5) * amplitudeX
      
      bobOffset.current.x = THREE.MathUtils.lerp(bobOffset.current.x, targetX, delta * 12)
      bobOffset.current.y = THREE.MathUtils.lerp(bobOffset.current.y, targetY, delta * 12)
    } else {
      // Baseline Restability: smoothly dampen back to identity epsilon when stopped or airborne
      bobOffset.current.x = THREE.MathUtils.lerp(bobOffset.current.x, 0, delta * 8)
      bobOffset.current.y = THREE.MathUtils.lerp(bobOffset.current.y, 0, delta * 8)
    }

    pos.copy(next)
    
    // Calculate target camera position with bobbing
    const camTargetX = pos.x + right.x * bobOffset.current.x
    const camTargetY = pos.y + EYE_HEIGHT + bobOffset.current.y
    const camTargetZ = pos.z + right.z * bobOffset.current.x
    
    // Smooth camera position for fluid movement
    const camLerpFactor = Math.min(1, delta * CAMERA_SMOOTH)
    smoothCamPos.x = THREE.MathUtils.lerp(smoothCamPos.x, camTargetX, camLerpFactor)
    smoothCamPos.y = THREE.MathUtils.lerp(smoothCamPos.y, camTargetY, camLerpFactor)
    smoothCamPos.z = THREE.MathUtils.lerp(smoothCamPos.z, camTargetZ, camLerpFactor)
    
    camera.position.copy(smoothCamPos)
    playerPosition.copy(pos)

    // Smooth camera shake with decay
    if (shakeTimer.current > 0) {
      shakeTimer.current -= delta
      const t = shakeTimer.current / 0.25
      const shake = shakeIntensity.current * t * t
      const time = performance.now() * 0.01
      // Use smooth sine waves instead of random for more organic shake
      camera.position.x += Math.sin(time * 13.7) * shake
      camera.position.y += Math.sin(time * 17.3) * shake * 0.7
      camera.position.z += Math.sin(time * 11.1) * shake
      shakeIntensity.current = THREE.MathUtils.lerp(shakeIntensity.current, 0, delta * 8)
    }

    // stream chunks when the player crosses a chunk boundary
    const chunkId = `${Math.floor(pos.x / CHUNK_SIZE)},${Math.floor(pos.z / CHUNK_SIZE)}`
    if (chunkId !== lastChunk.current) {
      lastChunk.current = chunkId
      useWorldStore.getState().ensureChunksAround(pos.x, pos.z)
    }

    camera.getWorldDirection(tempDir)
    tempPos.copy(camera.position)

    let hitBlock: [number, number, number] | null = null
    const step = 0.05
    const maxSteps = REACH / step

    for (let i = 0; i < maxSteps; i++) {
      tempPos.addScaledVector(tempDir, step)
      const bx = Math.round(tempPos.x)
      const by = Math.round(tempPos.y)
      const bz = Math.round(tempPos.z)
      if (blocks.has(blockKey(bx, by, bz))) {
        hitBlock = [bx, by, bz]
        break
      }
    }

    if (hitBlock && outlineRef.current) {
      outlineRef.current.position.set(hitBlock[0], hitBlock[1], hitBlock[2])
      outlineRef.current.visible = true
    } else if (outlineRef.current) {
      outlineRef.current.visible = false
    }

    // ---- hold-to-mine with progressive breaking ----
    if (!leftDown.current) {
      if (miningState.mining) resetMining()
      return
    }

    if (!hitBlock || hitBlock[1] <= 0) { // bedrock layer is unbreakable
      resetMining()
      return
    }

    const [targetX, targetY, targetZ] = hitBlock
    const key = blockKey(targetX, targetY, targetZ)
    const type = blocks.get(key)
    if (!type) {
      resetMining()
      return
    }

    const t = miningState.target
    if (!t || t[0] !== targetX || t[1] !== targetY || t[2] !== targetZ) {
      // new target: restart progress
      miningState.target = [targetX, targetY, targetZ]
      miningState.progress = 0
    }

    // held tools speed up mining of matching blocks
    const inv = useInventoryStore.getState()
    const held = inv.slots[inv.selected]?.item
    const speed = miningMultiplier(held, type)

    miningState.mining = true
    miningState.progress += (delta * speed) / BREAK_TIME[type]

    if (miningState.progress >= 1) {
      useWorldStore.getState().removeBlock(targetX, targetY, targetZ)
      // spawn a pickup drop where the block was
      const dropItem = dropForBlock(type)
      if (dropItem) {
        useDropsStore.getState().spawnDrop(dropItem, targetX, targetY, targetZ)
      }
      miningState.target = null
      miningState.progress = 0
    }
  })

  return (
    <lineSegments ref={outlineRef} geometry={edgesGeo} visible={false}>
      <lineBasicMaterial color="black" transparent opacity={0.5} />
    </lineSegments>
  )
}
