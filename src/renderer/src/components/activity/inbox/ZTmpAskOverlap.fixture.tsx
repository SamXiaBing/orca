import { resolveDictationCleanupAgent } from '../../../../../shared/speech/dictation/dictation-cleanup'
import { useState } from 'react'
import { ChevronDown, ChevronUp, CircleHelp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { fixtureCos } from '../../../component-fixtures/fixture-bot-panel'
import { stubBots } from '../../../component-fixtures/fixture-bots'
import { makeTestBotItem } from '../../../../../shared/bots/items/bot-item.test-fixture'
import type { BotItemEvent } from '../../../../../shared/bots/items/bot-items'
import { BotAvatar } from '@/components/bots/avatars/BotAvatar'
import { BotItemBody } from '@/components/bots/items/BotItemView'
import { DictationController } from '@/components/dictation/DictationController'
import { useAppStore } from '@/store'
import { ActivityInboxRow } from './ActivityInboxRow'
import { ActivityInboxBotItemPopoverFrame } from './ActivityInboxBotItemPopover'

const NOW = Date.now()
const q = new URLSearchParams(location.search)
const inCard = q.get('place') !== 'home'
const item = makeTestBotItem(2910, {
  title: 'Sample item: choose a rollout plan', description: 'Mock data for a fixture.', status: 'needs_you',
  createdAt: NOW - 3_600_000, lastActivityAt: NOW - 60_000, waitingAsk: 'e2',
  question: { eventId: 'e2', text: 'Sample questions', gist: 'Sample questions' }
})
const L1 = 'Move every workspace in the first group now, keep the second group on the old plan until Friday, and write down anything that looks different'
const ask = q.get('ask') ?? 'one'
const N = Number(q.get('n') ?? 2)
const opts = Array.from({ length: N }, (_, i) => ({ label: ask === 'long' ? `Plan ${i + 1}: ${L1}` : `Plan ${i + 1}`, ...(q.get('detail') ? { detail: 'Sample detail line for this option' } : {}) }))
const first = { prompt: 'Which plan should I use?', options: opts, recommended: 0, ...(q.get('multi') ? { multi: true } : {}) }
const questions = [
  first,
  { prompt: 'When should it start?', options: [{ label: 'Today' }, { label: 'Next week' }], recommended: 1 },
  { prompt: 'Who should review it?', options: [{ label: 'Design' }, { label: 'Support' }], recommended: 0 }
]
const events: BotItemEvent[] = [{
  id: 'e2', kind: 'commented', actor: { kind: 'bot', botId: fixtureCos.id, chatId: 'chat-1' },
  data: { text: 'Sample questions', ask: { context: 'Both are ready.', questions: q.get('several') ? questions : [first] } },
  at: NOW - 60_000
}]
const noop = (): void => {}
const nav = q.get('nav') ? <span className="flex"><Button variant="ghost" size="icon-sm" aria-label="Previous item"><ChevronUp /></Button><Button variant="ghost" size="icon-sm" aria-label="Next item"><ChevronDown /></Button></span> : undefined
type L = (d: any) => void
function stubSpeech(): void {
  const w = window as any
  const ls: Record<string, Set<L>> = { partial: new Set(), final: new Set(), pending: new Set(), stopped: new Set(), error: new Set() }
  const on = (k: string) => (fn: L) => { ls[k].add(fn); return () => ls[k].delete(fn) }
  const s: any = { session: null, calls: [], clipboard: [], posted: [], holdStop: false }
  s.emit = (k: string, d: object) => ls[k].forEach((fn) => fn({ sessionId: s.session, ...d }))
  w.__speech = s
  w.__store = useAppStore
  Object.assign(w.api.speech, {
    getCatalog: async () => q.get('setup') ? [{ id: 'mock', label: 'Sample model', provider: 'local', sizeBytes: 5e7, files: [], languages: ['en'] }] : [], getModelStates: async () => [q.get('setup') ? { id: 'mock', status: 'downloading', progress: 0.4 } : { id: 'mock', status: 'ready' }],
    ...(q.get('cleanup') ? { cleanUpDictation: async () => ({ status: 'failed', reason: 'mock' }) } : {}),
    onPartialTranscript: on('partial'), onFinalTranscript: on('final'), onSpeechPending: on('pending'), onStopped: on('stopped'), onError: on('error'),
    startDictation: async (_m: string, _c: unknown, id: string) => { s.session = id; s.calls.push('start') },
    feedAudio: async () => false,
    stopDictation: async () => { s.calls.push('stop'); if (s.holdStop) await new Promise<void>((r) => { s.releaseStop = r }); if (s.finalText) s.emit('final', { text: s.finalText }); s.emit('stopped', {}) },
    cancelDictation: async () => { s.calls.push('cancel'); s.emit('stopped', {}) }
  })
  w.api.ui.onDictationKeyDown = (fn: () => void) => { s.shortcut = fn; return () => {} }
  w.api.ui.writeClipboardText = async (t: string) => { s.clipboard.push(t) }
}
const view = { item, events, eventsRead: true, refreshed: true, hasEarlier: false, failed: false, deleted: false, loadEarlier: noop, retry: noop }
function Harness(): React.JSX.Element {
  const [open, setOpen] = useState(inCard)
  ;(window as any).__open = setOpen
  return (
    <div className="flex h-[calc(100vh-40px)] bg-background text-foreground">
      <div className="w-[264px] shrink-0 border-r border-border bg-worktree-sidebar p-2">
        <div role="list">
          <ActivityInboxBotItemPopoverFrame bot={fixtureCos} itemTitle={item.title} open={open} onOpenChange={setOpen} onOpenInBot={noop}
            renderAnchor={(controlsId, anchorRef) => (
              <ActivityInboxRow ref={anchorRef} rowKey="item:fixture" avatar={<BotAvatar bot={fixtureCos} className="size-4 rounded-full" />} title={fixtureCos.name} timestamp={NOW} line={item.title} contextIcon={<CircleHelp className="size-3" aria-hidden />} context="#2910" selected popupExpanded={open} popupControlsId={controlsId} onOpen={() => setOpen((v) => !v)} />
            )}>
            {(commentRef) => <BotItemBody bot={fixtureCos} item={item} commentRef={commentRef} view={view} />}
          </ActivityInboxBotItemPopoverFrame>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4 text-xs text-muted-foreground">
        {inCard ? 'Workspace' : <div className="flex min-h-0 flex-1 flex-col"><BotItemBody bot={fixtureCos} item={item} view={view} nav={nav} /></div>}
      </div>
      <DictationController />
      <Toaster />
    </div>
  )
}
export const real = defineFixture({
  width: 1180,
  setup: () => {
    stubSpeech()
    stubBots([fixtureCos], undefined, { record: (c: any) => { if (/comment/i.test(c.method)) (window as any).__speech.posted.push({ method: c.method, text: c.params?.text, skipped: c.params?.skipped }) } })
    const st = useAppStore.getState()
    const cleanupOn = q.get('cleanup') ? { aiCleanup: true, aiCleanupConsentAgent: resolveDictationCleanupAgent(st.settings!) ?? undefined } : {}
    useAppStore.setState({ settings: { ...st.settings!, voice: { ...st.settings!.voice!, enabled: true, sttModel: 'mock', dictationMode: q.get('hold') ? 'hold' : 'toggle', stopAfterSilenceSeconds: 30, ...cleanupOn } } })
  },
  render: () => <Harness />
})
