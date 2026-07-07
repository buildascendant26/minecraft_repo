import * as THREE from "three"

export type BlockType =
  | "grass"
  | "dirt"
  | "stone"
  | "wood"
  | "leaves"
  | "sand"
  | "planks"
  | "crafting_table"

export const BLOCK_TYPES: BlockType[] = [
  "grass",
  "dirt",
  "stone",
  "wood",
  "leaves",
  "sand",
  "planks",
  "crafting_table",
]

export type ItemType =
  | BlockType
  | "stick"
  | "stone_pickaxe"
  | "stone_axe"
  | "stone_shovel"
  | "stone_sword"
  | "apple"

export function isBlockItem(item: ItemType): item is BlockType {
  return (BLOCK_TYPES as string[]).includes(item)
}

export const ITEM_NAMES: Record<ItemType, string> = {
  grass: "Grass",
  dirt: "Dirt",
  stone: "Stone",
  wood: "Wood",
  leaves: "Leaves",
  sand: "Sand",
  planks: "Planks",
  crafting_table: "Crafting Table",
  stick: "Stick",
  stone_pickaxe: "Stone Pickaxe",
  stone_axe: "Stone Axe",
  stone_shovel: "Stone Shovel",
  stone_sword: "Stone Sword",
  apple: "Apple",
}

export const blockKey = (x: number, y: number, z: number) => `${x},${y},${z}`

export function parseKey(key: string): [number, number, number] {
  const [x, y, z] = key.split(",").map(Number)
  return [x, y, z]
}

// ---------- texture drawing (32x32, pixel-art style with richer detail) ----------

const SIZE = 32

function makeRand(seedInit: number) {
  let seed = seedInit
  return () => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }
}

function makeCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas")
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext("2d")!
  return [canvas, ctx]
}

function speckle(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  colors: string[],
  count: number,
  maxSize = 1,
) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)]
    ctx.globalAlpha = 0.4 + rand() * 0.6
    const s = 1 + Math.floor(rand() * maxSize)
    ctx.fillRect(Math.floor(rand() * SIZE), Math.floor(rand() * SIZE), s, s)
  }
  ctx.globalAlpha = 1
}

function drawGrassTop(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas()
  const rand = makeRand(1111)
  ctx.fillStyle = "#5db24a"
  ctx.fillRect(0, 0, SIZE, SIZE)
  speckle(ctx, rand, ["#4e9c3f", "#6bc258", "#549f44", "#72c95e"], 260)
  // a few brighter blade tips
  ctx.fillStyle = "#83d46c"
  for (let i = 0; i < 24; i++) {
    ctx.fillRect(Math.floor(rand() * SIZE), Math.floor(rand() * SIZE), 1, 1)
  }
  return canvas
}

function drawDirt(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas()
  const rand = makeRand(2222)
  ctx.fillStyle = "#8a6a4d"
  ctx.fillRect(0, 0, SIZE, SIZE)
  speckle(ctx, rand, ["#6e5138", "#9c7c5c", "#7a5c40", "#66492f"], 240, 2)
  // small embedded pebbles
  ctx.fillStyle = "#a09383"
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(Math.floor(rand() * (SIZE - 2)), Math.floor(rand() * (SIZE - 2)), 2, 2)
  }
  return canvas
}

function drawGrassSide(): HTMLCanvasElement {
  const canvas = drawDirt()
  const ctx = canvas.getContext("2d")!
  const rand = makeRand(3333)
  // grass overhang with a jagged bottom edge
  for (let x = 0; x < SIZE; x++) {
    const depth = 5 + Math.floor(rand() * 4)
    ctx.fillStyle = "#5db24a"
    ctx.fillRect(x, 0, 1, depth)
    if (rand() > 0.5) {
      ctx.fillStyle = "#4e9c3f"
      ctx.fillRect(x, depth - 1, 1, 1)
    }
  }
  // highlight strip at the very top
  ctx.fillStyle = "#6bc258"
  ctx.globalAlpha = 0.6
  ctx.fillRect(0, 0, SIZE, 2)
  ctx.globalAlpha = 1
  return canvas
}

function drawStone(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas()
  const rand = makeRand(4444)
  ctx.fillStyle = "#8f8f8f"
  ctx.fillRect(0, 0, SIZE, SIZE)
  speckle(ctx, rand, ["#7d7d7d", "#9c9c9c", "#858585", "#a5a5a5"], 200, 3)
  // crack lines (short random walks)
  ctx.fillStyle = "#6a6a6a"
  for (let c = 0; c < 4; c++) {
    let x = Math.floor(rand() * SIZE)
    let y = Math.floor(rand() * SIZE)
    for (let i = 0; i < 10; i++) {
      ctx.globalAlpha = 0.7
      ctx.fillRect(x, y, 1, 1)
      x = (x + (rand() > 0.5 ? 1 : -1) + SIZE) % SIZE
      y = (y + (rand() > 0.3 ? 1 : 0)) % SIZE
    }
  }
  ctx.globalAlpha = 1
  return canvas
}

