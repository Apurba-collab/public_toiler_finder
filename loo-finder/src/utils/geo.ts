import { Coordinates, DistanceUnit } from '../types';

const EARTH_RADIUS_M = 6371000;
const AVG_WALKING_SPEED_M_PER_MIN = 80; // ~4.8 km/h

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance between two GPS coordinates in meters.
 */
export function getDistanceMeters(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_M * c);
}

/**
 * Estimates walking minutes from distance in meters (minimum 1 min).
 */
export function getWalkMinutes(distanceMeters: number): number {
  return Math.max(1, Math.round(distanceMeters / AVG_WALKING_SPEED_M_PER_MIN));
}

/**
 * Formats distance according to user preference (metric or imperial).
 */
export function formatDistance(
  distanceMeters: number,
  unit: DistanceUnit
): string {
  if (unit === 'imperial') {
    const feet = Math.round(distanceMeters * 3.28084);
    if (feet < 1000) {
      return `${feet} ft`;
    }
    const miles = distanceMeters / 1609.344;
    return `${miles.toFixed(1)} mi`;
  }
  if (distanceMeters < 1000) {
    return `${distanceMeters} m`;
  }
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

/**
 * Computes initial compass bearing in degrees [0, 360) from a to b.
 */
export function getBearingDegrees(a: Coordinates, b: Coordinates): number {
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

/**
 * Converts a compass bearing into human-readable cardinal instruction.
 */
export function getCardinalDirection(bearingDeg: number): string {
  const dirs = [
    'north',
    'northeast',
    'east',
    'southeast',
    'south',
    'southwest',
    'west',
    'northwest',
  ];
  const idx = Math.round(bearingDeg / 45) % 8;
  return dirs[idx];
}

/**
 * Formats an ISO timestamp into relative time (e.g., "Just now", "12 mins ago").
 */
export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  const months = Math.floor(days / 30);
  return `${months} mo${months === 1 ? '' : 's'} ago`;
}
