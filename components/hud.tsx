"use client"

import { useEffect, useState } from "react"
import { HOTBAR_SIZE, useInventoryStore } from "@/lib/inventory"
import { ITEM_NAMES, type ItemType, createItemIcon } from "@/lib/blocks"
import { usePlayerStore } from "@/lib/player-store"

const HEART_PALETTE: Record<string, string> = { O: "#000", W: "#fff", R: "#ff0000", D: "#7f0000", E: "#222", C: "#333" }
const renderSprite = (grid: string[], palette: Record<string, string>) => (
  <svg width="18" height="18" viewBox="0 0 9 9" style={{ imageRendering: "pixelated" }}>
    {grid.map((row, y) => row.split('').map((c, x) => (
      c !== '.' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={palette[c]} /> : null
    )))}
  </svg>
)
const HeartFull = () => renderSprite([".OO...OO.", "OWWO.OEO.", "OWRROOORO", "ORRRRRRRO", "ORRRRRRRO", ".ODRRRDO.", "..ODRDO..", "...ODO...", "........."], HEART_PALETTE)
const HeartHalf = () => renderSprite([".OO...OO.", "OWWO.OCO.", "OWRROCCCO", "ORRROCCCO", "ORRROCCCO", ".ODROCCO.", "..ODOCO..", "...OCO...", "........."], HEART_PALETTE)
const HeartEmpty = () => renderSprite([".OO...OO.", "OCCO.OCO.", "OCCCCCCCO", "OCCCCCCCO", "OCCCCCCCO", ".OCCCCCO.", "..OCCCO..", "...OCO...", "........."], HEART_PALETTE)

const HUNGER_PALETTE: Record<string, string> = { O: "#000", D: "#8a3c00", L: "#d97b30", W: "#fff", E: "#333", C: "#111" }
const HungerFull = () => renderSprite(["....OOO..", "...ODLLO.", "...ODDLLO", "..ODDLO.O", "..ODDLOO.", ".ODDDOO..", "OOODDO...", "OWOO.....", "OOO......"], HUNGER_PALETTE)
const HungerHalf = () => renderSprite(["....EOO..", "...ECCO.", "...ECCCLO", "..ECCLO.O", "..ECCLOO.", ".ECCCOO..", "OOCCCO...", "OWOO.....", "OOO......"], HUNGER_PALETTE)
const HungerEmpty = () => renderSprite(["....EEE..", "...ECCE.", "...ECCCCE", "..ECCCC.E", "..ECCCCE.", ".ECCCCE..", "EEECCE...", "EWEE.....", "EEE......"], HUNGER_PALETTE)



