<template>
  <el-form-item label="组数">
    <el-input-number v-model="settings.groupCount" :min="0" :max="30" :precision="0" :value-on-clear="0"
      aria-label="组数" @change="closeIfNoGroups" />
    <span class="hint">0 表示不预设小组</span>
  </el-form-item>
  <el-form-item label="每组人数上限">
    <el-input-number v-model="settings.maxSize" :min="0" :max="100" :precision="0" :value-on-clear="0"
      aria-label="每组人数上限" />
    <span class="hint">0 表示不限</span>
  </el-form-item>
  <el-form-item label="开放选组">
    <el-switch v-model="settings.joinOpen" :disabled="!settings.groupCount" aria-label="开放选组" />
  </el-form-item>
</template>

<script setup lang="ts">
const settings = defineModel<{ groupCount: number; maxSize: number; joinOpen: boolean }>({ required: true })

function closeIfNoGroups() {
  if (!settings.value.groupCount) settings.value.joinOpen = false
}
</script>

<style scoped>
.hint { margin-left: 10px; color: var(--el-text-color-secondary); font-size: 12px; }
</style>
