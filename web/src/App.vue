<template>
  <router-view />
  <ImagePreviewDialog />
</template>

<script setup lang="ts">
import { onMounted, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import ImagePreviewDialog from './components/ImagePreviewDialog.vue'
import { api } from './api/client'
import { applyPlatformFontSize } from './utils/platformFont'

onMounted(async () => {
  try {
    const settings = await api.get<{ fontSize?: string }>('/public/settings')
    applyPlatformFontSize(settings.fontSize)
  } catch {
    // 请求失败时继续使用样式表里的默认字号。
  }
})

// 学生端（含登录页）用完整的手账装饰，教师端/管理后台用素净版
const route = useRoute()
watchEffect(() => {
  const staff = route.path.startsWith('/teacher') || route.path.startsWith('/admin')
  document.body.classList.toggle('hb-staff', staff)
  document.body.classList.toggle('hb-student', !staff)
})
</script>
