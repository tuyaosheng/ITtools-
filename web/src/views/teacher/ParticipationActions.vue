<template>
  <div class="participation">
    <el-dropdown trigger="click" :disabled="busy" @command="(kind: Kind) => $emit('record', kind)">
      <el-button size="small" :disabled="busy">
        课堂表现 <el-icon class="el-icon--right"><ArrowDown /></el-icon>
      </el-button>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item v-for="item in actions" :key="item.kind" :command="item.kind">{{ item.name }}</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
    <div v-for="item in actions" :key="item.kind" class="action">
      <span>{{ item.name }}</span>
      <span>{{ item.count }} 次</span>
      <el-button v-if="item.lastId != null" link size="small" :disabled="busy"
        :aria-label="`撤销一次${item.name}`" @click="$emit('undo', item.lastId)">撤销</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown } from '@element-plus/icons-vue'

type Kind = 'VOLUNTEER_ANSWER' | 'PEER_HELP'
const props = defineProps<{
  student: { answerCount: number; helpCount: number; lastAnswerId: number | null; lastHelpId: number | null }
  busy: boolean
}>()
defineEmits<{ record: [kind: Kind]; undo: [recordId: number] }>()

const actions = computed(() => [
  { kind: 'VOLUNTEER_ANSWER' as const, name: '主动回答', count: props.student.answerCount, lastId: props.student.lastAnswerId },
  { kind: 'PEER_HELP' as const, name: '帮助同学', count: props.student.helpCount, lastId: props.student.lastHelpId },
])
</script>

<style scoped>
.participation { display: flex; flex-direction: column; gap: 4px; }
.participation :deep(.el-dropdown) { align-self: flex-start; }
.action { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.action :deep(.el-button) { margin-left: 0; }
</style>
