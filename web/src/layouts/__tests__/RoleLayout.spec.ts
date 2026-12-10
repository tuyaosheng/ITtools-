import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '../../api/client'
import { useAuthStore } from '../../stores/auth'
import RoleLayout from '../RoleLayout.vue'

vi.mock('../../api/client', () => ({ api: { get: vi.fn() } }))
vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/' }), useRouter: () => ({}) }))

afterEach(() => vi.restoreAllMocks())

function mountLayout(pinia: ReturnType<typeof createPinia>, menuInDrawer = false) {
  return mount(RoleLayout, {
    props: { brand: '教学平台', menu: [], menuInDrawer },
    global: {
      plugins: [pinia],
      renderStubDefaultSlot: true,
      stubs: {
        ElContainer: true, ElAside: true, ElMenu: true, ElMenuItem: true, ElBadge: true,
        ElDrawer: true, ElHeader: true, ElMain: true,
        ElButton: true, ElDropdown: { template: '<div><slot /><slot name="dropdown" /></div>' },
        ElDropdownMenu: true, ElDropdownItem: true, RouterView: true,
        UserAvatar: true, ProfileDialog: true, ChangePasswordDialog: true
      }
    }
  })
}

it.each([
  { mobile: false, role: 'STUDENT', setting: 'false', visible: false },
  { mobile: true, role: 'STUDENT', setting: 'false', visible: false },
  { mobile: false, role: 'STUDENT', setting: 'true', visible: true },
  { mobile: true, role: 'STUDENT', setting: 'true', visible: true },
  { mobile: false, role: 'TEACHER', setting: 'false', visible: true }
])('shows the password entry as $visible for $role (mobile=$mobile, setting=$setting)', async ({ mobile, role, setting, visible }) => {
  const media = window.matchMedia('(max-width: 768px)')
  vi.spyOn(window, 'matchMedia').mockReturnValue({ ...media, matches: mobile })
  vi.mocked(api.get).mockResolvedValue({ schoolName: '', studentAllowPasswordChange: setting })

  const pinia = createPinia()
  useAuthStore(pinia).user = { userId: 1, name: '测试用户', role, permissions: [] }
  const wrapper = mountLayout(pinia)

  await flushPromises()
  expect(wrapper.text().includes('修改密码')).toBe(visible)
  wrapper.unmount()
})

it('keeps the desktop menu drawer closed until the menu button is clicked', async () => {
  const media = window.matchMedia('(max-width: 768px)')
  vi.spyOn(window, 'matchMedia').mockReturnValue({ ...media, matches: false })
  const wrapper = mountLayout(createPinia(), true)

  const menuButton = wrapper.get('button[aria-label="平台目录"]')
  expect(wrapper.find('.role-layout__aside').exists()).toBe(false)
  expect(menuButton.attributes('aria-expanded')).toBe('false')

  await menuButton.trigger('click')
  expect(menuButton.attributes('aria-expanded')).toBe('true')
  wrapper.unmount()
})
