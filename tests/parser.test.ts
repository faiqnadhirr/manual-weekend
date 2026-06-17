import { describe, it, expect } from 'vitest'
import { parseInput, detectActivityType, timeToMinutes, minutesToTime } from '../src/parser/index.js'

describe('detectActivityType', () => {
  it('detects breakfast', () => {
    expect(detectActivityType('Breakfast')).toBe('breakfast')
    expect(detectActivityType('morning meal')).toBe('breakfast')
  })

  it('detects brunch', () => {
    expect(detectActivityType('Brunch')).toBe('brunch')
    expect(detectActivityType('weekend brunch')).toBe('brunch')
  })

  it('detects coffee-hopping', () => {
    expect(detectActivityType('Coffee hopping')).toBe('coffee-hopping')
    expect(detectActivityType('cafe hopping')).toBe('coffee-hopping')
    expect(detectActivityType('coffee crawl')).toBe('coffee-hopping')
  })

  it('detects reading-coffee', () => {
    expect(detectActivityType('Coffee and reading')).toBe('reading-coffee')
    expect(detectActivityType('reading cafe')).toBe('reading-coffee')
  })

  it('detects work coffee', () => {
    expect(detectActivityType('Work from cafe')).toBe('work-coffee')
    expect(detectActivityType('WFC session')).toBe('work-coffee')
  })

  it('detects cocktail bar', () => {
    expect(detectActivityType('Cocktail bar')).toBe('cocktail-bar')
    expect(detectActivityType('craft cocktail')).toBe('cocktail-bar')
  })

  it('detects dinner', () => {
    expect(detectActivityType('Dinner')).toBe('dinner')
    expect(detectActivityType('evening meal')).toBe('dinner')
  })

  it('detects lunch', () => {
    expect(detectActivityType('Lunch')).toBe('lunch')
    expect(detectActivityType('makan siang')).toBe('lunch')
  })

  it('defaults to coffee for unknown', () => {
    expect(detectActivityType('something random')).toBe('coffee')
  })
})

describe('parseInput', () => {
  it('parses day and activities', () => {
    const input = `Saturday
- Breakfast
- Coffee and reading
- Lunch
- Dinner`

    const result = parseInput(input)
    expect(result.day).toBe('Saturday')
    expect(result.blocks).toHaveLength(4)
    expect(result.blocks[0]!.activityType).toBe('breakfast')
    expect(result.blocks[1]!.activityType).toBe('reading-coffee')
    expect(result.blocks[2]!.activityType).toBe('lunch')
    expect(result.blocks[3]!.activityType).toBe('dinner')
  })

  it('handles input without day prefix', () => {
    const input = `Breakfast
Lunch
Dinner`
    const result = parseInput(input)
    expect(result.day).toBe('Saturday') // defaults to Saturday
    expect(result.blocks).toHaveLength(3)
  })

  it('assigns sequential non-overlapping times', () => {
    const input = `Saturday
Breakfast
Coffee
Lunch
Dinner`
    const { blocks } = parseInput(input)

    for (let i = 1; i < blocks.length; i++) {
      const prevMins = timeToMinutes(blocks[i - 1]!.time!)
      const currMins = timeToMinutes(blocks[i]!.time!)
      expect(currMins).toBeGreaterThan(prevMins)
    }
  })

  it('handles bullet variants (*, -)', () => {
    const input = `Saturday
* Breakfast
- Lunch
• Dinner`
    const { blocks } = parseInput(input)
    expect(blocks).toHaveLength(3)
  })
})

describe('time utilities', () => {
  it('converts time to minutes', () => {
    expect(timeToMinutes('08:00')).toBe(480)
    expect(timeToMinutes('13:30')).toBe(810)
    expect(timeToMinutes('00:00')).toBe(0)
  })

  it('converts minutes to time', () => {
    expect(minutesToTime(480)).toBe('08:00')
    expect(minutesToTime(810)).toBe('13:30')
    expect(minutesToTime(0)).toBe('00:00')
  })

  it('handles midnight wrap', () => {
    expect(minutesToTime(1440)).toBe('00:00')
  })
})
