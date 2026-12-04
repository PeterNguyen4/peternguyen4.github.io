import Phaser from 'phaser'
import { AUDIO } from '../assets'
import {
  BAND_MIX,
  BAND_WIDTH,
  FILL_MIX,
  HOVER_BAND,
  HOVER_FILL,
  HOVER_OUTLINE,
  HOVER_SFX_COOLDOWN_MS,
  HOVER_SFX_VOLUME,
  CLICK_DETUNE_CENTS,
  HOVER_SUFFIX,
  OUTLINE_LUMA,
} from '../config/hover'

let lastHoverSfx = 0
const canHover = typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover)').matches

export function playHoverSound(scene: Phaser.Scene) {
  if (!canHover) return
  const now = scene.time.now
  if (now - lastHoverSfx < HOVER_SFX_COOLDOWN_MS || !scene.cache.audio.exists(AUDIO.hover)) return
  lastHoverSfx = now
  scene.sound.play(AUDIO.hover, { volume: HOVER_SFX_VOLUME })
}

export function playClickSound(scene: Phaser.Scene) {
  if (scene.cache.audio.exists(AUDIO.click)) scene.sound.play(AUDIO.click, { volume: HOVER_SFX_VOLUME, detune: CLICK_DETUNE_CENTS })
}

export function makeHoverable(scene: Phaser.Scene, image: Phaser.GameObjects.Image, textureKey: string, outlineDepth = Infinity) {
  const hoverKey = `${textureKey}${HOVER_SUFFIX}`
  const mask = buildHoverTexture(scene, textureKey, hoverKey, outlineDepth)
  const { width, height } = image
  image.setInteractive(
    new Phaser.Geom.Rectangle(0, 0, width, height),
    (_area: Phaser.Geom.Rectangle, x: number, y: number) =>
      x >= 0 && y >= 0 && x < width && y < height && mask[(y | 0) * width + (x | 0)] === 1,
  )
  image.input!.cursor = 'pointer'
  if (!canHover) return
  image.on('pointerover', () => {
    image.setTexture(hoverKey)
    playHoverSound(scene)
  })
  image.on('pointerout', () => image.setTexture(textureKey))
}

export function makeHoverableSprite(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Sprite,
  textureKey: string,
  frameWidth: number,
  frameHeight: number,
  isDisabled: () => boolean = () => false,
) {
  const hoverKey = `${textureKey}${HOVER_SUFFIX}`
  const mask = buildHoverTexture(scene, textureKey, hoverKey)
  const sheetWidth = scene.textures.get(textureKey).getSourceImage().width
  const frames = Math.floor(sheetWidth / frameWidth)
  const hoverTexture = scene.textures.get(hoverKey)
  for (let i = 0; i < frames; i++) hoverTexture.add(i, 0, i * frameWidth, 0, frameWidth, frameHeight)

  const frameIndex = () => Number(sprite.frame.name)
  let over = false
  const showHover = () => over && !isDisabled()
  sprite.setInteractive(
    new Phaser.Geom.Rectangle(0, 0, frameWidth, frameHeight),
    (_area: Phaser.Geom.Rectangle, x: number, y: number) =>
      x >= 0 &&
      y >= 0 &&
      x < frameWidth &&
      y < frameHeight &&
      mask[(y | 0) * sheetWidth + frameIndex() * frameWidth + (x | 0)] === 1,
  )
  sprite.input!.cursor = 'pointer'
  if (!canHover) return
  sprite.on('pointerover', () => {
    over = true
    if (isDisabled()) return
    sprite.setTexture(hoverKey, frameIndex())
    playHoverSound(scene)
  })
  sprite.on('pointerout', () => {
    over = false
    sprite.setTexture(textureKey, frameIndex())
  })
  sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, (_anim: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame) => {
    sprite.setTexture(showHover() ? hoverKey : textureKey, frame.textureFrame)
  })
}

function buildHoverTexture(scene: Phaser.Scene, textureKey: string, hoverKey: string, outlineDepth = Infinity) {
  const src = scene.textures.get(textureKey).getSourceImage() as HTMLImageElement
  const mask = new Uint8Array(src.width * src.height)
  const canvas = scene.textures.createCanvas(hoverKey, src.width, src.height)
  if (!canvas) return mask
  const ctx = canvas.getContext()
  ctx.drawImage(src, 0, 0)
  const image = ctx.getImageData(0, 0, src.width, src.height)
  const px = image.data
  const { width: w, height: h } = src
  const isOutline = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    if (px[i * 4 + 3] === 0) continue
    mask[i] = 1
    if ((px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 3 < OUTLINE_LUMA) isOutline[i] = 1
  }
  const nearEdge = (x: number, y: number) => {
    for (let dy = -outlineDepth; dy <= outlineDepth; dy++) {
      for (let dx = -outlineDepth; dx <= outlineDepth; dx++) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || !mask[ny * w + nx]) return true
      }
    }
    return false
  }
  if (Number.isFinite(outlineDepth)) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (isOutline[y * w + x] && !nearEdge(x, y)) isOutline[y * w + x] = 0
      }
    }
  }
  const nearOutline = (x: number, y: number) => {
    for (let dy = -BAND_WIDTH; dy <= BAND_WIDTH; dy++) {
      for (let dx = -BAND_WIDTH; dx <= BAND_WIDTH; dx++) {
        const nx = x + dx
        const ny = y + dy
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && isOutline[ny * w + nx]) return true
      }
    }
    return false
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const m = y * w + x
      if (!mask[m]) continue
      const i = m * 4
      if (isOutline[m]) {
        for (let c = 0; c < 3; c++) px[i + c] = HOVER_OUTLINE[c]
      } else if (nearOutline(x, y)) {
        for (let c = 0; c < 3; c++) px[i + c] += (HOVER_BAND[c] - px[i + c]) * BAND_MIX
      } else {
        for (let c = 0; c < 3; c++) px[i + c] += (HOVER_FILL[c] - px[i + c]) * FILL_MIX
      }
    }
  }
  ctx.putImageData(image, 0, 0)
  canvas.refresh()
  return mask
}
