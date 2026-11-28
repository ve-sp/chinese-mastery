import { masteryOf, newStoredCard, Rating, schedule, State } from './srs'

describe('srs', () => {
  it('schedules failures sooner than successes', () => {
    const now = new Date('2026-11-28T10:00:00Z')
    const c = newStoredCard(now)
    const again = schedule(c, Rating.Again, now)
    const easy = schedule(c, Rating.Easy, now)
    expect(new Date(again.due).getTime()).toBeLessThan(new Date(easy.due).getTime())
    expect(again.streak).toBe(0)
    expect(easy.correct).toBe(1)
  })
  it('intervals grow with repeated success', () => {
    let t = new Date('2026-11-28T10:00:00Z')
    let c = newStoredCard(t)
    const gaps: number[] = []
    for (let i = 0; i < 5; i++) {
      c = schedule(c, Rating.Good, t)
      const due = new Date(c.due)
      gaps.push(due.getTime() - t.getTime())
      t = due
    }
    expect(gaps[4]).toBeGreaterThan(gaps[1])
    expect(c.state).toBe(State.Review)
  })
  it('does not call one correct answer "dominado"', () => {
    const c = schedule(newStoredCard(), Rating.Easy)
    expect(masteryOf(c)).not.toBe('dominado')
    expect(masteryOf(undefined)).toBe('nuevo')
  })
})
