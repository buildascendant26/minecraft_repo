import { create } from "zustand"
import { createNoise2D } from "simplex-noise"
import { type BlockType, blockKey } from "./blocks"

export const CHUNK_SIZE = 16
export const RENDER_DISTANCE = 3 // chunks loaded in each direction around the player

const noise2D = createNoise2D(() => 0.42) // fixed seed for consistency

const chunkKeyOf = (cx: number, cz: number) => `${cx},${cz}`
const chunkOfBlock = (x: number, z: number) =>
  chunkKeyOf(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE))

// deterministic per-column hash for tree placement
function hash2(x: number, z: number): number {
  let h = (x * 374761393 + z * 668265263) | 0
  h = (Math.imul(h ^ (h >>> 13), 1274126177)) | 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function terrainHeight(x: number, z: number): number {
  const e =
    noise2D(x / 24, z / 24) * 4 +
    noise2D(x / 10, z / 10) * 2 +
    noise2D(x / 64, z / 64) * 6
  return Math.max(1, Math.floor(6 + e))
}

function generateChunk(cx: number, cz: number): Map<string, BlockType> {
  const chunk = new Map<string, BlockType>()
  const x0 = cx * CHUNK_SIZE
  const z0 = cz * CHUNK_SIZE

  for (let x = x0; x < x0 + CHUNK_SIZE; x++) {
    for (let z = z0; z < z0 + CHUNK_SIZE; z++) {
      const height = terrainHeight(x, z)
      for (let y = 0; y <= height; y++) {
        let type: BlockType
        if (y === height) {
          type = height <= 4 ? "sand" : "grass"
        } else if (y >= height - 2) {
          type = "dirt"
        } else {
          type = "stone"
        }
        chunk.set(blockKey(x, y, z), type)
      }

      // deterministic tree placement on grass
      if (height > 4 && hash2(x, z) < 0.008 && (Math.abs(x) > 3 || Math.abs(z) > 3)) {
        const trunkH = 3 + Math.floor(hash2(x + 917, z - 313) * 3)
        for (let y = 1; y <= trunkH; y++) {
          chunk.set(blockKey(x, height + y, z), "wood")
        }
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            for (let dy = 0; dy <= 2; dy++) {
              const dist = Math.abs(dx) + Math.abs(dz) + dy
              if (dist > 3 && dy < 2) continue
              if (dy === 2 && (Math.abs(dx) > 1 || Math.abs(dz) > 1)) continue
              const key = blockKey(x + dx, height + trunkH + dy, z + dz)
              if (!chunk.has(key)) chunk.set(key, "leaves")
            }
          }
        }
      }
    }
  }

  return chunk
}

interface WorldState {
  blocks: Map<string, BlockType>
  loadedChunks: Map<string, string[]> // chunkKey -> block keys owned by that chunk
  overrides: Map<string, BlockType | null> // player edits, persisted across chunk unload/reload
  ensureChunksAround: (px: number, pz: number) => void
  addBlock: (x: number, y: number, z: number, type: BlockType) => void
  removeBlock: (x: number, y: number, z: number) => void
}

export const useWorldStore = create<WorldState>((set) => ({
  blocks: new Map(),
  loadedChunks: new Map(),
  overrides: new Map(),

  ensureChunksAround: (px, pz) =>
    set((state) => {
      const pcx = Math.floor(px / CHUNK_SIZE)
      const pcz = Math.floor(pz / CHUNK_SIZE)

      const needed = new Set<string>()
      for (let cx = pcx - RENDER_DISTANCE; cx <= pcx + RENDER_DISTANCE; cx++) {
        for (let cz = pcz - RENDER_DISTANCE; cz <= pcz + RENDER_DISTANCE; cz++) {
          needed.add(chunkKeyOf(cx, cz))
        }
      }

      const toLoad: string[] = []
      needed.forEach((k) => {
        if (!state.loadedChunks.has(k)) toLoad.push(k)
      })

      const toUnload: string[] = []
      state.loadedChunks.forEach((_owned, k) => {
        const [cx, cz] = k.split(",").map(Number)
        if (
          Math.abs(cx - pcx) > RENDER_DISTANCE + 1 ||
          Math.abs(cz - pcz) > RENDER_DISTANCE + 1
        ) {
          toUnload.push(k)
        }
      })

      if (toLoad.length === 0 && toUnload.length === 0) return state

      const blocks = new Map(state.blocks)
      const loadedChunks = new Map(state.loadedChunks)

      for (const k of toUnload) {
        for (const bk of loadedChunks.get(k) ?? []) blocks.delete(bk)
        loadedChunks.delete(k)
      }

      for (const k of toLoad) {
        const [cx, cz] = k.split(",").map(Number)
        const chunk = generateChunk(cx, cz)
        const owned: string[] = []
        chunk.forEach((type, bk) => {
          if (!blocks.has(bk)) {
            blocks.set(bk, type)
            owned.push(bk)
          }
        })
        // re-apply player edits inside this chunk
        state.overrides.forEach((type, bk) => {
          const [x, , z] = bk.split(",").map(Number)
          if (chunkOfBlock(x, z) !== k) return
          if (type === null) {
            blocks.delete(bk)
            const i = owned.indexOf(bk)
            if (i >= 0) owned.splice(i, 1)
          } else {
            if (!blocks.has(bk)) owned.push(bk)
            blocks.set(bk, type)
          }
        })
        loadedChunks.set(k, owned)

        // Chunk-based cow spawning disabled during debug
        // (controlled by CowSpawner in mobs.tsx instead)
      }

      return { blocks, loadedChunks }
    }),

  addBlock: (x, y, z, type) =>
    set((state) => {
      const key = blockKey(x, y, z)
      const blocks = new Map(state.blocks)
      blocks.set(key, type)
      const overrides = new Map(state.overrides)
      overrides.set(key, type)
      // register ownership so the block unloads with its chunk
      const ck = chunkOfBlock(x, z)
      const loadedChunks = new Map(state.loadedChunks)
      const owned = loadedChunks.get(ck)
      if (owned && !owned.includes(key)) {
        loadedChunks.set(ck, [...owned, key])
      }
      return { blocks, overrides, loadedChunks }
    }),

  removeBlock: (x, y, z) =>
    set((state) => {
      const key = blockKey(x, y, z)
      const blocks = new Map(state.blocks)
      blocks.delete(key)
      const overrides = new Map(state.overrides)
      overrides.set(key, null)
      return { blocks, overrides }
    }),
}))
