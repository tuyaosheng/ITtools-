import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { beforeEach, expect, it, vi } from 'vitest'
import SurveyAiChat from '../SurveyAiChat.vue'
import { api } from '../../api/client'

vi.mock('../../api/client', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn()
  },
  errMsg: (e: any, fallback = '操作失败') => e?.response?.data?.message || fallback
}))

const mockGet = vi.mocked(api.get)
const mockPost = vi.mocked(api.post)

beforeEach(() => {
  mockGet.mockReset()
  mockPost.mockReset()
})

it('sends a complete quick prompt and fills colon-ending prompt into input', async () => {
  mockGet.mockResolvedValue({
    enabled: true,
    available: true,
    active: true,
    title: 'AI 思路助手',
    intro: '先聊思路再发言',
    quickPrompts: ['帮我分析案例一正反理由', '帮我检查这句话：'],
    maxTurns: 5,
    usedTurns: 0,
    messages: []
  })
  mockPost.mockResolvedValue({
    reply: '可以从便利性与丢失风险权衡。',
    usedTurns: 1,
    maxTurns: 5,
    messages: [
      { id: 1, role: 'user', content: '帮我分析案例一正反理由' },
      { id: 2, role: 'assistant', content: '可以从便利性与丢失风险权衡。' }
    ]
  })

  const wrapper = mount(SurveyAiChat, {
    global: { plugins: [ElementPlus] },
    props: {
      lessonId: 10,
      pageId: 20,
      active: true,
      canApply: true,
      preset: { enabled: true, title: 'AI 思路助手', maxTurns: 5 }
    }
  })
  await flushPromises()

  const chips = wrapper.findAll('.prompt-chip')
  expect(chips).toHaveLength(2)
  await chips[0].trigger('click')
  await flushPromises()

  expect(mockPost).toHaveBeenCalledWith('/student/ai/lessons/10/pages/20/chat', {
    message: '帮我分析案例一正反理由'
  })
  expect(wrapper.text()).toContain('可以从便利性与丢失风险权衡。')
  expect(wrapper.text()).toContain('剩余 4 / 5 轮')
  expect(wrapper.text()).toContain('复制回复')

  await wrapper.find('.act-btn.primary').trigger('click')
  expect(wrapper.emitted('apply-reply')?.[0]).toEqual(['可以从便利性与丢失风险权衡。'])

  await chips[1].trigger('click')
  await flushPromises()
  expect(mockPost).toHaveBeenCalledTimes(1)
  expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('帮我检查这句话：')
  wrapper.unmount()
})

it('shows unavailable notice when teacher AI API is not configured', async () => {
  mockGet.mockResolvedValue({
    enabled: true,
    available: false,
    active: true,
    title: 'AI 思路助手',
    intro: '',
    quickPrompts: ['分析案例一'],
    maxTurns: 5,
    usedTurns: 0,
    messages: []
  })

  const wrapper = mount(SurveyAiChat, {
    global: { plugins: [ElementPlus] },
    props: {
      lessonId: 10,
      pageId: 20,
      active: true,
      preset: { enabled: true }
    }
  })
  await flushPromises()

  expect(wrapper.text()).toContain('老师尚未在平台中配置或开启 AI 接口')
  expect(wrapper.find('.prompt-chip').attributes('disabled')).toBeDefined()
  wrapper.unmount()
})
