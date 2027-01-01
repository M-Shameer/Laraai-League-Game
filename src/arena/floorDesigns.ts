// The patterns on the fighting floor, as small pieces of shader code. They are calculated
// for every pixel, so they stay sharp at any distance and need no pictures.
//
// A piece can use:
//   vec2 p             place on the floor in metres, 0 = the middle
//   float edge         metres to the nearest edge of the floor
//   float lengthways   metres along that edge
//   paint(colour, how much)
//   inside(distance)   1 inside a shape, 0 outside, with a soft edge
//   band(value, from, to)
//   starOf(points, place, size, depth)   distance to a star
// and the colours BAND, LINE and ACCENT from the arena's data.

export const BORDERS = {
  // A painted band with a row of diamonds, as on old houses.
  diamonds: `
    paint(BAND, band(edge, 0.0, 0.62));
    float diamond = abs(mod(lengthways, 0.5) - 0.25) + abs(edge - 0.31);
    paint(LINE, inside(diamond - 0.17));
    paint(ACCENT, inside(diamond - 0.115));
    paint(LINE, max(band(edge, 0.05, 0.085), band(edge, 0.56, 0.62)));`,

  // Inlaid marble: a chain of eight-pointed stars between two lines.
  stars: `
    paint(BAND, band(edge, 0.0, 0.7));
    vec2 link = vec2(mod(lengthways, 0.56) - 0.28, edge - 0.35);
    paint(LINE, inside(starOf(8.0, link, 0.2, 0.62)));
    paint(ACCENT, inside(starOf(8.0, link, 0.125, 0.62)));
    paint(LINE, inside(abs(mod(lengthways, 0.56)) + abs(edge - 0.35) - 0.05));
    paint(LINE, max(band(edge, 0.05, 0.1), band(edge, 0.6, 0.66)));`,

  // Two clean lines of dark stone.
  lines: `
    paint(BAND, band(edge, 0.12, 0.42));
    paint(LINE, band(edge, 0.5, 0.54));
    paint(ACCENT, inside(abs(mod(lengthways, 1.2) - 0.6) + abs(edge - 0.27) - 0.06));`,

  // A row of petals.
  petals: `
    paint(BAND, band(edge, 0.0, 0.56));
    vec2 petal = vec2(mod(lengthways, 0.44) - 0.22, edge - 0.12);
    float leaf = length(vec2(abs(petal.x) + 0.16, petal.y - 0.13)) - 0.3;
    paint(LINE, inside(leaf));
    paint(ACCENT, inside(leaf + 0.045));
    paint(LINE, max(band(edge, 0.04, 0.075), band(edge, 0.5, 0.55)));`,
};

export const CENTRES = {
  // A thin ring around an eight-pointed star.
  star8: `
    float star = starOf(8.0, p, 1.02, 0.76);
    paint(LINE, max(band(far, 1.36, 1.42), band(star, 0.0, 0.05)));
    paint(BAND * 1.7, inside(star + 0.06) * 0.42);`,

  // The five-pointed star that the Minar's own platform is built as.
  star5: `
    float star = starOf(5.0, vec2(p.x, -p.y), 1.16, 0.4);
    paint(BAND, inside(far - 1.47));
    paint(LINE, max(band(far, 1.3, 1.36), band(far, 1.43, 1.47)));
    paint(LINE, inside(star));`,

  // A Mughal rosette: sixteen rays, eight petals and a small star.
  rosette: `
    float rays = starOf(16.0, p, 1.5, 0.8);
    paint(LINE, max(band(far, 1.62, 1.7), band(rays, 0.0, 0.045)));
    float turn = atan(p.y, p.x);
    float petals = far - 0.95 * (0.62 + 0.38 * abs(cos(turn * 4.0)));
    paint(LINE, band(petals, -0.045, 0.0));
    paint(ACCENT, inside(petals + 0.06) * 0.7);
    paint(LINE, inside(starOf(8.0, p, 0.34, 0.6)));`,

  // Eight triangles, like the folded roof of a tent.
  tent: `
    vec2 q = abs(p); vec2 r = abs(vec2(p.x + p.y, p.x - p.y) * 0.7071);
    float octagon = max(max(q.x, q.y), max(r.x, r.y));
    paint(LINE, max(band(octagon, 1.34, 1.39), band(octagon, 0.5, 0.53)));
    float fold = min(min(q.x, q.y), min(r.x, r.y));
    paint(LINE, inside(fold - 0.012) * inside(octagon - 1.36) * step(0.52, octagon));
    paint(ACCENT, inside(octagon - 0.44));`,

  // Four large petals with four small ones between them, like the Pakistan Monument from above.
  flower: `
    float turn = atan(p.y, p.x);
    float large = far - 1.3 * sqrt(abs(cos(turn * 2.0)));
    float small = far - 0.74 * sqrt(abs(sin(turn * 2.0)));
    paint(LINE, band(far, 1.46, 1.52));
    paint(BAND, inside(small));
    paint(LINE, band(small, -0.03, 0.0));
    paint(BAND, inside(large));
    paint(LINE, band(large, -0.045, 0.0));
    paint(ACCENT, inside(starOf(5.0, p, 0.2, 0.4)));`,
};

export type BorderName = keyof typeof BORDERS;
export type CentreName = keyof typeof CENTRES;
