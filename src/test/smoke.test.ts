import { describe, it, expect } from 'vitest'

describe('toolchain', () => {
  it('runs tests under jsdom', () => {
    expect(typeof document).toBe('object')
  })
})
