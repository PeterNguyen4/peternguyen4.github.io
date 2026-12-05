import Phaser from 'phaser'
import { AUDIO, TEXTURE } from './assets'
import { CARD_SWIPE, CARD_VIEW, CARD_WALLPAPER, type CardDef } from './config/card'
import { POPUP_DEPTH, POPUP_SFX_VOLUME } from './config/popup'
import { TOOLTIP_LIFT } from './config/toolbar'
import { addFoilCard, type FoilMode } from './effects/foilCard'
import { playClickSound, playHoverSound } from './effects/hover'
import { createTooltip } from './Tooltip'

const MODES: { mode: FoilMode; icon: string; label: string }[] = [
  { mode: 'silver', icon: TEXTURE.silver, label: 'Silver' },
  { mode: 'platinum', icon: TEXTURE.platinum, label: 'Platinum' },
]

function playSfx(scene: Phaser.Scene, key: string) {
  if (scene.cache.audio.exists(key)) scene.sound.play(key, { volume: POPUP_SFX_VOLUME })
}

function wallpaperTile(scene: Phaser.Scene, { wallpaper, color }: CardDef) {
  const key = `${wallpaper}-tile`
  if (scene.textures.exists(key)) return key
  const { cell } = CARD_WALLPAPER
  const canvas = scene.textures.createCanvas(key, cell * 2, cell * 2)
  if (!canvas) return wallpaper
  const icon = scene.textures.get(wallpaper).getSourceImage() as HTMLImageElement
  const inset = Math.floor((cell - icon.width) / 2)
  const ctx = canvas.getContext()
  ctx.fillStyle = color
  ctx.fillRect(0, 0, cell * 2, cell * 2)
  ctx.drawImage(icon, inset, inset)
  ctx.drawImage(icon, cell + inset, cell + inset)
  canvas.refresh()
  return key
}

export function showCard(scene: Phaser.Scene, cards: CardDef[], onClose?: () => void) {
  playSfx(scene, AUDIO.popupOpen)
  let mode: FoilMode = 'silver'
  let index = 0
  let swipeTimer: Phaser.Time.TimerEvent | undefined
  let view: Phaser.GameObjects.Container

  const turn = (step: number) => {
    const next = Phaser.Math.Clamp(index + step, 0, cards.length - 1)
    if (next === index) return
    index = next
    playClickSound(scene)
    rebuild()
  }
  const previous = () => turn(-1)
  const following = () => turn(1)

  const close = () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, rebuild)
    scene.input.keyboard?.off('keydown-ESC', close)
    scene.input.keyboard?.off('keydown-LEFT', previous)
    scene.input.keyboard?.off('keydown-RIGHT', following)
    swipeTimer?.remove()
    playSfx(scene, AUDIO.popupClose)
    view.destroy()
    onClose?.()
  }

  const build = () => {
    const { width: W, height: H } = scene.scale
    const { fillW, fillH, gap, buttonGap, closeGap, arrowGap, arrowHit, pressDepth } = CARD_VIEW
    const def = cards[index]
    const container = scene.add.container(0, 0).setDepth(POPUP_DEPTH)

    let backdropPressed = false
    const backdrop = scene.add
      .tileSprite(0, 0, W, H, wallpaperTile(scene, def))
      .setOrigin(0)
      .setInteractive()
      .on('pointerdown', () => (backdropPressed = true))
      .on('pointerup', () => {
        if (backdropPressed) close()
      })

    const tooltip = createTooltip(scene)
    const slotSize = scene.textures.getFrame(TEXTURE.toolItem).width
    const art = scene.textures.getFrame(def.art)
    const fit = Math.min((W * fillW) / art.width, (H * fillH) / art.height)
    const scale = fit < 1 ? fit : Math.floor(fit)
    const cardW = Math.round(art.width * scale)
    const cardH = Math.round(art.height * scale)
    const centerX = Math.round(W / 2)
    const top = Math.round((H - cardH - gap - slotSize) / 2)

    const foil = addFoilCard(scene, centerX, top + Math.round(cardH / 2), def, scale, () => mode)

    const rowY = top + cardH + gap + slotSize / 2
    const rowLeft = Math.round(centerX - (MODES.length * (slotSize + buttonGap) - buttonGap) / 2)
    const buttons = MODES.map((option, i) => {
      const x = rowLeft + i * (slotSize + buttonGap) + slotSize / 2
      const slot = scene.add.image(x, rowY, TEXTURE.toolItem).setInteractive({ useHandCursor: true })
      const icon = scene.add.image(x, rowY, option.icon)
      const press = (depth: number) => {
        slot.setY(rowY + depth)
        icon.setY(rowY + depth)
      }
      slot
        .on('pointerover', () => {
          playHoverSound(scene)
          tooltip.show(option.label, x, rowY - slotSize / 2 - TOOLTIP_LIFT, false, true)
        })
        .on('pointerout', () => {
          press(0)
          tooltip.hide()
        })
        .on('pointerdown', () => press(pressDepth))
        .on('pointerup', () => {
          press(0)
          playClickSound(scene)
          if (mode === option.mode) return
          mode = option.mode
          highlight()
          swipeTimer?.remove()
          swipeTimer = scene.time.delayedCall(CARD_SWIPE.delayMs, () => {
            foil.swipe()
            swipeTimer = scene.time.delayedCall(CARD_SWIPE.soundLagMs, () => playSfx(scene, AUDIO.card))
          })
        })
      return { slot, icon }
    })
    const highlight = () =>
      buttons.forEach(({ slot }, i) => slot.setTexture(MODES[i].mode === mode ? TEXTURE.toolItemFocus : TEXTURE.toolItem))
    highlight()

    const exit = scene.add
      .image(centerX + Math.round(cardW / 2) + closeGap, top, TEXTURE.closeButton)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        exit.setTexture(TEXTURE.closeButtonHover)
        playHoverSound(scene)
      })
      .on('pointerout', () => exit.setTexture(TEXTURE.closeButton))
      .on('pointerdown', () => exit.setTexture(TEXTURE.closeButtonClick))
      .on('pointerup', close)

    const cardY = top + Math.round(cardH / 2)
    const arrows = [-1, 1]
      .filter((step) => cards[index + step])
      .map((step) => {
        const x = centerX + step * (Math.round(cardW / 2) + arrowGap)
        const arrow = scene.add.image(x, cardY, TEXTURE.cardArrow).setFlipX(step < 0)
        const hit = scene.add
          .zone(x, cardY, arrowHit, arrowHit)
          .setInteractive({ useHandCursor: true })
          .on('pointerover', () => {
            arrow.setX(x + step)
            playHoverSound(scene)
          })
          .on('pointerout', () => arrow.setPosition(x, cardY))
          .on('pointerdown', () => arrow.setY(cardY + pressDepth))
          .on('pointerup', () => turn(step))
        return [arrow, hit]
      })

    container.add([backdrop, foil.card, ...buttons.flatMap(({ slot, icon }) => [slot, icon]), ...arrows.flat(), exit, tooltip.root])
    return container
  }

  const rebuild = () => {
    swipeTimer?.remove()
    view.destroy()
    view = build()
  }

  view = build()
  scene.scale.on(Phaser.Scale.Events.RESIZE, rebuild)
  scene.input.keyboard?.on('keydown-ESC', close)
  scene.input.keyboard?.on('keydown-LEFT', previous)
  scene.input.keyboard?.on('keydown-RIGHT', following)
}
