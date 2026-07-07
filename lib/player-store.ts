import { create } from "zustand"

interface PlayerState {
  health: number
  hunger: number
  exhaustion: number
  takeDamage: (amount: number) => void
  heal: (amount: number) => void
  addHunger: (amount: number) => void
  addExhaustion: (amount: number) => void
  respawn: () => void
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  health: 20,
  hunger: 20,
  exhaustion: 0,

  takeDamage: (amount) =>
    set((state) => {
      const newHealth = Math.max(0, state.health - amount)
      return { health: newHealth }
    }),

  heal: (amount) =>
    set((state) => {
      const newHealth = Math.min(20, state.health + amount)
      return { health: newHealth }
    }),

  addHunger: (amount) =>
    set((state) => {
      const newHunger = Math.min(20, state.hunger + amount)
      return { hunger: newHunger }
    }),

  addExhaustion: (amount) =>
    set((state) => {
      let newExhaustion = state.exhaustion + amount
      let newHunger = state.hunger

      // If exhaustion exceeds 4.0, consume 1 hunger and reset exhaustion by 4.0
      while (newExhaustion >= 4.0) {
        newExhaustion -= 4.0
        if (newHunger > 0) {
          newHunger -= 1
        }
      }

      return { exhaustion: newExhaustion, hunger: newHunger }
    }),

  respawn: () =>
    set({
      health: 20,
      hunger: 20,
      exhaustion: 0,
    }),
}))
