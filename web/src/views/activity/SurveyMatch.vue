<template>
  <div class="match">
    <p>把卡片拖到对应位置，也可以先点卡片，再点位置。</p>
    <div class="cards">
      <button v-for="(label, i) in options" :key="i" type="button" draggable="true"
        :class="{ picked: selected === letter(i), placed: choices.includes(letter(i)) }" :aria-pressed="selected === letter(i)"
        @dragstart="startDrag($event, letter(i))" @dragend="selected = ''" @click="select(letter(i))">{{ label }}</button>
    </div>
    <div v-for="(slot, i) in slots" :key="i" class="slot">
      <span>{{ slot }}</span>
      <button type="button" :class="{ filled: choices[i] !== '_' }"
        @dragover.prevent @drop.prevent="drop($event, i)" @click="place(i, selected)">
        {{ options[choices[i].charCodeAt(0) - 65] || '放入一张卡片' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ options: string[]; slots: string[]; modelValue: string }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()
const selected = ref('')
const letter = (i: number) => String.fromCharCode(65 + i)
const choices = computed(() => props.modelValue.padEnd(props.slots.length, '_').slice(0, props.slots.length))

function select(card: string) {
  selected.value = selected.value === card ? '' : card
}

function startDrag(event: DragEvent, card: string) {
  if (!event.dataTransfer) return
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', card)
  selected.value = card
}

function drop(event: DragEvent, index: number) {
  const card = event.dataTransfer?.getData('text/plain')
  if (card && card === selected.value) place(index, card)
}

function place(index: number, card: string) {
  if (card && (card.length !== 1 || !props.options[card.charCodeAt(0) - 65])) return
  const next = choices.value.split('')
  const old = card ? next.indexOf(card) : -1
  if (old >= 0) next[old] = '_'
  next[index] = card || '_'
  emit('update:modelValue', next.join(''))
  selected.value = ''
}
</script>

<style scoped>
.match { width: 100%; display: grid; gap: 8px; }
.match p { margin: 0; line-height: 1.5; }
.cards { display: flex; flex-wrap: wrap; gap: 6px; }
.match button { border: 1px solid var(--el-border-color); border-radius: 6px; padding: 6px 10px; background: var(--el-bg-color); color: var(--el-text-color-primary); cursor: pointer; }
.cards button { cursor: grab; }
.cards .placed { opacity: .65; }
.match .picked, .match .filled { border-color: var(--el-color-primary); background: var(--el-color-primary-light-9); opacity: 1; }
.slot { display: grid; gap: 4px; padding: 7px 9px; border: 1px dashed var(--el-border-color); border-radius: 6px; }
.slot span { font-weight: 600; line-height: 1.4; }
</style>
