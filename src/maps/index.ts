import type { Venue } from '../types/index.js'

/**
 * Generate a free Google Maps search URL (no API key required).
 */
export function venueMapUrl(venue: Venue): string {
  const query = encodeURIComponent(venue.address || venue.name)
  return `https://www.google.com/maps/search/?api=1&query=${query}`
}

/**
 * Generate a Google Maps directions URL between two venues.
 */
export function directionsUrl(from: Venue, to: Venue): string {
  const origin = encodeURIComponent(from.address || from.name)
  const destination = encodeURIComponent(to.address || to.name)
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`
}

/**
 * Rough Haversine distance in km between two lat/lng pairs.
 * Since we don't have lat/lng from the directory, we use a heuristic
 * based on area similarity to estimate travel times.
 */
export function estimateDistanceByArea(fromArea: string[], toArea: string[]): number {
  const overlap = fromArea.filter(a => toArea.includes(a))
  if (overlap.length > 0) return 1.5  // same area ≈ 1.5km
  return 4.0                          // different areas ≈ 4km
}

/**
 * Estimate travel time in minutes (assume motorcycle/car in Jakarta)
 */
export function estimateTravelMinutes(distanceKm: number): number {
  // Jakarta traffic: ~15 min/km baseline, with minimum 10 min
  return Math.max(10, Math.round(distanceKm * 15))
}

/**
 * Build a multi-stop route URL
 */
export function multiStopRouteUrl(venues: Venue[]): string {
  if (venues.length === 0) return ''
  if (venues.length === 1) return venueMapUrl(venues[0])

  const waypoints = venues.map(v => encodeURIComponent(v.address || v.name))
  const origin = waypoints[0]
  const destination = waypoints[waypoints.length - 1]
  const middle = waypoints.slice(1, -1).join('|')

  let url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`
  if (middle) url += `&waypoints=${middle}`
  return url
}
