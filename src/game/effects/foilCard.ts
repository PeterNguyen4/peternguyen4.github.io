import Phaser from 'phaser'
import { CARD_EASE_MS, CARD_LIFT, CARD_QUAD_PAD, CARD_STRIPE, CARD_SWIPE, CARD_TILT, type CardDef } from '../config/card'

export type FoilMode = 'silver' | 'platinum'

const FRAG = `
precision highp float;
uniform sampler2D uCard;
uniform vec2 uQuad;
uniform vec2 uSize;
uniform vec2 uTilt;
uniform float uStripe;
uniform float uSlope;
uniform float uRise;
uniform float uSlide;
uniform float uPlatinum;
uniform vec2 uShadowOffset;
uniform vec3 uShadowColor;
uniform float uShadowAlpha;
varying vec2 outTexCoord;

float bayer2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(a * 0.5) * 0.25 + bayer2(a); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = smoothstep(0.0, 1.0, fract(p));
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float wobble(float row, float seed) {
  float drift = (noise(vec2(row / 10.0 + seed, uStripe * 6.0 + seed)) - 0.5) * 2.0;
  float pick = hash(vec2(floor(row / 2.0) + seed, floor(uStripe * 10.0)));
  float notch = step(0.78, pick) - step(pick, 0.22);
  float fray = step(0.85, hash(vec2(row + seed, floor(uStripe * 10.0) + 3.0)));
  return (drift + notch + fray) / uSize.x;
}

float grain(vec2 texel) {
  vec2 block = floor(texel / 2.0);
  float kind = hash(block + 7.0);
  if (kind > 0.05) return bayer4(texel) + 0.03;
  return hash(block);
}

vec3 platinumColor(float q) {
  if (q < -0.55) return vec3(0.95, 0.71, 0.24);
  if (q < -0.15) return vec3(1.0, 0.91, 0.54);
  if (q < 0.3) return vec3(1.0, 0.98, 0.9);
  if (q < 0.65) return vec3(0.56, 0.91, 0.88);
  return vec3(0.29, 0.62, 0.88);
}

vec2 cardUv(vec2 p) {
  float cy = cos(uTilt.x), sy = sin(uTilt.x);
  float cp = cos(uTilt.y), sp = sin(uTilt.y);
  vec3 u = vec3(cy, 0.0, -sy);
  vec3 v = vec3(sy * sp, cp, cy * sp);
  vec3 n = cross(u, v);

  float dist = uSize.y * 3.0;
  vec3 eye = vec3(0.0, 0.0, -dist);
  vec3 dir = vec3(p, dist);
  vec3 hit = eye + dir * (dist * n.z / dot(dir, n));
  return vec2(dot(hit, u), dot(hit, v)) / uSize + 0.5;
}

vec4 sampleCard(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  return texture2D(uCard, vec2(uv.x, 1.0 - uv.y));
}

void main() {
  vec2 p = (vec2(outTexCoord.x, 1.0 - outTexCoord.y) - 0.5) * uQuad;
  vec2 uv = cardUv(p + vec2(-uSlide, uRise));
  vec4 col = sampleCard(uv);

  vec2 texel = floor(uv * uSize);
  vec2 snapped = (texel + 0.5) / uSize;
  float d = snapped.x + snapped.y * uSlope - uStripe;
  float halfWidth = (uPlatinum < 0.5 ? 0.15 : 0.25) + wobble(texel.y, d < 0.0 ? 11.0 : 47.0);
  float q = d / halfWidth;

  if (col.a > 0.5 && abs(q) < 1.0) {
    if (uPlatinum < 0.5) {
      col = vec4(1.0, 0.98, 0.94, 1.0);
    } else {
      float clump = 0.75 + 0.5 * noise(texel / 9.0);
      if (grain(texel) < (0.84 - abs(q) * 0.64) * clump) col = vec4(platinumColor(q + (hash(floor(texel / 2.0)) - 0.5) * 0.15), 1.0);
    }
  }

  if (col.a < 0.5 && sampleCard(cardUv(p - uShadowOffset)).a > 0.5) col = vec4(uShadowColor * uShadowAlpha, uShadowAlpha);

  gl_FragColor = col;
}
`

