// An eight-pointed star, as in the tile patterns of old mosques. size: 100 x 100.
const POINTS = Array.from({ length: 16 }, (_, i) => {
  const far = i % 2 === 0 ? 48 : 36.8;
  const angle = (i * Math.PI) / 8;
  return `${(50 + Math.sin(angle) * far).toFixed(1)},${(50 - Math.cos(angle) * far).toFixed(1)}`;
}).join(" ");

export function makeStar(attributes = ""): SVGSVGElement {
  const holder = document.createElement("div");
  holder.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${POINTS}" ${attributes} /></svg>`;
  return holder.firstElementChild as SVGSVGElement;
}
