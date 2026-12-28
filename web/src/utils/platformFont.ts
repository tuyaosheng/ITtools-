export const platformFontSizes = [16, 18, 19, 20, 21, 22, 24]
export const defaultPlatformFontSize = 20

export function applyPlatformFontSize(value?: string) {
  const size = Number(value)
  const fontSize = platformFontSizes.includes(size) ? size : defaultPlatformFontSize
  document.documentElement.style.setProperty('--platform-font-size', `${fontSize}px`)
}
