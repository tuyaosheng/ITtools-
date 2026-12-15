import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { expect, it, vi } from 'vitest'
import FloatingTask from '../FloatingTask.vue'

it('keeps answers mounted and remembers the moved and resized task separately per workspace', async () => {
  const storageKey = 'test.taskWin'
  const render = () => mount(FloatingTask, {
    props: { title: '练习', storageKey },
    global: { plugins: [ElementPlus] },
    slots: { default: '<input />' }
  })
  const w = render()
  const frame = w.get('aside').element as HTMLElement
  frame.setPointerCapture = vi.fn()
  const start = parseInt(frame.style.left)
  const width = parseInt(frame.style.width)
  const drag = async (selector: string, clientX: number) => {
    await w.get(selector).trigger('pointerdown', { pointerId: 1, button: 0, clientX: 0, clientY: 0 })
    await w.get('aside').trigger('pointermove', { pointerId: 1, clientX, clientY: 0 })
    await w.get('aside').trigger('pointerup', { pointerId: 1 })
  }
  await w.get('input').setValue('answer')
  await drag('.task-head', -120)
  await drag('.rz-e', 60)
  expect(frame.style.left).toBe(start - 120 + 'px')
  expect(frame.style.width).toBe(width + 60 + 'px')
  await w.findAll('button')[1].trigger('click')
  expect(w.get('.task-body').isVisible()).toBe(false)
  await w.get('button').trigger('click')
  expect(w.get('input').element.value).toBe('answer')
  w.unmount()
  const restored = render()
  expect((restored.get('aside').element as HTMLElement).style.left).toBe(start - 120 + 'px')
  await restored.findAll('button')[0].trigger('click')
  expect((restored.get('aside').element as HTMLElement).style.left).toBe(start + 'px')
  restored.unmount()
  localStorage.removeItem(storageKey)
})

it('opens a docked worksheet, detaches on drag and docks again on reset', async () => {
  const storageKey = 'test.docked'
  const w = mount(FloatingTask, {
    props: { title: '任务一', storageKey, startDocked: true },
    global: { plugins: [ElementPlus] }
  })
  const panel = w.get('aside')
  const el = panel.element as HTMLElement
  el.setPointerCapture = vi.fn()
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(600, 40, 360, 500))
  expect(panel.classes()).toContain('docked')
  expect(w.get('.task-body').isVisible()).toBe(true)
  await w.get('.task-head').trigger('pointerdown', { pointerId: 1, button: 0, clientX: 630, clientY: 50 })
  await panel.trigger('pointermove', { pointerId: 1, clientX: 530, clientY: 60 })
  await panel.trigger('pointerup', { pointerId: 1 })
  expect(panel.classes()).not.toContain('docked')
  expect(el.style.left).toBe('500px')
  await w.findAll('button')[0].trigger('click')
  expect(panel.classes()).toContain('docked')
  expect(el.style.left).toBe('')
  w.unmount()
  localStorage.removeItem(storageKey)
})
