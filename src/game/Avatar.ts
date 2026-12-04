import Phaser from 'phaser'
import { TEXTURE } from './assets'
import { AVATAR } from './config/card'
import { playClickSound, playHoverSound } from './effects/hover'

const FRAME = { rest: 0, hover: 1 }

export function addAvatarButton(scene: Phaser.Scene, onClick: () => void) {
  const avatar = scene.add.sprite(0, 0, TEXTURE.avatar, FRAME.rest).setDepth(AVATAR.depth)
  const radius = avatar.width / 2
  let restY = 0
  let pressed = false
  const rest = () => {
    pressed = false
    avatar.setFrame(FRAME.rest).setY(restY)
  }
  avatar
    .setInteractive(new Phaser.Geom.Circle(radius, radius, radius), Phaser.Geom.Circle.Contains)
    .on('pointerover', () => {
      avatar.setFrame(FRAME.hover)
      playHoverSound(scene)
    })
    .on('pointerout', rest)
    .on('pointerdown', () => {
      pressed = true
      avatar.setY(restY + AVATAR.pressDepth)
    })
    .on('pointerup', () => {
      if (!pressed) return
      rest()
      playClickSound(scene)
      onClick()
    })
  avatar.input!.cursor = 'pointer'
  return {
    setVisible: (visible: boolean) => avatar.setVisible(visible),
    place(width: number) {
      restY = AVATAR.margin + radius
      avatar.setPosition(width - AVATAR.margin - radius, restY)
    },
  }
}
