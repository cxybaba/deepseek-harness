import { Context } from '@deepseek-ai/cordis'
import { mountAgentLoopTestDependencies, mountAgentLoopTestHarness, provideWorkingDirectoryFixture } from '@deepseek-ai/dsh-agent-loop-testkit'
import { brandString } from '@deepseek-ai/dsh-brand'
import { createUserMessage, LlmAdapter, LlmError, type GenerateOptions, type MessageSource, type StreamChunk } from '@deepseek-ai/dsh-llm'
import { Session, type SessionId } from '@deepseek-ai/dsh-session'
import SkillRegistry from '@deepseek-ai/dsh-skill'
import * as toolSkill from '@deepseek-ai/dsh-tool-skill'
import { expect, it } from 'vitest'

it.each(['after discovery', 'retry'] as const)('retains the full skill catalog in the first request after compaction: %s', async (stage) => {
  const ctx = new Context()
  try {
    await mountAgentLoopTestDependencies(ctx)
    provideWorkingDirectoryFixture(ctx)
    await ctx.plugin(SkillRegistry)
    await ctx.plugin(toolSkill)
    const entries = Array.from({ length: 66 }, (_, i) => ({ name: `skill-${i}`, description: `Description ${i}` }))
    for (const entry of entries) ctx.skills.register({ ...entry, source: 'runtime', content: 'Instructions.' })
    const loop = await mountAgentLoopTestHarness(ctx)
    const requests: GenerateOptions[] = []
    const agent = await loop.create(brandString<SessionId>('catalog-retention'), { provider: 'mock', model: 'mock' })
    const { session } = agent
    ctx.llm.registerAdapter(['mock'], new class extends LlmAdapter {
      override async * stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
        requests.push(options)
        if (stage === 'retry' && requests.length === 1) throw LlmError.fromFailure({ code: 'CONTEXT_LENGTH', message: 'too large' })
        yield { type: 'finish', reason: { kind: 'stop' } }
      }
    }())
    const compactCatalog = () => {
      const catalog = session.snapshotEvents().findLast(event => event.type === 'user/message' && event.data.source.kind === 'skill-catalog')
      if (!catalog) throw new Error('no catalog to compact')
      const compactionId = brandString<Extract<MessageSource, { kind: 'compact-checkpoint' }>['compactionId']>('test-compaction')
      const summary = [{ type: 'text' as const, text: 'checkpoint' }]
      const turn = stage === 'retry' ? 1 : 2
      const start = session.append('compaction/start', { compactionId, turn })
      const result = session.append('compaction/summary', { compactionId, summary, shadowedSeqs: [catalog.seq],
        shadowedRange: { start: catalog.seq, end: catalog.seq }, shadowedTokenCount: 0, provider: 'mock', model: 'mock' })
      session.append('user/message', createUserMessage({ source: { kind: 'compact-checkpoint', compactionId }, content: summary }), {
        surfaceOp: { op: 'replace', startSeq: catalog.seq, endSeq: catalog.seq }, sourceEventSeqs: [start.seq, result.seq, catalog.seq],
      })
      session.append('compaction/end', { compactionId, turn })
    }
    ctx.on('agent/pre-step', async ({ turn }, next) => {
      const decision = await next()
      if (stage === 'after discovery' && turn === 2) compactCatalog()
      return decision
    }, { prepend: true })
    ctx.on('agent/request-error', (_payload, next) => {
      if (stage !== 'retry' || requests.length !== 1) return next()
      compactCatalog()
      return Promise.resolve({ kind: 'retry' as const })
    })
    for (const text of ['first', 'second', 'third']) {
      agent.followup(createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text }] }))
      await agent.whenIdle()
    }
    expect(requests).toHaveLength(stage === 'retry' ? 4 : 3)
    for (const request of requests) {
      const catalogs = request.messages.filter(message => message.source?.kind === 'skill-catalog')
      expect(catalogs).toHaveLength(1)
      expect(catalogs[0]?.source).toMatchObject({ entries: [...entries].sort((a, b) => a.name.localeCompare(b.name)) })
      const block = catalogs[0]?.content[0]
      const lines = block?.type === 'text' ? block.text.split('\n').filter(line => line.startsWith('- `')) : []
      expect(lines.sort()).toEqual(entries.map(entry => `- \`${entry.name}\`: ${entry.description}`).sort())
    }
    expect(session.snapshotEvents().filter(event => event.type === 'user/message' && event.data.source.kind === 'skill-catalog')).toHaveLength(2)
    expect(requests[1]?.messages.some(message => message.source?.kind === 'compact-checkpoint')).toBe(true)
    expect(Session.create(session.id, session.snapshotEvents()).deriveMessages().filter(message => message.source.kind === 'skill-catalog')).toHaveLength(1)
  } finally {
    await ctx.fiber.dispose()
  }
})
