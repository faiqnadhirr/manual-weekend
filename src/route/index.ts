import type { Venue, TravelInfo } from '../types/index.js'
import { directionsUrl, estimateDistanceByArea, estimateTravelMinutes } from '../maps/index.js'

/**
 * Build travel info between consecutive venues.
 */
export function buildTravelInfo(from: Venue, to: Venue): TravelInfo {
  const distanceKm = estimateDistanceByArea(from.area, to.area)
  const estimatedMinutes = estimateTravelMinutes(distanceKm)

  return {
    fromVenue: from.name,
    toVenue: to.name,
    distanceKm,
    estimatedMinutes,
    mapsDirectionsUrl: directionsUrl(from, to),
  }
}

/**
 * Given a list of selected venues (one per block), compute total distance.
 */
export function computeTotalDistance(venues: Venue[]): number {
  let total = 0
  for (let i = 1; i < venues.length; i++) {
    total += estimateDistanceByArea(venues[i - 1]!.area, venues[i]!.area)
  }
  return Math.round(total * 10) / 10
}

/**
 * Simple greedy nearest-neighbor route optimization.
 * Given a fixed sequence of activity blocks, we can't reorder them meaningfully
 * (breakfast must come before lunch), but we can prefer area clustering.
 * 
 * This function reorders venues within same-block groups if applicable.
 * For now, it validates that the selected venues form a reasonable route.
 */
export function validateRoute(venues: Venue[]): { valid: boolean; warnings: string[] } {
  const warnings: string[] = []

  for (let i = 1; i < venues.length; i++) {
    const dist = estimateDistanceByArea(venues[i - 1]!.area, venues[i]!.area)
    if (dist > 10) {
      warnings.push(
        `Long travel between ${venues[i - 1]!.name} and ${venues[i]!.name} (~${dist}km)`
      )
    }
  }

  return { valid: warnings.length === 0, warnings }
}