export function addFoilCard(scene: Phaser.Scene, x: number, y: number, def: CardDef, scale: number, getMode: () => FoilMode) {
  const key = def.art
  if (scene.sys.game.renderer.type !== Phaser.WEBGL) {
    return { card: scene.add.image(x, y, key).setScale(scale).setInteractive({ useHandCursor: true }), swipe: () => {} }
  }

  const { width, height } = scene.textures.getFrame(key)
  const quadW = Math.ceil(width * CARD_QUAD_PAD)
  const quadH = Math.ceil(height * CARD_QUAD_PAD)
  const { turnDeg, turnGain, tipDeg, tipGain, slide } = CARD_TILT
  const maxTurn = Phaser.Math.DegToRad(turnDeg)
  const maxTip = Phaser.Math.DegToRad(tipDeg)
  const tilt = { x: 0, y: 0 }
  const target = { x: 0, y: 0 }
  const { perTurnDeg, perTipDeg, offscreen, exitEaseMs } = CARD_STRIPE
  const slope = (CARD_STRIPE.slope * height) / width
  const middle = (1 + slope) / 2
  const offLow = middle - offscreen
  const offHigh = middle + offscreen
  const stripe = { value: offHigh, target: offHigh }
  const shadow = Phaser.Display.Color.IntegerToColor(def.shadow)
  const { rise, restShadow, liftedShadow, shadowAlpha } = CARD_LIFT
  let lift = 0
  let hovering = false
  let swiped: number | null = null

  const card = scene.add.shader(
    {
      name: 'FoilCard',
      fragmentSource: FRAG,
      setupUniforms: (set: (name: string, value: unknown) => void) => {
        set('uCard', 0)
        set('uQuad', [quadW, quadH])
        set('uSize', [width, height])
        set('uTilt', [tilt.x, tilt.y])
        set('uStripe', stripe.value)
        set('uSlope', slope)
        set('uRise', lift * rise)
        set('uSlide', (tilt.x / maxTurn) * slide)
        set('uPlatinum', getMode() === 'platinum' ? 1 : 0)
        set('uShadowOffset', [
          Phaser.Math.Linear(restShadow.x, liftedShadow.x, lift),
          Phaser.Math.Linear(restShadow.y, liftedShadow.y, lift),
        ])
        set('uShadowColor', [shadow.redGL, shadow.greenGL, shadow.blueGL])
        set('uShadowAlpha', shadowAlpha)
      },
    },
    x,
    y,
    quadW,
    quadH,
    [key],
  )

  const lean = (_pointer: Phaser.Input.Pointer, localX: number, localY: number) => {
    const nx = Phaser.Math.Clamp((localX - quadW / 2) / (width / 2), -1, 1)
    const ny = Phaser.Math.Clamp((localY - quadH / 2) / (height / 2), -1, 1)
    target.x = -Math.tanh(nx * turnGain) * maxTurn
    target.y = Math.tanh(ny * tipGain) * maxTip
    const shift = Phaser.Math.RadToDeg(target.x) * perTurnDeg - Phaser.Math.RadToDeg(target.y) * perTipDeg
    stripe.target = middle + shift * (1 + slope)
    if (!hovering && (stripe.value <= offLow + 0.1 || stripe.value >= offHigh - 0.1)) {
      stripe.value = stripe.target < middle ? offLow : offHigh
    }
    hovering = true
    swiped = null
  }
  const rest = () => {
    hovering = false
    target.x = 0
    target.y = 0
    stripe.target = stripe.target < middle ? offLow : offHigh
  }
  card
    .setScale(scale)
    .setInteractive({
      hitArea: new Phaser.Geom.Rectangle((quadW - width) / 2, (quadH - height) / 2, width, height),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    })
    .on('pointermove', lean)
    .on('pointerdown', lean)
    .on('pointerout', rest)
    .on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.wasTouch) rest()
    })

  const update = (_time: number, delta: number) => {
    const k = 1 - Math.exp(-delta / CARD_EASE_MS)
    tilt.x += (target.x - tilt.x) * k
    tilt.y += (target.y - tilt.y) * k
    lift += ((hovering ? 1 : 0) - lift) * (1 - Math.exp(-delta / CARD_LIFT.easeMs))
    if (swiped === null) {
      stripe.value += (stripe.target - stripe.value) * (1 - Math.exp(-delta / (hovering ? CARD_EASE_MS : exitEaseMs)))
      return
    }
    swiped += delta
    const progress = Math.min(swiped / CARD_SWIPE.durationMs, 1)
    stripe.value = Phaser.Math.Linear(offLow, offHigh, Phaser.Math.Easing.Sine.InOut(progress))
    if (progress === 1) swiped = null
  }
  scene.events.on(Phaser.Scenes.Events.UPDATE, update)
  card.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update))

  const swipe = () => {
    if (hovering) return
    swiped = 0
    stripe.value = offLow
    stripe.target = offHigh
  }

  return { card, swipe }
}
