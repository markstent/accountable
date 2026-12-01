import { describe, expect, it } from 'vitest'
import {
  count,
  date,
  dateTime,
  dayHeading,
  followUpDate,
  money,
  moneyShort,
  percent,
  range,
  recentWhen,
  websiteHref,
  websiteLabel,
} from './format'

describe('money', () => {
  it('shows whole dollars with grouping', () => {
    expect(money(4850000)).toBe('$48,500')
    expect(money(0)).toBe('$0')
    expect(money(12345)).toBe('$123')
  })
  it('shortens for chart axes', () => {
    expect(moneyShort(4850000)).toBe('$48.5k')
    expect(moneyShort(12000000)).toBe('$120k')
    expect(moneyShort(120000000)).toBe('$1.2M')
    expect(moneyShort(1200000000)).toBe('$12M')
    expect(moneyShort(1234000)).toBe('$12.3k')
    expect(moneyShort(0)).toBe('$0')
    expect(moneyShort(95000)).toBe('$950')
    expect(moneyShort(100000000)).toBe('$1M')
    expect(moneyShort(99960000)).toBe('$1M')
  })
})

describe('dates', () => {
  it('formats a date without a timezone shift', () => {
    expect(date('2026-11-27')).toBe('27 Nov 2026')
    expect(date('2026-01-01')).toBe('1 Jan 2026')
  })
  it('says Today and Tomorrow', () => {
    const today = new Date(2026, 10, 27, 15, 30)
    expect(followUpDate('2026-11-27', today)).toBe('Today')
    expect(followUpDate('2026-11-28', today)).toBe('Tomorrow')
    expect(followUpDate('2026-11-29', today)).toBe('29 Nov 2026')
    expect(followUpDate('2026-11-26', today)).toBe('26 Nov 2026')
  })
  it('rolls over month and year ends', () => {
    expect(followUpDate('2026-12-01', new Date(2026, 10, 30))).toBe('Tomorrow')
    expect(followUpDate('2027-01-01', new Date(2026, 11, 31, 23, 59))).toBe('Tomorrow')
    expect(followUpDate('2024-03-01', new Date(2024, 1, 29))).toBe('Tomorrow')
  })
  it('shows the time of day', () => {
    expect(dateTime('2026-11-27T09:14:00')).toBe('09:14')
  })
})

describe('counts', () => {
  it('shows the page range', () => {
    expect(range(1, 50, 1240)).toBe('1-50 of 1,240')
    expect(range(25, 50, 1240)).toBe('1,201-1,240 of 1,240')
    expect(range(1, 50, 7)).toBe('1-7 of 7')
    expect(range(1, 50, 1)).toBe('1 of 1')
    expect(range(1, 50, 0)).toBe('No results')
  })
  it('groups counts and shows percents', () => {
    expect(count(1240)).toBe('1,240')
    expect(percent(34)).toBe('34%')
  })
})

describe('dayHeading', () => {
  const today = new Date(2026, 10, 27, 15, 0)
  it('names today and yesterday, else the date', () => {
    expect(dayHeading('2026-11-27T09:14:00', today)).toBe('Today')
    expect(dayHeading('2026-11-26T23:59:00', today)).toBe('Yesterday')
    expect(dayHeading('2026-11-20T09:14:00', today)).toBe('20 Nov 2026')
  })
})

describe('website', () => {
  it('shows without the scheme and www, and links with a scheme', () => {
    expect(websiteLabel('https://www.northwind.example/')).toBe('northwind.example')
    expect(websiteLabel('northwind.example/a')).toBe('northwind.example/a')
    expect(websiteHref('northwind.example')).toBe('https://northwind.example')
    expect(websiteHref('http://a.example')).toBe('http://a.example')
  })
})

describe('recentWhen', () => {
  const today = new Date(2026, 10, 27, 15, 30)
  it('says Today and Yest. with the time', () => {
    expect(recentWhen('2026-11-27T09:14:00', today)).toBe('Today 09:14')
    expect(recentWhen('2026-11-26T16:48:00', today)).toBe('Yest. 16:48')
  })
  it('drops the year only within this year', () => {
    expect(recentWhen('2026-11-25T10:00:00', today)).toBe('25 Nov')
    expect(recentWhen('2025-11-25T10:00:00', today)).toBe('25 Nov 2025')
    expect(recentWhen('2025-12-31T23:59:00', new Date(2026, 0, 1, 8, 0))).toBe('Yest. 23:59')
  })
})
