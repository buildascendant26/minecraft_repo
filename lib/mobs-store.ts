import { create } from "zustand"

export interface Mob {
  id: string
  type: "cow"
  x: number
  y: number
  z: number
}

interface MobsState {
  mobs: Mob[]
  spawnMob: (type: "cow", x: number, y: number, z: number) => void
  removeMob: (id: string) => void
}

let mobIdCounter = 0

export const useMobsStore = create<MobsState>((set) => ({
  mobs: [],
  spawnMob: (type, x, y, z) =>
    set((state) => ({
      mobs: [...state.mobs, { id: `mob-${++mobIdCounter}`, type, x, y, z }],
    })),
  removeMob: (id) =>
    set((state) => ({ mobs: state.mobs.filter((m) => m.id !== id) })),
}))
