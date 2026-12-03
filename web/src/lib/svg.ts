/** Pointer position in the coordinate system of an SVG's viewBox. */
export function svgPoint(svg: SVGSVGElement, event: { clientX: number; clientY: number }): [number, number] {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
  return [point.x, point.y];
}
