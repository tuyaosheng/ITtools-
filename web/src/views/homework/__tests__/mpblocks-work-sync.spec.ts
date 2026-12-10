import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'

type Snapshot = { revision: number }
type SyncOptions = {
  ready: () => boolean
  capture: () => Snapshot
  save: (snapshot: Snapshot) => Promise<unknown>
  submit: (snapshot: Snapshot) => Promise<unknown>
  state: (stage: string, value?: unknown) => void
}
type WorkSync = { change: (submit: boolean) => void; submit: () => Promise<void> }
const script = readFileSync('public/mpblocks/js/work-sync.js', 'utf8')
const editorWindow = {} as { createMpWorkSync: (options: SyncOptions) => WorkSync }
new Function('window', script)(editorWindow)

afterEach(() => vi.useRealTimers())

function setup() {
  vi.useFakeTimers()
  let revision = 0
  const save = vi.fn<SyncOptions['save']>().mockResolvedValue(undefined)
  const submit = vi.fn<SyncOptions['submit']>().mockResolvedValue(undefined)
  const state = vi.fn()
  const sync = editorWindow.createMpWorkSync({ ready: () => true, capture: () => ({ revision }), save, submit, state })
  return { sync, save, submit, state, change: (shouldSubmit: boolean) => { revision += 1; sync.change(shouldSubmit) } }
}

it('saves positions without submitting and debounces program changes into one submission', async () => {
  const { change, save, submit } = setup()
  await vi.advanceTimersByTimeAsync(6000)
  expect(save).not.toHaveBeenCalled()
  change(false)
  await vi.advanceTimersByTimeAsync(3000)
  expect(save).toHaveBeenCalledWith({ revision: 1 }, false)
  expect(submit).not.toHaveBeenCalled()
  change(true)
  await vi.advanceTimersByTimeAsync(1000)
  change(true)
  await vi.advanceTimersByTimeAsync(3000)
  expect(save).toHaveBeenCalledTimes(2)
  expect(submit.mock.calls).toEqual([[{ revision: 3 }, false]])
})

it('submits the newest revision when edits arrive while a draft is saving', async () => {
  const { change, save, submit } = setup()
  let finishSave!: () => void
  save.mockImplementationOnce(() => new Promise<void>(resolve => { finishSave = resolve }))
  change(true)
  await vi.advanceTimersByTimeAsync(3000)
  change(true)
  await vi.advanceTimersByTimeAsync(3000)
  expect(save).toHaveBeenCalledTimes(1)
  finishSave()
  await vi.advanceTimersByTimeAsync(3000)
  expect(save).toHaveBeenCalledTimes(2)
  expect(submit.mock.calls).toEqual([[{ revision: 2 }, false]])
})

it('retries a temporary submit failure after the draft has already been saved', async () => {
  const { change, save, submit, state } = setup()
  submit.mockRejectedValueOnce(Object.assign(new Error('network'), { retryable: true }))
  change(true)
  await vi.advanceTimersByTimeAsync(3000)
  expect(state).toHaveBeenCalledWith('error', expect.objectContaining({ stage: 'submit' }))
  await vi.advanceTimersByTimeAsync(5000)
  expect(save).toHaveBeenCalledTimes(1)
  expect(submit).toHaveBeenCalledTimes(2)
  expect(state).toHaveBeenCalledWith('submitted', expect.anything())
})

it('uses the same queued submission when the student submits before the timer fires', async () => {
  const { change, sync, save, submit } = setup()
  change(true)
  await sync.submit()
  await vi.advanceTimersByTimeAsync(6000)
  expect(save).toHaveBeenCalledTimes(1)
  expect(submit.mock.calls).toEqual([[{ revision: 1 }, false]])
})
