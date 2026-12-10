import { shallowRef } from 'vue'

export const imagePreview = shallowRef<{ src: string; alt: string }>()

export function openImagePreview(src: string, alt: string) {
  if (src) imagePreview.value = { src, alt }
}
