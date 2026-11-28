import { dueCardKeys, streak, useProgress, dayKey } from './store'
import { Rating } from './srs'

describe('progress store', () => {
  beforeEach(() => useProgress.getState().reset())
  it('introducing a word creates four independent cards', () => {
    useProgress.getState().introduceWord('h1')
    const s = useProgress.getState()
    expect(Object.keys(s.cards).sort()).toEqual(['h1|audio', 'h1|meaning', 'h1|pinyin', 'h1|writing'])
    expect(dueCardKeys(s.cards).length).toBe(4)
    expect(dueCardKeys(s.cards, new Date(), false).length).toBe(3)
  })
  it('reviewing one dimension leaves the others untouched and records stats', () => {
    useProgress.getState().introduceWord('h1')
    useProgress.getState().reviewCard('h1', 'pinyin', Rating.Easy, true)
    const s = useProgress.getState()
    expect(s.cards['h1|pinyin'].total).toBe(1)
    expect(s.cards['h1|meaning'].total).toBe(0)
    expect(s.days[dayKey()].skills.pinyin).toEqual({ c: 1, t: 1 })
    expect(streak(s.days)).toBe(1)
  })
  it('persists to localStorage', () => {
    useProgress.getState().record('grammar', 1, 1)
    expect(localStorage.getItem('cm-progress')).toContain('grammar')
  })
  it('keeps the best result', () => {
    const st = useProgress.getState()
    st.saveResult('grammar', 'g4-001', 5, 6)
    st.saveResult('grammar', 'g4-001', 2, 6)
    expect(useProgress.getState().grammar['g4-001'].correct).toBe(5)
  })
})
