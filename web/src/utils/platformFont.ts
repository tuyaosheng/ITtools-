export const platformFontSizes = [16, 17, 18, 19, 20]
export const defaultPlatformFontSize = 18

export function applyPlatformFontSize(value?: string) {
  const size = Number(value)
  const fontSize = platformFontSizes.includes(size) ? size : defaultPlatformFontSize
  document.documentElement.style.setProperty('--platform-font-size', `${fontSize}px`)
}
