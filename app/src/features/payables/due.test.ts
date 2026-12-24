import { describe, expect, it } from 'vitest'
import { daysOverdue, isIsoDate, toIsoDate } from './due'

describe('due dates', () => {
  it('uses the local calendar day, whatever the hour', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(toIsoDate(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31')
  })

  it('counts the days past the due date; due today is not late', () => {
    const now = new Date(2026, 2, 1, 15)
    expect(daysOverdue('2026-02-27', now)).toBe(2)
    expect(daysOverdue('2026-03-01', now)).toBe(0)
    expect(daysOverdue('2026-03-10', now)).toBe(0)
  })

  it('accepts only real dates', () => {
    expect(isIsoDate('2026-02-28')).toBe(true)
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('28/02/2026')).toBe(false)
    expect(isIsoDate('')).toBe(false)
  })
})
