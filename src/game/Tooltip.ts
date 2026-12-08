import Phaser from 'phaser'
import { TEXTURE } from './assets'
import {
  TOOLTIP_ARROW,
  TOOLTIP_CAP,
  TOOLTIP_GAP,
  TOOLTIP_HOP_MS,
  TOOLTIP_LINE,
  TOOLTIP_PAD,
  TOOLTIP_PANEL,
  TOOLTIP_TEXT_COLOR,
  TOOLTIP_TEXT_Y,
} from './config/toolbar'
import { canHover } from './effects/pointer'
import { addText, inkWidth } from './Text'

export function createTooltip(scene: Phaser.Scene) {
  const panel = scene.add
    .nineslice(0, 0, TEXTURE.tooltip, undefined, 32, 32, TOOLTIP_CAP, TOOLTIP_CAP)
    .setOrigin(0)
  const vertical = scene.textures.get(TEXTURE.tooltipVertical)
  vertical.add('vl', 0, 0, 0, 16, 32)
  vertical.add('vr', 0, 16, 0, 16, 32)
  const halves = ['vl', 'vr'].map((frame) =>
    scene.add.nineslice(0, 0, TEXTURE.tooltipVertical, frame, 16, 32, frame === 'vl' ? 12 : 1, frame === 'vl' ? 2 : 12, 12, 12).setOrigin(0),
  )
  const text = addText(scene, 0, 0, '', { color: TOOLTIP_TEXT_COLOR }).setOrigin(0.5)
  const line = scene.add.rectangle(0, 0, 1, 1, TOOLTIP_LINE.color).setOrigin(0)
  const arrow = scene.add.image(0, 0, TEXTURE.arrow).setOrigin(0, 0.5)
  const root = scene.add.container(0, 0, [panel, ...halves, text, line, arrow]).setVisible(false)

  let hop: Phaser.Time.TimerEvent[] = []
  const clearHop = () => {
    hop.forEach((timer) => timer.remove())
    hop = []
  }
  root.once(Phaser.GameObjects.Events.DESTROY, clearHop)

  const show = (label: string, edgeX: number, y: number, hasArrow: boolean, centered = false) => {
    if (!canHover()) return
    text.setText(label)
    const fullW = text.width
    const labelW = inkWidth(label)
    const arrowW = hasArrow ? TOOLTIP_ARROW.gap + TOOLTIP_ARROW.size : 0
    const panelW = Math.max(TOOLTIP_PANEL.minWidth, Math.ceil(labelW + arrowW) + 2 * TOOLTIP_PAD)
    const groupLeft = (panelW - labelW - arrowW) / 2

    const fullPanelW = panelW + 2 * TOOLTIP_PANEL.left
    panel
      .setSize(fullPanelW, 32)
      .setPosition(-TOOLTIP_PANEL.left, -TOOLTIP_PANEL.centerY)
      .setVisible(!centered)
    const leftW = Math.ceil(fullPanelW / 2) + 1
    halves[0]
      .setSize(leftW, 32)
      .setPosition(-TOOLTIP_PANEL.left, -TOOLTIP_PANEL.centerY)
      .setVisible(centered)
    halves[1]
      .setSize(fullPanelW - leftW, 32)
      .setPosition(-TOOLTIP_PANEL.left + leftW, -TOOLTIP_PANEL.centerY)
      .setVisible(centered)
    text.setPosition(groupLeft + fullW / 2, TOOLTIP_TEXT_Y)
    line.setSize(labelW, 1).setPosition(groupLeft, TOOLTIP_LINE.y)
    arrow
      .setVisible(hasArrow)
      .setPosition(groupLeft + labelW + TOOLTIP_ARROW.gap, TOOLTIP_TEXT_Y + TOOLTIP_ARROW.y)

    clearHop()
    const x = centered
      ? Phaser.Math.Clamp(Math.round(edgeX - panelW / 2), TOOLTIP_PANEL.left, scene.scale.width - panelW - TOOLTIP_PANEL.left)
      : edgeX + TOOLTIP_GAP
    root.setPosition(x, y).setVisible(true)
    hop = [
      scene.time.delayedCall(TOOLTIP_HOP_MS, () => root.setY(y - 1)),
      scene.time.delayedCall(TOOLTIP_HOP_MS * 2, () => root.setY(y)),
    ]
  }

  const hide = () => {
    clearHop()
    root.setVisible(false)
  }

  return { root, show, hide }
}
