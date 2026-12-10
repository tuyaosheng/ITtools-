import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import RichEditor from '../RichEditor.vue'
import { renderEditableCourseMedia } from '../../utils/courseMedia'
import { safeHtml } from '../../utils/format'

it('formats only selected text across paragraphs without replacing existing markup', async () => {
  const editor = mount(RichEditor, {
    attachTo: document.body,
    props: { courseId: 1, modelValue: '<p>前<strong>选中</strong></p><p>文字后</p>' }
  })
  const area = editor.get('.area')
  const range = document.createRange()
  range.setStart(area.get('strong').element.firstChild!, 0)
  range.setEnd(area.findAll('p')[1].element.firstChild!, 2)
  window.getSelection()!.addRange(range)
  await area.trigger('mouseup')
  await editor.get('select[aria-label="字号"]').setValue('24')

  const updates = editor.emitted('update:modelValue')!
  expect(updates[updates.length - 1]).toEqual([
    '<p>前<strong><span style="font-size: 24px;">选中</span></strong></p><p><span style="font-size: 24px;">文字</span>后</p>'
  ])
  window.getSelection()!.removeAllRanges()
  editor.unmount()
})

it.each(['img', 'video'])('preserves course-media references and saved layout for %s', async (tag) => {
  const editor = mount(RichEditor, {
    props: { courseId: 1, modelValue: `<${tag} src="{{媒体:课堂资源}}" height="480"></${tag}>` }
  })
  const media = editor.get(tag)
  await media.trigger('pointerdown')
  await editor.get('select[aria-label="媒体宽度"]').setValue('60%')
  await editor.get('select[aria-label="媒体对齐"]').setValue('right')
  const updates = editor.emitted<[string]>('update:modelValue')!
  const [saved] = updates[updates.length - 1]
  expect(saved).toContain('src="{{媒体:课堂资源}}"')
  const rendered = document.createElement('template')
  rendered.innerHTML = safeHtml(renderEditableCourseMedia(saved, 1))
  const shown = rendered.content.querySelector<HTMLElement>(tag)!
  expect(shown.style.width).toBe('60%')
  expect(shown.style.height).toBe('auto')
  expect(shown.style.display).toBe('block')
  expect(shown.style.marginLeft).toBe('auto')
  expect(shown.style.marginRight).toBe('0px')
  editor.unmount()
})

it.each(['img', 'video'])('drags %s in front of an earlier paragraph and saves the new order', async (tag) => {
  const media = `<${tag} src="{{媒体:课堂资源}}" style="width: 60%"></${tag}>`
  const editor = mount(RichEditor, {
    props: { courseId: 1, modelValue: `<p>第一段</p><p>第二段</p><figure>${media}<figcaption>说明</figcaption></figure>` }
  })
  const paragraph = editor.get('p')
  vi.spyOn(paragraph.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 200, 40))
  const dataTransfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' }
  const item = editor.get(tag)
  await item.trigger('pointerdown')
  await (tag === 'img' ? item : editor.get('.media-handle')).trigger('dragstart', { dataTransfer })
  await paragraph.trigger('dragover', { dataTransfer, clientY: 110 })
  expect(dataTransfer.dropEffect).toBe('move')
  expect(editor.find('.media-drop-line').exists()).toBe(true)
  await paragraph.trigger('drop', { dataTransfer, clientY: 110 })

  expect(editor.find('.media-drop-line').exists()).toBe(false)
  const [saved] = editor.emitted<[string]>('update:modelValue')![0]
  expect(saved).toMatch(/^<figure>.*<figcaption>说明<\/figcaption><\/figure><p>第一段<\/p><p>第二段<\/p>$/)
  expect(saved).toContain('src="{{媒体:课堂资源}}" style="width: 60%"')
  editor.unmount()
})