function drawSand(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas()
  const rand = makeRand(5555)
  ctx.fillStyle = "#dcc98d"
  ctx.fillRect(0, 0, SIZE, SIZE)
  speckle(ctx, rand, ["#cbb26a", "#e8d9a3", "#d1bd7c", "#c4aa60"], 220)
  // subtle wind ripples
  ctx.fillStyle = "#c9b473"
  ctx.globalAlpha = 0.4
  for (let y = 3; y < SIZE; y += 6) {
    for (let x = 0; x < SIZE; x++) {
      const wave = y + Math.round(Math.sin((x / SIZE) * Math.PI * 2 + y) * 1.5)
      ctx.fillRect(x, wave, 1, 1)
    }
  }
  ctx.globalAlpha = 1
  return canvas
}

function drawWoodSide(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas()
  const rand = makeRand(6666)
  ctx.fillStyle = "#6e5334"
  ctx.fillRect(0, 0, SIZE, SIZE)
  // vertical bark grain
  for (let x = 0; x < SIZE; x++) {
    const shade = rand()
    if (shade < 0.3) ctx.fillStyle = "#5c4429"
    else if (shade < 0.55) ctx.fillStyle = "#7d6140"
    else continue
    ctx.globalAlpha = 0.8
    ctx.fillRect(x, 0, 1, SIZE)
  }
  ctx.globalAlpha = 1
  // bark knots and breaks
  speckle(ctx, rand, ["#4f3a22", "#8a6d49"], 60)
  return canvas
}

function drawWoodTop(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas()
  ctx.fillStyle = "#a8875a"
  ctx.fillRect(0, 0, SIZE, SIZE)
  // concentric growth rings
  ctx.strokeStyle = "#6e5334"
  ctx.globalAlpha = 0.8
  for (let r = 2; r < SIZE / 2; r += 4) {
    ctx.strokeRect(SIZE / 2 - r, SIZE / 2 - r, r * 2, r * 2)
  }
  ctx.globalAlpha = 1
  // bark border
  ctx.fillStyle = "#5c4429"
  ctx.fillRect(0, 0, SIZE, 2)
  ctx.fillRect(0, SIZE - 2, SIZE, 2)
  ctx.fillRect(0, 0, 2, SIZE)
  ctx.fillRect(SIZE - 2, 0, 2, SIZE)
  return canvas
}

function drawPlanks(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas()
  const rand = makeRand(8181)
  ctx.fillStyle = "#a8875a"
  ctx.fillRect(0, 0, SIZE, SIZE)
  // horizontal boards with seams every 8px
  for (let y = 0; y < SIZE; y += 8) {
    ctx.fillStyle = "#7d6140"
    ctx.fillRect(0, y, SIZE, 1)
    // grain lines within each board
    for (let g = 0; g < 6; g++) {
      ctx.fillStyle = rand() > 0.5 ? "#987952" : "#b8955f"
      ctx.globalAlpha = 0.7
      const gx = Math.floor(rand() * SIZE)
      const gy = y + 2 + Math.floor(rand() * 5)
      ctx.fillRect(gx, gy, 2 + Math.floor(rand() * 4), 1)
    }
    ctx.globalAlpha = 1
    // nail dots at board ends
    ctx.fillStyle = "#6a5236"
    ctx.fillRect(2, y + 3, 1, 1)
    ctx.fillRect(SIZE - 3, y + 3, 1, 1)
  }
  return canvas
}

function drawCraftingTop(): HTMLCanvasElement {
  const canvas = drawPlanks()
  const ctx = canvas.getContext("2d")!
  // dark work-surface border
  ctx.fillStyle = "#5c4429"
  ctx.fillRect(0, 0, SIZE, 3)
  ctx.fillRect(0, SIZE - 3, SIZE, 3)
  ctx.fillRect(0, 0, 3, SIZE)
  ctx.fillRect(SIZE - 3, 0, 3, SIZE)
  // 2x2 crafting grid lines
  ctx.fillStyle = "#4f3a22"
  ctx.fillRect(SIZE / 2 - 1, 4, 2, SIZE - 8)
  ctx.fillRect(4, SIZE / 2 - 1, SIZE - 8, 2)
  return canvas
}

