import { TEXTURE } from '../assets'

export interface CardDef {
  art: string
  wallpaper: string
  color: string
  shadow: number
}

export const CARDS = {
  peter: { art: TEXTURE.peterCard, wallpaper: TEXTURE.riceWallpaper, color: '#4c3122', shadow: 0x371f12 },
  cat: { art: TEXTURE.catCard, wallpaper: TEXTURE.tunaWallpaper, color: '#31474c', shadow: 0x1d3358 },
} satisfies Record<string, CardDef>

export const CARD_WALLPAPER = { cell: 48 }

export const CARD_TILT = { turnDeg: 21, turnGain: 1, tipDeg: 19, tipGain: 3, slide: 1.5 }
export const CARD_QUAD_PAD = 1.35
export const CARD_EASE_MS = 40
export const CARD_STRIPE = { slope: 1, perTurnDeg: 0.031, perTipDeg: 0.016, offscreen: 1.5, exitEaseMs: 110 }
export const CARD_LIFT = { rise: 2, restShadow: { x: 2, y: 2 }, liftedShadow: { x: 7, y: 5 }, easeMs: 70 }

export const CARD_VIEW = { fillW: 0.6, fillH: 0.55, gap: 10, buttonGap: 4, closeGap: 8, arrowGap: 18, arrowHit: 24, pressDepth: 1 }
export const CARD_SWIPE = { delayMs: 180, durationMs: 420, soundLagMs: 100 }

export const AVATAR = { margin: 8, depth: 5.5, pressDepth: 1 } as const
