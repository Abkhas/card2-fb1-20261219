// Learnable patrol loops: waypoint movement, pauses, next-facing forecasts and timer chips.

import { directionName } from './config.js';
import { angleTo, dist, turnToward } from './geometry.js';
import { wardenKind } from './wardens.js';
import { alarmSpeedMultiplier } from './alarm.js';
import { findGridPath, followPath } from './navigation.js';

export function patrolSpeed(warden, state) {
  return wardenKind(warden).patrolSpeed * alarmSpeedMultiplier(state);
}

export function huntSpeed(warden, state) {
  return wardenKind(warden).huntSpeed * alarmSpeedMultiplier(state);
}

export function nextWaypointInfo(warden) {
  const n = warden.waypoints.length;
  const nextIndex = (warden.patrolIndex + 1) % n;
  const wp = warden.waypoints[nextIndex];
  return { index: nextIndex, x: wp.x, y: wp.y, wait: wp.wait };
}

export function advancePatrol(warden, dt, state) {
  if (warden.state === 'RETURNING') {
    const target = warden.waypoints[warden.patrolIndex];
    const arrived = navigateWardenTo(warden, target.x, target.y, patrolSpeed(warden, state), dt, state);
    if (arrived) {
      warden.state = 'PATROL';
      warden.pauseTimer = 0.25;
      warden.path = null;
      warden.pathTarget = null;
    }
    return;
  }
  const n = warden.waypoints.length;
  const nextIndex = (warden.patrolIndex + 1) % n;
  const target = warden.waypoints[nextIndex];
  const after = warden.waypoints[(nextIndex + 1) % n];
  const faceTarget = warden.pauseTimer > 0 ? target : target;
  const desired = warden.waypoints[warden.patrolIndex].dir ?? angleTo(warden.x, warden.y, faceTarget.x, faceTarget.y);
  warden.facing = turnToward(warden.facing, desired, 5.2 * dt);
  if (warden.pauseTimer > 0) {
    warden.pauseTimer = Math.max(0, warden.pauseTimer - dt);
    return;
  }
  const speed = patrolSpeed(warden, state);
  const dx = target.x - warden.x;
  const dy = target.y - warden.y;
  const d = Math.hypot(dx, dy);
  const step = speed * dt;
  if (d <= Math.max(1.5, step)) {
    warden.x = target.x;
    warden.y = target.y;
    warden.patrolIndex = nextIndex;
    warden.pauseTimer = target.wait;
    warden.facing = angleTo(target.x, target.y, after.x, after.y);
  } else {
    warden.x += (dx / d) * step;
    warden.y += (dy / d) * step;
    warden.facing = turnToward(warden.facing, Math.atan2(dy, dx), 6.5 * dt);
  }
}

export function navigateWardenTo(warden, tx, ty, speed, dt, state) {
  const targetMoved = !warden.pathTarget || dist(warden.pathTarget.x, warden.pathTarget.y, tx, ty) > 18;
  if (!warden.path || warden.path.length === 0 || targetMoved) {
    const path = findGridPath(state.level, warden.x, warden.y, tx, ty);
    warden.path = path.length > 0 ? path : [{ x: tx, y: ty }];
    warden.pathTarget = { x: tx, y: ty };
  }
  const result = followPath(warden, warden.path, speed, dt, 2);
  if (result.arrived) {
    warden.path = null;
    warden.pathTarget = null;
    return true;
  }
  return false;
}

export function forecastNextFacing(warden, state) {
  const n = warden.waypoints.length;
  const nextIndex = (warden.patrolIndex + 1) % n;
  const afterIndex = (nextIndex + 1) % n;
  const next = warden.waypoints[nextIndex];
  const after = warden.waypoints[afterIndex];
  const speed = Math.max(1, patrolSpeed(warden, state));
  const eta = warden.pauseTimer + dist(warden.x, warden.y, next.x, next.y) / speed;
  const facing = angleTo(next.x, next.y, after.x, after.y);
  return {
    nextIndex,
    afterIndex,
    x: next.x,
    y: next.y,
    facing,
    dirName: directionName(facing),
    eta,
  };
}

export function countdownForWarden(warden, state) {
  if (warden.state === 'HUNT') return { label: 'HUNT', seconds: Math.max(0, warden.huntTimer), text: `${Math.max(0, warden.huntTimer).toFixed(1)}s` };
  if (warden.state === 'SEARCHING') return { label: 'SEARCH', seconds: Math.max(0, warden.searchTimer), text: `${Math.max(0, warden.searchTimer).toFixed(1)}s` };
  if (warden.state === 'INVESTIGATE') return { label: 'LURE', seconds: Math.max(0, warden.investigateTimer), text: `LURE ${warden.investigateTimer.toFixed(1)}s` };
  if (warden.state === 'RETURNING') {
    const target = warden.waypoints[warden.patrolIndex];
    const eta = dist(warden.x, warden.y, target.x, target.y) / Math.max(1, patrolSpeed(warden, state));
    return { label: 'BACK', seconds: eta, text: `BACK ${eta.toFixed(1)}s` };
  }
  const next = nextWaypointInfo(warden);
  const eta = warden.pauseTimer + dist(warden.x, warden.y, next.x, next.y) / Math.max(1, patrolSpeed(warden, state));
  if (warden.pauseTimer > 0) return { label: 'LOOK', seconds: warden.pauseTimer, text: `LOOK ${warden.pauseTimer.toFixed(1)}s` };
  return { label: 'NEXT', seconds: eta, text: `NEXT ${eta.toFixed(1)}s` };
}

export function patrolRoutePoints(warden) {
  return warden.waypoints.map((w) => ({ x: w.x, y: w.y }));
}

export function resetWardenToPatrol(warden) {
  const wp = warden.waypoints[warden.patrolIndex];
  warden.x = wp.x;
  warden.y = wp.y;
  warden.state = 'PATROL';
  warden.suspicion = 0;
  warden.pauseTimer = wp.wait;
  warden.path = null;
  warden.pathTarget = null;
  warden.huntTimer = 0;
  warden.searchTimer = 0;
  warden.investigateTimer = 0;
  warden.investigateTarget = null;
  warden.belief = 0;
  warden.catchHold = 0;
  warden.coolDelay = 0;
  warden.coolingFrom = 0;
}
