"use client"

import { useState, useEffect } from "react"
import * as THREE from "three"

const cache = new Map<string, THREE.Texture>()

export function useTextureLoader(url: string): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(() => cache.get(url) ?? null)

  useEffect(() => {
    if (cache.has(url)) {
      setTexture(cache.get(url)!)
      return
    }
    const loader = new THREE.TextureLoader()
    loader.load(url, (tex) => {
      tex.magFilter = THREE.NearestFilter
      tex.minFilter = THREE.NearestFilter
      tex.colorSpace = THREE.SRGBColorSpace
      cache.set(url, tex)
      setTexture(tex)
    })
  }, [url])

  return texture
}
