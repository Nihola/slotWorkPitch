import { describe, expect, it } from 'vitest'
import { toPg } from '../db'

describe('SQLite → Postgres SQL translation', () => {
  it('numbers plain placeholders in order', () => {
    expect(toPg('INSERT INTO t (a, b, c) VALUES (?,?,?)')).toBe('INSERT INTO t (a, b, c) VALUES ($1,$2,$3)')
  })
  it('keeps numbered placeholders and reuses them', () => {
    expect(toPg('SELECT 1 WHERE seeker_id = ?1 OR employer_id = ?1')).toBe('SELECT 1 WHERE seeker_id = $1 OR employer_id = $1')
  })
  it('follows SQLite numbering when plain and numbered placeholders mix', () => {
    expect(toPg('SELECT * FROM c WHERE id = ? AND (seeker_id = ?2 OR employer_id = ?2)')).toBe('SELECT * FROM c WHERE id = $1 AND (seeker_id = $2 OR employer_id = $2)')
  })
  it('maps rowid ordering to the seq column without touching other words', () => {
    expect(toPg('SELECT * FROM jobs ORDER BY posted_at DESC, rowid DESC')).toBe('SELECT * FROM jobs ORDER BY posted_at DESC, seq DESC')
    expect(toPg('SELECT rowidx FROM t')).toBe('SELECT rowidx FROM t')
  })
})
