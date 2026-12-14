/** HTTP observations at the provider's generation fetch. Raw payloads stay outside the Session event stream. */
import { createHash, randomUUID } from 'node:crypto'
import { appendFile, mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

interface HttpStart {
  phase: 'send'
  endpoint: string
  body?: { bytes: number; sha256: string }
}

/** One fetch invocation and its HTTP-header outcome share callId and attempt. */
export type ModelHttpRecord = { callId: string; attempt: number } & (HttpStart | {
  phase: 'headers' | 'transport-error'
  elapsedMs: number
  status?: number
})

/** Follow downstream consumption (including cancellation); only EOF publishes a complete entity. */
async function archiveResponse(response: Response, file: string, warn: () => void): Promise<Response> {
  if (response.body === null) {
    await writeFile(file, '', { flag: 'wx', mode: 0o600 })
    return response
  }
  // An opaque response is not an inspectable HTTP entity.
  if (response.status === 0) return response
  const part = `${file}.partial`
  await writeFile(part, '', { flag: 'wx', mode: 0o600 })
  let writable = true
  const stream = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    async transform(chunk, controller) {
      if (writable) {
        try { await appendFile(part, chunk) } catch (_writeFailed) { writable = false; warn() }
      }
      controller.enqueue(chunk)
    },
    async flush() {
      if (writable) {
        try { await rename(part, file) } catch (_publishFailed) { warn() }
      }
    },
  }))
  const observed = new Response(stream, response)
  for (const key of ['url', 'redirected', 'type'] as const) Object.defineProperty(observed, key, { value: response[key] })
  return observed
}

/** Bind one adapter dispatch to its session writer. Each actual fetch gets a new ordinal, including retries.
 * @param write - synchronous diagnostic writer; its failures never veto the transport.
 * @param warn - content-free notification if observation failed.
 * @param archive - private local directory and Session id for storing request and response entities.
 * @returns decorator that forwards the fetch arguments, streamed response bytes and transport errors.
 */
export function httpTraceDecorator(
  write: (event: ModelHttpRecord) => void,
  warn: () => void,
  archive?: { root: string; sessionId: string },
): (endpoint: string, transport: typeof fetch) => typeof fetch {
  const callId = randomUUID()
  const dir = archive && join(archive.root, createHash('sha256').update(archive.sessionId).digest('hex'))
  let attempts = 0
  return (endpoint: string, transport: typeof fetch): typeof fetch => async (input, init) => {
    const attempt = ++attempts
    const body = init?.body
    try {
      write({ callId, attempt, phase: 'send', endpoint, ...typeof body === 'string' ? {
        body: { bytes: Buffer.byteLength(body), sha256: createHash('sha256').update(body).digest('hex') },
      } : {} })
    } catch (_diagnosticFailure) { warn() }
    let file: string | undefined
    if (dir) {
      try {
        await mkdir(dir, { recursive: true, mode: 0o700 })
        file = join(dir, `${callId}.${attempt}`)
        if (typeof body === 'string') await writeFile(`${file}.body`, body, { flag: 'wx', mode: 0o600 })
      } catch (_archiveFailure) { warn() }
    }
    const started = performance.now()
    const elapsedMs = () => Math.round(performance.now() - started)
    let response: Response
    try { response = await transport(input, init) } catch (error) {
      try { write({ callId, attempt, phase: 'transport-error', elapsedMs: elapsedMs() }) } catch (_diagnosticFailure) { warn() }
      throw error
    }
    try { write({ callId, attempt, phase: 'headers', status: response.status, elapsedMs: elapsedMs() }) } catch (_diagnosticFailure) { warn() }
    if (file) {
      try { return await archiveResponse(response, `${file}.response`, warn) } catch (_archiveFailure) { warn() }
    }
    return response
  }
}
