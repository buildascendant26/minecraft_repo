"use client"

import { useEffect, useMemo, useState } from "react"
import { RECIPES, canCraft, countItem, useInventoryStore } from "@/lib/inventory"
import { ITEM_NAMES, type ItemType, createItemIcon } from "@/lib/blocks"

export function Crafting() {
  const craftingMode = useInventoryStore((s) => s.craftingMode)
  const setCraftingMode = useInventoryStore((s) => s.setCraftingMode)
  const slots = useInventoryStore((s) => s.slots)
  const craft = useInventoryStore((s) => s.craft)
  const [icons, setIcons] = useState<Partial<Record<ItemType, string>>>({})

  const recipes = useMemo(
    () => RECIPES.filter((r) => craftingMode === "table" || !r.requiresTable),
    [craftingMode],
  )

  // generate icons for everything the menu shows
  useEffect(() => {
    if (!craftingMode) return
    setIcons((prev) => {
      const next = { ...prev }
      for (const r of RECIPES) {
        if (!next[r.output]) next[r.output] = createItemIcon(r.output)
        for (const input of r.inputs) {
          if (!next[input.item]) next[input.item] = createItemIcon(input.item)
        }
      }
      return next
    })
  }, [craftingMode])

  // Escape closes the menu
  useEffect(() => {
    if (!craftingMode) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") setCraftingMode(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [craftingMode, setCraftingMode])

  if (!craftingMode) return null

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
      <div className="flex w-full max-w-md flex-col gap-3 rounded-lg border-2 border-white/20 bg-neutral-900/95 p-5 text-white">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-xl font-bold">
            {craftingMode === "table" ? "Crafting Table" : "Crafting"}
          </h2>
          <button
            type="button"
            onClick={() => setCraftingMode(null)}
            className="rounded border border-white/30 px-3 py-1 text-sm hover:bg-white/10"
          >
            Close (E)
          </button>
        </div>

        {craftingMode === "basic" && (
          <p className="text-xs text-white/50">
            Tools require a crafting table — craft and place one, then right-click it.
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          {recipes.map((recipe) => {
            const craftable = canCraft(slots, recipe)
            return (
              <button
                key={recipe.id}
                type="button"
                disabled={!craftable}
                onClick={() => craft(recipe)}
                className={`flex items-center gap-3 rounded border p-2 text-left ${
                  craftable
                    ? "border-white/30 bg-white/5 hover:bg-white/15"
                    : "cursor-not-allowed border-white/10 opacity-40"
                }`}
              >
                {icons[recipe.output] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={icons[recipe.output] || "/placeholder.svg"}
                    alt={ITEM_NAMES[recipe.output]}
                    className="h-10 w-10"
                    style={{ imageRendering: "pixelated" }}
                    draggable={false}
                  />
                ) : (
                  <div className="h-10 w-10" />
                )}
                <div className="flex flex-1 flex-col">
                  <span className="text-sm font-semibold">
                    {ITEM_NAMES[recipe.output]}
                    {recipe.outputCount > 1 ? ` x${recipe.outputCount}` : ""}
                  </span>
                  <span className="text-xs text-white/60">
                    {recipe.inputs
                      .map(
                        (input) =>
                          `${input.count} ${ITEM_NAMES[input.item]} (${countItem(slots, input.item)})`,
                      )
                      .join(" + ")}
                  </span>
                </div>
                <span className="text-xs font-medium text-white/70">Craft</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