function drawCraftingSide(): HTMLCanvasElement {
  const canvas = drawPlanks()
  const ctx = canvas.getContext("2d")!
  // dark top strip (work surface edge)
  ctx.fillStyle = "#5c4429"
  ctx.fillRect(0, 0, SIZE, 3)
  // painted tool silhouettes: saw + hammer
  ctx.fillStyle = "#3f2f1c"
  // saw blade
  ctx.fillRect(5, 12, 10, 3)
  for (let i = 0; i < 5; i++) ctx.fillRect(5 + i * 2, 15, 1, 2)
  // hammer
  ctx.fillRect(20, 10, 6, 4)
  ctx.fillRect(22, 14, 2, 10)
  return canvas
}

function drawLeaves(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas()
  const rand = makeRand(7777)
  ctx.fillStyle = "#3e7a2e"
  ctx.fillRect(0, 0, SIZE, SIZE)
  speckle(ctx, rand, ["#2e6322", "#4f9139", "#356e28", "#57a03f"], 300, 2)
  // deep shadow gaps
  ctx.fillStyle = "#234f1a"
  for (let i = 0; i < 20; i++) {
    ctx.globalAlpha = 0.8
    ctx.fillRect(Math.floor(rand() * SIZE), Math.floor(rand() * SIZE), 1, 1)
  }
  ctx.globalAlpha = 1
  return canvas
}

// ---------- cached face canvases per block type ----------

interface FaceCanvases {
  top: HTMLCanvasElement
  side: HTMLCanvasElement
  bottom: HTMLCanvasElement
}

const faceCache = new Map<BlockType, FaceCanvases>()

function getFaces(type: BlockType): FaceCanvases {
  const cached = faceCache.get(type)
  if (cached) return cached

  let faces: FaceCanvases
  switch (type) {
    case "grass":
      faces = { top: drawGrassTop(), side: drawGrassSide(), bottom: drawDirt() }
      break
    case "wood": {
      const top = drawWoodTop()
      const side = drawWoodSide()
      faces = { top, side, bottom: top }
      break
    }
    case "dirt": {
      const c = drawDirt()
      faces = { top: c, side: c, bottom: c }
      break
    }
    case "stone": {
      const c = drawStone()
      faces = { top: c, side: c, bottom: c }
      break
    }
    case "sand": {
      const c = drawSand()
      faces = { top: c, side: c, bottom: c }
      break
    }
    case "leaves": {
      const c = drawLeaves()
      faces = { top: c, side: c, bottom: c }
      break
    }
    case "planks": {
      const c = drawPlanks()
      faces = { top: c, side: c, bottom: c }
      break
    }
    case "crafting_table": {
      faces = { top: drawCraftingTop(), side: drawCraftingSide(), bottom: drawPlanks() }
      break
    }
  }
  faceCache.set(type, faces)
  return faces
}

function toTexture(canvas: HTMLCanvasElement): THREE.Texture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createMaterial(type: BlockType, face: keyof FaceCanvases) {
  const faces = getFaces(type)
  return new THREE.MeshLambertMaterial({
    map: toTexture(faces[face]),
  })
}

// Per-face materials in BoxGeometry order: +x, -x, +y, -y, +z, -z
export function createBlockMaterial(type: BlockType): THREE.Material | THREE.Material[] {
  const { top, side, bottom } = getFaces(type)
  const sideMat = new THREE.MeshLambertMaterial({ map: toTexture(side) })
  const topMat = new THREE.MeshLambertMaterial({ map: toTexture(top) })
  const bottomMat =
    bottom === top ? topMat : new THREE.MeshLambertMaterial({ map: toTexture(bottom) })
  return [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat]
}

// ---------- pixel-art item sprites (16x16 grids) ----------

// palette keys used in the sprite maps below
const SPRITE_PALETTE: Record<string, string> = {
  s: "#7a5c35", // stick brown
  S: "#5c4429", // stick dark brown
  g: "#8f8f8f", // stone gray
  G: "#6a6a6a", // stone dark gray
  l: "#a5a5a5", // stone light gray
  r: "#d93838", // apple red
  R: "#991c1c", // dark apple red
  L: "#3e7a2e", // leaf green
}

function drawSprite(rows: string[]): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = 16
  canvas.height = 16
  const ctx = canvas.getContext("2d")!
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = SPRITE_PALETTE[row[x]]
      if (c) {
        ctx.fillStyle = c
        ctx.fillRect(x, y, 1, 1)
      }
    }
  })
  return canvas
}

