import { TEXTURE } from '../assets'

export interface CardDef {
  art: string
  background: string
  shadow: number
}

export const CARDS = {
  peter: { art: TEXTURE.peterCard, background: TEXTURE.peterCardBg, shadow: 0x1f120b },
  cat: { art: TEXTURE.catCard, background: TEXTURE.catCardBg, shadow: 0x132024 },
} satisfies Record<string, CardDef>

export const CARD_MAX_TURN_DEG = 17
export const CARD_MAX_TIP_DEG = 14
export const CARD_QUAD_PAD = 1.35
export const CARD_EASE_MS = 40
export const CARD_STRIPE = { slope: 1, travelX: 1, travelY: 0.7, offscreen: 1.5, exitEaseMs: 110 }
export const CARD_LIFT = { rise: 2, restShadow: { x: 2, y: 2 }, liftedShadow: { x: 7, y: 5 }, easeMs: 70 }

export const CARD_VIEW = { fillW: 0.6, fillH: 0.55, gap: 10, buttonGap: 4, closeGap: 8, arrowGap: 18, arrowHit: 24, pressDepth: 1 }
export const CARD_SWIPE = { delayMs: 180, durationMs: 420, soundLagMs: 100 }

export const AVATAR = { margin: 8, depth: 5.5, pressDepth: 1 } as const