export function Hud({ locked }: { locked: boolean }) {
  const slots = useInventoryStore((s) => s.slots)
  const selected = useInventoryStore((s) => s.selected)
  const setSelected = useInventoryStore((s) => s.setSelected)
  const craftingMode = useInventoryStore((s) => s.craftingMode)
  const health = usePlayerStore((s) => s.health)
  const hunger = usePlayerStore((s) => s.hunger)
  const [icons, setIcons] = useState<Partial<Record<ItemType, string>>>({})

  // lazily generate icons for items as they appear (canvas is browser-only)
  useEffect(() => {
    const missing = slots.filter((s) => s && !icons[s.item])
    if (missing.length === 0) return
    setIcons((prev) => {
      const next = { ...prev }
      for (const s of missing) {
        if (s) next[s.item] = createItemIcon(s.item)
      }
      return next
    })
  }, [slots, icons])

  // number keys + scroll wheel to change selected slot
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const idx = Number.parseInt(e.key, 10) - 1
      if (idx >= 0 && idx < HOTBAR_SIZE) {
        setSelected(idx)
      }
    }
    const handleWheel = (e: WheelEvent) => {
      if (useInventoryStore.getState().craftingMode) return
      const current = useInventoryStore.getState().selected
      const next = (current + (e.deltaY > 0 ? 1 : -1) + HOTBAR_SIZE) % HOTBAR_SIZE
      setSelected(next)
    }
    window.addEventListener("keydown", handleKey)
    window.addEventListener("wheel", handleWheel)
    return () => {
      window.removeEventListener("keydown", handleKey)
      window.removeEventListener("wheel", handleWheel)
    }
  }, [setSelected])

  const heldItem = slots[selected]?.item

  return (
    <>
      {/* Crosshair */}
      {locked && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          <div className="relative h-5 w-5">
            <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-white/80 mix-blend-difference" />
            <div className="absolute left-0 top-1/2 h-0.5 w-full -translate-y-1/2 bg-white/80 mix-blend-difference" />
          </div>
        </div>
      )}

      {/* Held item name */}
      {locked && heldItem && (
        <div className="pointer-events-none absolute bottom-32 left-1/2 -translate-x-1/2 rounded bg-black/40 px-3 py-1 text-sm font-medium text-white">
          {ITEM_NAMES[heldItem]}
        </div>
      )}

      {/* Status Bars */}
      <div className="pointer-events-none absolute bottom-[62px] left-1/2 flex w-[348px] -translate-x-1/2 justify-between">
        <div className="flex -space-x-[2px]">
          {Array.from({ length: 10 }).map((_, i) => {
            const h = health - i * 2
            const Icon = h >= 2 ? HeartFull : h === 1 ? HeartHalf : HeartEmpty
            return <div key={i} className={health <= 4 ? "animate-bounce" : ""}><Icon /></div>
          })}
        </div>
        <div className="flex flex-row-reverse -space-x-[2px] space-x-reverse">
          {Array.from({ length: 10 }).map((_, i) => {
            const h = hunger - i * 2
            const Icon = h >= 2 ? HungerFull : h === 1 ? HungerHalf : HungerEmpty
            return <div key={i}><Icon /></div>
          })}
        </div>
      </div>

      {/* EXP Bar */}
      <div className="pointer-events-none absolute bottom-[48px] left-1/2 flex h-[10px] w-[348px] -translate-x-1/2 overflow-hidden border-[2px] border-[#222] bg-[#111]">
        <div className="h-full w-1/3 bg-[#5cff26] border-t-[2px] border-[#90ff66]" />
        <div className="absolute inset-0 flex justify-between">
          {Array.from({ length: 17 }).map((_, i) => (
            <div key={i} className="h-full w-[2px] bg-[#222]" />
          ))}
        </div>
      </div>

      {/* Hotbar: 9 slots */}
      <div className="pointer-events-none absolute bottom-0 left-1/2 flex h-[44px] -translate-x-1/2 border-[2px] border-[#222] bg-[#555]/80 p-[2px] shadow-[0_0_0_2px_rgba(0,0,0,0.5)] gap-[2px]">
        {slots.map((slot, i) => (
          <div
            key={i}
            className="relative flex h-[36px] w-[36px] items-center justify-center bg-[#8b8b8b]/60 shadow-[inset_2px_2px_0_rgba(255,255,255,0.2),inset_-2px_-2px_0_rgba(0,0,0,0.4)]"
          >
            {selected === i && (
              <div className="absolute inset-[-4px] border-[3px] border-[#fff] shadow-[inset_0_0_0_1px_#555,0_0_0_1px_#555] z-10" />
            )}
            {slot && icons[slot.item] ? (
              <img
                src={icons[slot.item] || "/placeholder.svg"}
                alt={ITEM_NAMES[slot.item]}
                className="h-8 w-8 z-20"
                style={{ imageRendering: "pixelated" }}
                draggable={false}
              />
            ) : null}
            {slot && slot.count > 1 && (
              <span className="absolute bottom-0 right-0 z-30 text-xs font-bold text-white [text-shadow:1px_1px_0_#000]">
                {slot.count}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Start overlay (hidden while crafting) */}
      {!locked && !craftingMode && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/60">
          <div className="flex max-w-sm flex-col items-center gap-4 rounded-lg bg-black/70 p-8 text-center text-white">
            <h1 className="font-mono text-3xl font-bold tracking-tight">Blockcraft</h1>
            <p className="text-sm text-white/80">Click anywhere to play</p>
            <ul className="flex flex-col gap-1 text-left text-xs text-white/60">
              <li>WASD — move, Space — jump</li>
              <li>Mouse — look around</li>
              <li>Hold left click — mine blocks</li>
              <li>Right click — place block / use crafting table</li>
              <li>Pick up drops by walking over them</li>
              <li>1-9 / scroll — select hotbar slot</li>
              <li>E — open crafting</li>
              <li>Esc — release mouse</li>
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
