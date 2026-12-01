import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, query } from './api'
import { fakeApi } from '../test-utils'

afterEach(() => vi.unstubAllGlobals())

describe('query', () => {
  it('leaves out empty values', () => {
    expect(query({ a: 1, b: '', c: undefined, d: null, e: 'x y' })).toBe('?a=1&e=x+y')
  })

  it('is empty without params', () => {
    expect(query()).toBe('')
    expect(query({ a: undefined })).toBe('')
  })
})

describe('api', () => {
  it('returns the JSON body and sends JSON bodies', async () => {
    const calls = fakeApi({ 'POST /deals': (body: unknown) => ({ echoed: body }) })
    await expect(api('/deals', { method: 'POST', body: { name: 'A' } })).resolves.toEqual({
      echoed: { name: 'A' },
    })
    expect(calls).toEqual([{ method: 'POST', path: '/deals', body: { name: 'A' } }])
  })

  it('returns undefined for 204', async () => {
    fakeApi({ 'DELETE /deals/1': undefined })
    await expect(api('/deals/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('turns a string detail into the error message', async () => {
    fakeApi({ 'GET /x': Response.json({ detail: 'Nope' }, { status: 409 }) })
    await expect(api('/x')).rejects.toMatchObject({ status: 409, message: 'Nope' })
  })

  it('maps validation details to field errors, keeping the first per field', async () => {
    const detail = [
      { loc: ['body', 'name'], msg: 'Required' },
      { loc: ['body', 'name'], msg: 'Too short' },
      { loc: ['body', 'email'] },
      { msg: 'no location' },
    ]
    fakeApi({ 'POST /x': Response.json({ detail }, { status: 422 }) })
    const error = (await api('/x', { method: 'POST', body: {} }).catch(
      (e: unknown) => e,
    )) as ApiError
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(422)
    expect(error.message).toBe('Please check the highlighted fields')
    expect(error.fieldErrors).toEqual({ name: 'Required', email: 'Invalid value' })
  })

  it('falls back to a generic message for unknown or unreadable errors', async () => {
    fakeApi({
      'GET /a': Response.json({}, { status: 500 }),
      'GET /b': new Response('<html>', { status: 502 }),
    })
    await expect(api('/a')).rejects.toMatchObject({
      message: 'Something went wrong. Please try again.',
    })
    await expect(api('/b')).rejects.toMatchObject({ status: 502 })
  })

  it('reports an unreachable server with status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')))
    await expect(api('/x')).rejects.toMatchObject({
      status: 0,
      message: "Can't reach Accountable. Is it still running?",
    })
  })
})
