// Pure 2D geometry helpers shared by vision, collision, patrol and the renderer.

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function dist2(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function normAngle(a) {
  const twoPi = Math.PI * 2;
  return ((a % twoPi) + twoPi) % twoPi;
}

export function angleDiff(a, b) {
  let d = normAngle(a - b);
  if (d > Math.PI) d -= Math.PI * 2;
  return d;
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function turnToward(current, target, maxStep) {
  const diff = angleDiff(target, current);
  if (Math.abs(diff) <= maxStep) return normAngle(target);
  return normAngle(current + Math.sign(diff) * maxStep);
}

export function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function pointInCircle(px, py, cx, cy, radius) {
  return dist2(px, py, cx, cy) <= radius * radius;
}

export function circleRectOverlap(cx, cy, radius, r) {
  const nx = Math.max(r.x, Math.min(cx, r.x + r.w));
  const ny = Math.max(r.y, Math.min(cy, r.y + r.h));
  return dist2(cx, cy, nx, ny) < radius * radius;
}

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function rectCenter(r) {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

// Ray (origin + t * dir, dir unit) against an axis-aligned rectangle.
// Returns the near hit distance in [0, maxDist], or null when the ray misses.
export function rayRectHit(ox, oy, dx, dy, r, maxDist = Infinity) {
  let tmin = 0;
  let tmax = maxDist;
  if (Math.abs(dx) < 1e-9) {
    if (ox < r.x || ox > r.x + r.w) return null;
  } else {
    let t1 = (r.x - ox) / dx;
    let t2 = (r.x + r.w - ox) / dx;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (Math.abs(dy) < 1e-9) {
    if (oy < r.y || oy > r.y + r.h) return null;
  } else {
    let t1 = (r.y - oy) / dy;
    let t2 = (r.y + r.h - oy) / dy;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

// Ray against a circle; returns nearest non-negative distance or null.
export function rayCircleHit(ox, oy, dx, dy, cx, cy, radius, maxDist = Infinity) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (-b - root) / 2;
  const t2 = (-b + root) / 2;
  if (t1 >= 0 && t1 <= maxDist) return t1;
  if (t2 >= 0 && t2 <= maxDist) return t2;
  return null;
}

// Ray against a line segment a-b; returns t in [0, maxDist] or null.
export function raySegmentHit(ox, oy, dx, dy, ax, ay, bx, by, maxDist = Infinity) {
  const sx = bx - ax;
  const sy = by - ay;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-9) return null;
  const qx = ax - ox;
  const qy = ay - oy;
  const t = (qx * sy - qy * sx) / denom;
  const u = (qx * dy - qy * dx) / denom;
  if (t >= 0 && t <= maxDist && u >= 0 && u <= 1) return t;
  return null;
}

export function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  if (len2 < 1e-9) return { x: ax, y: ay, t: 0 };
  let t = ((px - ax) * abx + (py - ay) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + abx * t, y: ay + aby * t, t };
}

export function segmentIntersectsRect(ax, ay, bx, by, r) {
  if (pointInRect(ax, ay, r) || pointInRect(bx, by, r)) return true;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) return false;
  const ux = dx / len;
  const uy = dy / len;
  const hit = rayRectHit(ax, ay, ux, uy, r, len);
  return hit !== null;
}

export function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const c = closestPointOnSegment(px, py, ax, ay, bx, by);
  return dist(px, py, c.x, c.y);
}

export function rectAround(x, y, w, h) {
  return { x: x - w / 2, y: y - h / 2, w, h };
}

export function clampToRange(ox, oy, tx, ty, maxRange) {
  const d = dist(ox, oy, tx, ty);
  if (d <= maxRange || d < 1e-6) return { x: tx, y: ty };
  const k = maxRange / d;
  return { x: ox + (tx - ox) * k, y: oy + (ty - oy) * k };
}
