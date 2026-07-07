import { create } from "zustand"
import * as THREE from "three"
import type { BlockType, ItemType } from "./blocks"

// player feet position, written by the Player each frame, read by Drops for pickup
export const playerPosition = new THREE.Vector3(0, 40, 0)

export interface Drop {
  id: number
  item: ItemType
  x: number
  y: number
  z: number
  spawnedAt: number
}

let nextDropId = 1

interface DropsState {
  drops: Drop[]
  spawnDrop: (item: ItemType, x: number, y: number, z: number) => void
  removeDrop: (id: number) => void
}

export const useDropsStore = create<DropsState>((set) => ({
  drops: [],

  spawnDrop: (item, x, y, z) =>
    set((state) => ({
      drops: [
        ...state.drops,
        { id: nextDropId++, item, x, y, z, spawnedAt: performance.now() },
      ],
    })),

  removeDrop: (id) =>
    set((state) => ({ drops: state.drops.filter((d) => d.id !== id) })),
}))

// temporary debug hook for browser verification
if (typeof window !== "undefined") {
  ;(window as unknown as Record<string, unknown>).__dropsStore = useDropsStore
  ;(window as unknown as Record<string, unknown>).__playerPos = playerPosition
}

// what breaking each block yields (null = drops nothing)
export function dropForBlock(block: BlockType): ItemType | null {
  switch (block) {
    case "grass":
      return "dirt"
    case "leaves": {
      const r = Math.random()
      if (r < 0.1) return "apple"
      if (r < 0.4) return "stick"
      return null
    }
    default:
      return block
  }
}
