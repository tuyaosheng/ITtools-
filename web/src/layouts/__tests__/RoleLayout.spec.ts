import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '../../api/client'
import { useAuthStore } from '../../stores/auth'
import RoleLayout from '../RoleLayout.vue'

vi.mock('../../api/client', () => ({ api: { get: vi.fn() } }))
vi.mock('vue-router', () => ({ useRoute: () => ({ path: '/' }), useRouter: () => ({}) }))

afterEach(() => vi.restoreAllMocks())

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
  const wrapper = mount(RoleLayout, {
    props: { brand: '教学平台', menu: [] },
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

  await flushPromises()
  expect(wrapper.text().includes('修改密码')).toBe(visible)
  wrapper.unmount()
})
