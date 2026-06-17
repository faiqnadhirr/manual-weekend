import type { PlanBlock, ActivityType } from '../types/index.js'

// ─── Keyword Maps ─────────────────────────────────────────────────────────────

const ACTIVITY_KEYWORDS: Record<ActivityType, string[]> = {
  'breakfast': ['breakfast', 'sarapan', 'morning meal', 'morning food'],
  'brunch': ['brunch', 'late breakfast', 'weekend brunch'],
  'coffee': ['coffee', 'kopi', 'cafe', 'cafes'],
  'reading-coffee': ['reading', 'read', 'book', 'coffee and reading', 'reading cafe', 'quiet coffee'],
  'work-coffee': ['work', 'laptop', 'wfc', 'working', 'coding'],
  'lunch': ['lunch', 'makan siang', 'midday', 'noon', 'afternoon meal'],
  'coffee-hopping': ['coffee hopping', 'cafe hopping', 'hopping', 'explore coffee', 'coffee crawl', 'cafe crawl'],
  'afternoon-coffee': ['afternoon coffee', 'afternoon cafe', 'post lunch coffee', 'dessert cafe'],
  'dinner': ['dinner', 'makan malam', 'evening meal', 'supper', 'makan'],
  'cocktail-bar': ['cocktail', 'cocktail bar', 'craft cocktail', 'mixology'],
  'bar': ['bar', 'drinks', 'nightcap', 'late night', 'drink'],
  'dessert': ['dessert', 'sweets', 'cake', 'ice cream', 'gelato'],
  'casual-drinks': ['casual drinks', 'hang out', 'hangout', 'chill drinks'],
}

// Default time assignments per activity type
const DEFAULT_TIMES: Record<ActivityType, string> = {
  'breakfast': '08:00',
  'brunch': '10:00',
  'coffee': '09:00',
  'reading-coffee': '10:00',
  'work-coffee': '09:30',
  'lunch': '13:00',
  'coffee-hopping': '15:00',
  'afternoon-coffee': '15:30',
  'dinner': '19:00',
  'cocktail-bar': '21:00',
  'bar': '22:00',
  'dessert': '16:00',
  'casual-drinks': '20:00',
}

// Default durations per activity (minutes)
const DEFAULT_DURATIONS: Record<ActivityType, number> = {
  'breakfast': 60,
  'brunch': 90,
  'coffee': 60,
  'reading-coffee': 90,
  'work-coffee': 120,
  'lunch': 75,
  'coffee-hopping': 60,
  'afternoon-coffee': 60,
  'dinner': 90,
  'cocktail-bar': 90,
  'bar': 120,
  'dessert': 45,
  'casual-drinks': 90,
}

// ─── Parser ───────────────────────────────────────────────────────────────────

/**
 * Detect activity type from a label string using keyword matching.
 */
export function detectActivityType(label: string): ActivityType {
  const lower = label.toLowerCase().trim()

  // Order matters: more specific patterns first
  const priority: ActivityType[] = [
    'coffee-hopping',
    'reading-coffee',
    'work-coffee',
    'cocktail-bar',
    'brunch',
    'breakfast',
    'lunch',
    'dinner',
    'afternoon-coffee',
    'coffee',
    'dessert',
    'casual-drinks',
    'bar',
  ]

  for (const type of priority) {
    for (const kw of ACTIVITY_KEYWORDS[type]) {
      if (lower.includes(kw)) return type
    }
  }

  // Fallback heuristics
  if (lower.includes('morning')) return 'breakfast'
  if (lower.includes('cafe') || lower.includes('kopi')) return 'coffee'
  if (lower.includes('makan')) return 'lunch'

  return 'coffee' // safest default
}

/**
 * Assign default time for an activity, optionally starting after a previous time.
 */
function assignTime(activityType: ActivityType, afterTime?: string): string {
  return DEFAULT_TIMES[activityType]
}

/**
 * Parse raw input text into a list of PlanBlocks.
 *
 * Accepts:
 *   Saturday
 *   - Breakfast
 *   - Coffee and reading
 *   - Lunch
 *
 * Or just:
 *   Breakfast
 *   Coffee and reading
 *   Lunch
 */
export function parseInput(raw: string): { day: string; blocks: PlanBlock[] } {
  const lines = raw
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0)

  let day = 'Saturday'
  const activityLines: string[] = []

  for (const line of lines) {
    const stripped = line.replace(/^[-*•]\s*/, '').trim()

    // Check if line is a day name
    const dayNames = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    if (dayNames.includes(stripped.toLowerCase())) {
      day = stripped
      continue
    }

    // Skip section headers like "Morning:", "Evening:"
    if (stripped.endsWith(':') && stripped.length < 20 && !stripped.includes(' ')) {
      continue
    }

    if (stripped.length > 0) {
      activityLines.push(stripped)
    }
  }

  const blocks: PlanBlock[] = activityLines.map((label) => {
    const activityType = detectActivityType(label)
    return {
      label,
      activityType,
      time: DEFAULT_TIMES[activityType],
      duration: DEFAULT_DURATIONS[activityType],
    }
  })

  // Re-assign times in sequence to avoid collisions
  const assignedBlocks = assignSequentialTimes(blocks)

  return { day, blocks: assignedBlocks }
}

/**
 * Ensure blocks are assigned sequential, non-overlapping times.
 */
function assignSequentialTimes(blocks: PlanBlock[]): PlanBlock[] {
  if (blocks.length === 0) return blocks

  const result: PlanBlock[] = []
  let currentMinutes = timeToMinutes(blocks[0].time ?? '08:00')

  for (const block of blocks) {
    const defaultMinutes = timeToMinutes(block.time ?? '08:00')
    // Use the later of: natural time or current running time
    const assignedMinutes = Math.max(defaultMinutes, currentMinutes)
    const duration = block.duration ?? 60
    const travelBuffer = 30 // conservative travel time

    result.push({
      ...block,
      time: minutesToTime(assignedMinutes),
    })

    currentMinutes = assignedMinutes + duration + travelBuffer
  }

  return result
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
