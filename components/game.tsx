"use client"

import { useState } from "react"
import { Canvas } from "@react-three/fiber"
import { PointerLockControls, Sky } from "@react-three/drei"
import { World } from "./world"
import { Player } from "./player"
import { Hand } from "./hand"
import { CrackOverlay } from "./crack-overlay"
import { Drops } from "./drops"
import { Crafting } from "./crafting"
import { Hud } from "./hud"

export function Game() {
  const [locked, setLocked] = useState(false)

  return (
    <div className="relative h-screen w-full select-none">
      <Canvas
        camera={{ fov: 75, near: 0.1, far: 300 }}
        shadows
        gl={{ antialias: false }}
      >
        <color attach="background" args={["#87ceeb"]} />
        <fog attach="fog" args={["#87ceeb", 30, 75]} />
        <Sky sunPosition={[100, 80, 20]} />
        <ambientLight intensity={0.8} />
        <directionalLight
          position={[60, 100, 40]}
          intensity={1.2}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-40}
          shadow-camera-right={40}
          shadow-camera-top={40}
          shadow-camera-bottom={-40}
        />
        <World />
        <Player />
        <Hand />
        <CrackOverlay />
        <Drops />
        <PointerLockControls
          onLock={() => setLocked(true)}
          onUnlock={() => setLocked(false)}
        />
      </Canvas>
      <Hud locked={locked} />
      <Crafting />
    </div>
  )
}
