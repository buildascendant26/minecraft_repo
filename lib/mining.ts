import * as THREE from "three"
import type { BlockType } from "./blocks"

// Shared transient mining state, mutated by the Player each frame and read by
// the CrackOverlay and Hand components in their own useFrame loops. Kept
// outside React/zustand because it changes every frame.
export const miningState = {
  target: null as [number, number, number] | null,
  progress: 0, // 0..1
  mining: false, // left button held with a valid target
  swingStart: 0, // performance.now() ms of the last one-shot swing (placing)
}

export function resetMining() {
  miningState.target = null
  miningState.progress = 0
  miningState.mining = false
}

export function triggerSwing() {
  miningState.swingStart = performance.now()
}

export const SWING_DURATION = 280 // ms for a one-shot swing

// seconds to break each block type
export const BREAK_TIME: Record<BlockType, number> = {
  grass: 0.55,
  dirt: 0.55,
  sand: 0.45,
  leaves: 0.25,
  wood: 0.85,
  stone: 1.4,
  planks: 0.75,
  crafting_table: 0.75,
}

// ---------- crack stage textures (10 stages, 32x32, transparent) ----------

function makeRand(seedInit: number) {
  let seed = seedInit
  return () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
}

const SIZE = 32

function drawCrackStage(stage: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext("2d")!
  const rand = makeRand(9000 + stage * 17)

  // cracks radiate from the center as jagged random walks; more + longer per stage
  const crackCount = 3 + stage
  const maxLen = 4 + stage * 2

  for (let c = 0; c < crackCount; c++) {
    let x = SIZE / 2 + Math.floor((rand() - 0.5) * 6)
    let y = SIZE / 2 + Math.floor((rand() - 0.5) * 6)
    const dirX = rand() > 0.5 ? 1 : -1
    const dirY = rand() > 0.5 ? 1 : -1
    const len = Math.floor(maxLen * (0.6 + rand() * 0.4))

    for (let i = 0; i < len; i++) {
      ctx.fillStyle = "rgba(20, 16, 12, 0.85)"
      ctx.fillRect(x, y, 1, 1)
      // occasional thicker chip
      if (rand() > 0.7) {
        ctx.fillStyle = "rgba(20, 16, 12, 0.5)"
        ctx.fillRect(x + 1, y, 1, 1)
      }
      x += rand() > 0.35 ? dirX : rand() > 0.5 ? -dirX : 0
      y += rand() > 0.35 ? dirY : rand() > 0.5 ? -dirY : 0
      if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) break
    }
  }

  // extra chipping at higher stages
  if (stage >= 5) {
    for (let i = 0; i < (stage - 4) * 8; i++) {
      ctx.fillStyle = "rgba(20, 16, 12, 0.4)"
      ctx.fillRect(Math.floor(rand() * SIZE), Math.floor(rand() * SIZE), 1, 1)
    }
  }

  return canvas
}

export function createCrackTextures(): THREE.Texture[] {
  const textures: THREE.Texture[] = []
  for (let stage = 0; stage < 10; stage++) {
    const texture = new THREE.CanvasTexture(drawCrackStage(stage))
    texture.magFilter = THREE.NearestFilter
    texture.minFilter = THREE.NearestFilter
    textures.push(texture)
  }
  return textures
}
