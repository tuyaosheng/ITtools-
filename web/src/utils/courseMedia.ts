const mediaPrefix = (courseId: number) => `/api/classroom/courses/${courseId}/media/`
const mediaAttributes = ['src', 'href', 'poster'] as const

function encodeMediaName(name: string) {
  return encodeURIComponent(name).replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase())
}

export function resolveCourseMedia(html: string, courseId?: number, revision?: number): string {
  if (!courseId) return html
  return html.replace(/\{\{媒体:([^}]+)\}\}/g, (match, raw: string) => {
    const name = raw.trim()
    if (!name) return match
    return mediaPrefix(courseId) + encodeMediaName(name) + (revision ? `?v=${revision}` : '')
  })
}

function transformMediaAttributes(root: ParentNode, transform: (value: string) => string) {
  for (const el of root.querySelectorAll('[src], [href], [poster]')) {
    for (const attr of mediaAttributes) {
      const old = el.getAttribute(attr)
      if (old == null) continue
      const value = transform(old)
      if (value !== old) el.setAttribute(attr, value)
    }
  }
}

export function renderEditableCourseMedia(html: string, courseId?: number, revision?: number): string {
  if (!courseId || !html.includes('{{媒体:')) return html
  // 在惰性模板里解析属性。调用方仍会在插入页面前清理 HTML。
  const template = document.createElement('template')
  template.innerHTML = html
  transformMediaAttributes(template.content, value => resolveCourseMedia(value, courseId, revision))
  return template.innerHTML
}

export function editableCourseHtml(area: HTMLElement, courseId?: number, details?: WeakMap<HTMLDetailsElement, boolean>): string {
  if (!courseId) return area.innerHTML
  const copy = area.cloneNode(true) as HTMLElement
  const clonedDetails = copy.querySelectorAll('details')
  area.querySelectorAll('details').forEach((el, i) => {
    const original = details?.get(el)
    if (original != null) clonedDetails[i].open = original
  })
  const prefix = mediaPrefix(courseId)
  transformMediaAttributes(copy, value => {
    try {
      const url = new URL(value, location.origin)
      if (url.origin !== location.origin || !url.pathname.startsWith(prefix)) return value
      const name = decodeURIComponent(url.pathname.slice(prefix.length))
      if (name && !/[\r\n}]/.test(name)) return `{{媒体:${name}}}`
    } catch {
      // URL 或编码尚未写完时，保留教师正在编辑的内容。
    }
    return value
  })
  return copy.innerHTML
}