const STICK_SPRITE = [
  "................",
  "................",
  "............Ss..",
  "...........Sss.",
  "..........sss..",
  ".........sss...",
  "........sss....",
  ".......sss.....",
  "......sss......",
  ".....sss.......",
  "....sss........",
  "...sss.........",
  "..ssS..........",
  "..sS...........",
  "................",
  "................",
]

const PICKAXE_SPRITE = [
  "................",
  "....gggllg......",
  "..gglGGGGglg....",
  ".gG......GGgl...",
  ".g........Ggg...",
  "...........Gg...",
  "........ss..G...",
  ".......sss......",
  "......sss.......",
  ".....sss........",
  "....sss.........",
  "...sss..........",
  "..sss...........",
  ".ssS............",
  ".sS.............",
  "................",
]

const AXE_SPRITE = [
  "................",
  "....glgg........",
  "...glGGgg.......",
  "...gG..Ggg......",
  "...gG..sGg......",
  "...ggGsssG......",
  "....GGsssG......",
  ".....sss.G......",
  "....sss.........",
  "...sss..........",
  "..sss...........",
  ".sss............",
  ".ssS............",
  ".sS.............",
  "................",
  "................",
]

const SHOVEL_SPRITE = [
  "................",
  ".....glg........",
  "....glGlg.......",
  "....gGGGg.......",
  "....ggGgg.......",
  ".....gGg........",
  ".....sss........",
  "....sss.........",
  "...sss..........",
  "...sss..........",
  "..sss...........",
  ".sss............",
  ".ssS............",
  ".sS.............",
  "................",
  "................",
]

const SWORD_SPRITE = [
  "................",
  "..........glg...",
  ".........glGg...",
  "........glGg....",
  ".......glGg.....",
  "......glGg......",
  ".....glGg.......",
  "....glGg........",
  "...sgGg.........",
  "..sssg..........",
  "..sss...........",
  ".sSss...........",
  ".sS.sS..........",
  "................",
  "................",
  "................",
]

const ITEM_SPRITES: Partial<Record<ItemType, string[]>> = {
  stick: STICK_SPRITE,
  stone_pickaxe: PICKAXE_SPRITE,
  stone_axe: AXE_SPRITE,
  stone_shovel: SHOVEL_SPRITE,
  stone_sword: SWORD_SPRITE,
  apple: [
    "................",
    ".......s........",
    "......sL........",
    ".....rrrR.......",
    "....rrrrrR......",
    "...rrrrrrrR.....",
    "...rrrrrrrR.....",
    "...rrrrrrrR.....",
    "...rrrrrrrR.....",
    "....rrrrrR......",
    ".....rrrR.......",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
}

const spriteCache = new Map<ItemType, HTMLCanvasElement>()

export function getItemSpriteCanvas(item: ItemType): HTMLCanvasElement | null {
  const rows = ITEM_SPRITES[item]
  if (!rows) return null
  const cached = spriteCache.get(item)
  if (cached) return cached
  const canvas = drawSprite(rows)
  spriteCache.set(item, canvas)
  return canvas
}

// icon for any item: isometric cube for blocks, upscaled sprite for tools/sticks
export function createItemIcon(item: ItemType): string {
  if (isBlockItem(item)) return createBlockIcon(item)
  const sprite = getItemSpriteCanvas(item)!
  const canvas = document.createElement("canvas")
  canvas.width = 96
  canvas.height = 96
  const ctx = canvas.getContext("2d")!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(sprite, 0, 0, 96, 96)
  return canvas.toDataURL()
}

// ---------- isometric 3D cube icon for the hotbar ----------

export function createBlockIcon(type: BlockType): string {
  const { top, side } = getFaces(type)
  const canvas = document.createElement("canvas")
  canvas.width = 96
  canvas.height = 96
  const ctx = canvas.getContext("2d")!
  ctx.imageSmoothingEnabled = false

  const s = 30
  const cx = 48
  const f = 14

  // top face (diamond)
  ctx.setTransform(1, 0.5, -1, 0.5, cx, f)
  ctx.drawImage(top, 0, 0, s, s)
  ctx.fillStyle = "rgba(255,255,255,0.14)"
  ctx.fillRect(0, 0, s, s)

  // left face
  ctx.setTransform(1, 0.5, 0, 1, cx - s, f + s / 2)
  ctx.drawImage(side, 0, 0, s, s)
  ctx.fillStyle = "rgba(0,0,0,0.25)"
  ctx.fillRect(0, 0, s, s)

  // right face
  ctx.setTransform(1, -0.5, 0, 1, cx, f + s)
  ctx.drawImage(side, 0, 0, s, s)
  ctx.fillStyle = "rgba(0,0,0,0.45)"
  ctx.fillRect(0, 0, s, s)

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  return canvas.toDataURL()
}
