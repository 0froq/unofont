/** A closed contour in font units as `[x, y]` point pairs. */
export type ContourPoint = [number, number]

/** Rectangle contour with the given lower-left origin and size. */
export function rect(x: number, y: number, width: number, height: number): ContourPoint[] {
  return [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ]
}

/** Rounded rectangle contour with circular corners approximated by `segments` steps. */
export function roundedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  segments = 5,
): ContourPoint[] {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  const points: ContourPoint[] = []
  const corners: Array<[number, number, number]> = [
    [x + width - r, y + r, -Math.PI / 2],
    [x + width - r, y + height - r, 0],
    [x + r, y + height - r, Math.PI / 2],
    [x + r, y + r, Math.PI],
  ]
  const steps = Math.max(1, Math.floor(segments))
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= steps; i++) {
      const angle = start + (Math.PI / 2) * (i / steps)
      points.push([
        Math.round(cx + r * Math.cos(angle)),
        Math.round(cy + r * Math.sin(angle)),
      ])
    }
  }
  return points
}

/** Circle contour approximated by `segments` steps. */
export function circle(
  cx: number,
  cy: number,
  radius: number,
  segments = 24,
): ContourPoint[] {
  const steps = Math.max(3, Math.floor(segments))
  return Array.from({ length: steps }, (_, index) => {
    const angle = (Math.PI * 2 * index) / steps
    return [
      Math.round(cx + radius * Math.cos(angle)),
      Math.round(cy + radius * Math.sin(angle)),
    ] as ContourPoint
  })
}
