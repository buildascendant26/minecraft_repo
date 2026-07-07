import { create } from "zustand"
import type { BlockType, ItemType } from "./blocks"

export const HOTBAR_SIZE = 9
export const MAX_STACK = 64

export interface Slot {
  item: ItemType
  count: number
}

export interface Recipe {
  id: string
  output: ItemType
  outputCount: number
  inputs: { item: ItemType; count: number }[]
  requiresTable: boolean
}

export const RECIPES: Recipe[] = [
  {
    id: "planks",
    output: "planks",
    outputCount: 4,
    inputs: [{ item: "wood", count: 1 }],
    requiresTable: false,
  },
  {
    id: "sticks",
    output: "stick",
    outputCount: 4,
    inputs: [{ item: "planks", count: 2 }],
    requiresTable: false,
  },
  {
    id: "crafting_table",
    output: "crafting_table",
    outputCount: 1,
    inputs: [{ item: "planks", count: 4 }],
    requiresTable: false,
  },
  {
    id: "stone_pickaxe",
    output: "stone_pickaxe",
    outputCount: 1,
    inputs: [
      { item: "stone", count: 3 },
      { item: "stick", count: 2 },
    ],
    requiresTable: true,
  },
  {
    id: "stone_axe",
    output: "stone_axe",
    outputCount: 1,
    inputs: [
      { item: "stone", count: 3 },
      { item: "stick", count: 2 },
    ],
    requiresTable: true,
  },
  {
    id: "stone_shovel",
    output: "stone_shovel",
    outputCount: 1,
    inputs: [
      { item: "stone", count: 1 },
      { item: "stick", count: 2 },
    ],
    requiresTable: true,
  },
  {
    id: "stone_sword",
    output: "stone_sword",
    outputCount: 1,
    inputs: [
      { item: "stone", count: 2 },
      { item: "stick", count: 1 },
    ],
    requiresTable: true,
  },
]

// tools only exist once — don't stack them
const isTool = (item: ItemType) =>
  item === "stone_pickaxe" || item === "stone_axe" || item === "stone_shovel" || item === "stone_sword"

export function countItem(slots: (Slot | null)[], item: ItemType): number {
  return slots.reduce((sum, s) => (s && s.item === item ? sum + s.count : sum), 0)
}

export function canCraft(slots: (Slot | null)[], recipe: Recipe): boolean {
  return recipe.inputs.every((input) => countItem(slots, input.item) >= input.count)
}

// mining speed multiplier for the held item against a block
export function miningMultiplier(held: ItemType | undefined, block: BlockType): number {
  if (held === "stone_pickaxe" && block === "stone") return 4
  if (held === "stone_axe" && (block === "wood" || block === "planks" || block === "crafting_table"))
    return 3
  if (held === "stone_shovel" && (block === "dirt" || block === "grass" || block === "sand"))
    return 3
  return 1
}

export type CraftingMode = null | "basic" | "table"

interface InventoryState {
  slots: (Slot | null)[]
  selected: number
  craftingMode: CraftingMode
  setSelected: (i: number) => void
  setCraftingMode: (mode: CraftingMode) => void
  /** Add items, stacking where possible. Returns the leftover that didn't fit. */
  addItem: (item: ItemType, count?: number) => number
  /** Remove one item from the selected slot (used when placing blocks). */
  consumeSelected: () => void
  craft: (recipe: Recipe) => boolean
}

const createInventoryStore = create<InventoryState>((set, get) => ({
  slots: Array.from({ length: HOTBAR_SIZE }, () => null),
  selected: 0,
  craftingMode: null,

  setSelected: (i) => set({ selected: i }),
  setCraftingMode: (mode) => set({ craftingMode: mode }),

  addItem: (item, count = 1) => {
    let remaining = count
    const slots = [...get().slots]

    if (!isTool(item)) {
      // top up existing stacks first
      for (let i = 0; i < slots.length && remaining > 0; i++) {
        const s = slots[i]
        if (s && s.item === item && s.count < MAX_STACK) {
          const take = Math.min(MAX_STACK - s.count, remaining)
          slots[i] = { item, count: s.count + take }
          remaining -= take
        }
      }
    }

    // then fill empty slots
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      if (!slots[i]) {
        const take = isTool(item) ? 1 : Math.min(MAX_STACK, remaining)
        slots[i] = { item, count: take }
        remaining -= take
      }
    }

    set({ slots })
    return remaining
  },

  consumeSelected: () => {
    const { slots, selected } = get()
    const s = slots[selected]
    if (!s) return
    const next = [...slots]
    next[selected] = s.count > 1 ? { item: s.item, count: s.count - 1 } : null
    set({ slots: next })
  },

  craft: (recipe) => {
    const state = get()
    if (!canCraft(state.slots, recipe)) return false

    // remove inputs
    const slots: (Slot | null)[] = [...state.slots]
    for (const input of recipe.inputs) {
      let toRemove = input.count
      for (let i = 0; i < slots.length && toRemove > 0; i++) {
        const s = slots[i]
        if (s && s.item === input.item) {
          const take = Math.min(s.count, toRemove)
          toRemove -= take
          slots[i] = s.count - take > 0 ? { item: s.item, count: s.count - take } : null
        }
      }
    }
    set({ slots })

    // add output (leftover is dropped silently if inventory is full — rare)
    get().addItem(recipe.output, recipe.outputCount)
    return true
  },
}))

export const useInventoryStore = createInventoryStore

// temporary debug hook for browser verification
if (typeof window !== "undefined") {
  ;(window as unknown as Record<string, unknown>).__invStore = useInventoryStore
}
