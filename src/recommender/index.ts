import type {
  Venue,
  PlanBlock,
  PlannedVenue,
  WeekendPlan,
  History,
} from '../types/index.js'
import { rankVenues } from '../scoring/index.js'
import { buildTravelInfo, computeTotalDistance } from '../route/index.js'
import { venueMapUrl } from '../maps/index.js'

/**
 * Pick best venue for each block in sequence, accounting for history
 * and penalizing repeated areas.
 */
export function buildPlan(
  day: string,
  blocks: PlanBlock[],
  venues: Venue[],
  history: History
): WeekendPlan {
  const planned: PlannedVenue[] = []
  const usedVenueIds = new Set<string>()
  let previousVenue: Venue | undefined

  for (const block of blocks) {
    // Exclude already-used venues this session
    const available = venues.filter(v => !usedVenueIds.has(v.id))

    const ranked = rankVenues(available, block, history, previousVenue, 10)

    if (ranked.length === 0) {
      console.warn(`  No venues found for block: ${block.label}`)
      continue
    }

    const top = ranked[0]!
    usedVenueIds.add(top.venue.id)

    const travelFromPrevious = previousVenue
      ? buildTravelInfo(previousVenue, top.venue)
      : undefined

    planned.push({
      block,
      venue: top.venue,
      score: top.total,
      reasoning: top.reasoning.join(', ') || 'good match for this activity',
      scheduledTime: block.time ?? '00:00',
      mapsUrl: venueMapUrl(top.venue),
      travelFromPrevious,
    })

    previousVenue = top.venue
  }

  const allVenues = planned.map(p => p.venue)

  return {
    day,
    generatedAt: new Date().toISOString(),
    blocks: planned,
    totalVenues: planned.length,
    totalDistanceKm: computeTotalDistance(allVenues),
  }
}
