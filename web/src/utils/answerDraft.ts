type Answer = string | number | boolean | string[] | null

export function readAnswerDraft(key: string) {
  if (!key) return null
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return value && typeof value === 'object' ? value as Record<string, Answer> : null
  } catch {
    return null
  }
}

export function writeAnswerDraft(key: string, answers: Record<string, Answer> | null) {
  if (!key) return
  try {
    if (answers) localStorage.setItem(key, JSON.stringify(answers))
    else localStorage.removeItem(key)
  } catch {
    // The browser can disable storage. Submitting still uses the server.
  }
}
