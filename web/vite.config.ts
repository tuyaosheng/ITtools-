import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'

const sourceDir = fileURLToPath(new URL('./src/', import.meta.url)).replaceAll('\\', '/')

export default defineConfig({
  plugins: [vue()],
  css: {
    postcss: {
      plugins: [{
        postcssPlugin: 'platform-font-size',
        Declaration(decl) {
          if (decl.prop !== 'font-size' && !/^--.*font-size(?:-|$)/.test(decl.prop)) return
          const file = decl.source?.input.file?.replaceAll('\\', '/') || ''
          if (!file.toLowerCase().startsWith(sourceDir.toLowerCase()) && !file.endsWith('/element-plus/dist/index.css')) return
          // Scale existing text sizes from the platform's former 16px base. Layout dimensions and authored content retain their units.
          const size = /^(\d+(?:\.\d+)?)px$/.exec(decl.value)
          if (size) decl.value = `${Number(size[1]) / 16}rem`
        }
      }]
    }
  },
  server: {
    port: 5003,
    proxy: {
      '/api': 'http://localhost:8300',
      '/courseware': 'http://localhost:8300',
      '/site/': 'http://localhost:8300',
      // 课堂实时通道：后端只接受同源 WebSocket，开发代理时把 Origin 改写为后端地址
      '/ws': {
        target: 'http://localhost:8300',
        ws: true,
        changeOrigin: true,
        headers: { Origin: 'http://localhost:8300' }
      }
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts']
  }
})
