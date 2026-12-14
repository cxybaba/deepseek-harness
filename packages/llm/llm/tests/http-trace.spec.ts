import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { httpTraceDecorator, type ModelHttpRecord } from '../src/http-trace.ts'

it('records each POST and its outcome without copying request or response text into events', async () => {
  const events: ModelHttpRecord[] = []
  const secret = '秘密-fixture'
  const hash = (s: string) => createHash('sha256').update(s).digest('hex')
  const body = JSON.stringify({ messages: [{ role: 'user', content: secret }] })
  const response = new Response(secret, { status: 503 })
  const transport = vi.fn(async () => response)
  const send = httpTraceDecorator(event => events.push(event), vi.fn())('/responses', transport)
  const url = `https://example.invalid/${secret}?token=${secret}`
  const init = { body, method: 'POST', headers: { authorization: secret } }
  expect(await send(url, init)).toBe(response)
  expect(response.bodyUsed).toBe(false)
  expect(transport.mock.calls).toEqual([[url, init]])
  const err = Error(secret)
  transport.mockRejectedValueOnce(err)
  await expect(send(url, init)).rejects.toBe(err)
  expect(events.map(e => [e.phase, e.attempt])).toEqual([['send', 1], ['headers', 1], ['send', 2], ['transport-error', 2]])
  expect(new Set(events.map(e => e.callId)).size).toBe(1)
  expect(events[0]).toEqual({ phase: 'send', endpoint: '/responses', attempt: 1, callId: expect.any(String),
    body: { bytes: Buffer.byteLength(body), sha256: hash(body) } })
  expect(events[1]).toMatchObject({ status: 503 })
  expect(JSON.stringify(events)).not.toContain(secret)
})

it('sends even if the Session writer is unavailable; never reads a streaming body', async () => {
  const warn = vi.fn(), response = new Response()
  const send = httpTraceDecorator(() => { throw Error('detached') }, warn)('fixture', async () => response)
  expect(await send('fixture', { body: new ReadableStream() })).toBe(response)
  expect(warn).toHaveBeenCalledTimes(2)
})

it('archives exact bodies for each attempt including a rejected fetch, without copying headers into the request', async () => {
  const root = await mkdtemp(join(tmpdir(), 'llm-http-'))
  try {
    const sessionId = 'session-fixture', events: ModelHttpRecord[] = [], warn = vi.fn()
    const transport = vi.fn<typeof fetch>().mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce(new Response('private response'))
    const send = httpTraceDecorator(e => events.push(e), warn, { root, sessionId })('fixture', transport)
    const bodies = [' { "x" : "测试😀" }\n', '{}']
    for (const [i, body] of bodies.entries()) {
      const p = send('https://example.invalid/?token=private', { method: 'POST', headers: { authorization: 'private' }, body })
      if (i === 0) await expect(p).rejects.toThrow('offline')
      else expect(await (await p).text()).toBe('private response')
      const file = join(root, createHash('sha256').update(sessionId).digest('hex'), `${events[0]?.callId}.${i + 1}.body`)
      expect(await readFile(file)).toEqual(Buffer.from(body))
      if (i === 1) expect(await readFile(file.replace(/\.body$/, '.response'), 'utf8')).toBe('private response')
      if (process.platform !== 'win32') expect((await stat(file)).mode & 0o777).toBe(0o600)
      expect(transport.mock.calls[i]?.[1]?.body).toBe(body)
    }
    expect(warn).not.toHaveBeenCalled()
    expect(JSON.stringify(events)).not.toContain('private')
    expect(JSON.stringify(events)).not.toContain('测试')
  } finally { await rm(root, { recursive: true, force: true }) }
})

it('keeps an interrupted SSE stream partial, forwards cancellation, and delivers bytes before EOF', async () => {
  const root = await mkdtemp(join(tmpdir(), 'llm-sse-'))
  try {
    const onCancel = vi.fn(), events: ModelHttpRecord[] = [], warn = vi.fn()
    const bytes = new Uint8Array([100, 97, 116, 97, 58, 32, 0xef])
    const upstream = new Response(new ReadableStream({ start(c) { c.enqueue(bytes) }, cancel: onCancel }), { headers: { 'content-type': 'text/event-stream' } })
    const send = httpTraceDecorator(e => events.push(e), warn, { root, sessionId: 'sse' })('fixture', async () => upstream)
    const downstream = await send('fixture')
    expect(downstream.headers.get('content-type')).toBe('text/event-stream')
    const reader = downstream.body!.getReader()
    expect((await reader.read()).value).toEqual(bytes)
    await reader.cancel('stop')
    await vi.waitFor(() => expect(onCancel).toHaveBeenCalledWith('stop'))
    const file = join(root, createHash('sha256').update('sse').digest('hex'), `${events[0]?.callId}.1.response`)
    expect(await readFile(`${file}.partial`)).toEqual(Buffer.from(bytes))
    await expect(stat(file)).rejects.toMatchObject({ code: 'ENOENT' })
    expect(warn).not.toHaveBeenCalled()
  } finally { await rm(root, { recursive: true, force: true }) }
})
