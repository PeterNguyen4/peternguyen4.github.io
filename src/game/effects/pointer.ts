let hover = window.matchMedia?.('(hover: hover)').matches ?? false

const track = (event: PointerEvent) => {
  hover = event.pointerType !== 'touch'
}

for (const type of ['pointerover', 'pointermove', 'pointerdown'] as const) window.addEventListener(type, track, true)

export const canHover = () => hover
