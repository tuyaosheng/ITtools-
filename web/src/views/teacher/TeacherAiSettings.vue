<template>
  <el-card shadow="never" class="settings" v-loading="loading">
    <template #header>我的 AI 设置</template>
    <el-alert v-if="error" :title="error" type="warning" :closable="false" show-icon />
    <template v-if="status">
      <el-alert v-if="!status.enabled" title="管理员已关闭 AI 教学。你仍可以先保存个人配置。" type="info" :closable="false" />
      <el-form label-position="top">
        <el-form-item label="AI 配置来源">
          <el-radio-group v-model="usePersonal">
            <el-radio :value="false">使用学校配置</el-radio>
            <el-radio :value="true">使用我的配置</el-radio>
          </el-radio-group>
        </el-form-item>
        <template v-if="usePersonal">
          <el-form-item label="模型服务地址（OpenAI 兼容 HTTPS 接口）">
            <el-select v-model="baseUrl" filterable allow-create default-first-option class="full"
              placeholder="选择常用服务，或直接粘贴第三方接口地址（如 https://.../v1）">
              <el-option v-for="provider in status.providers" :key="provider" :label="provider" :value="provider" />
            </el-select>
            <div class="note">支持 DeepSeek 及任意 OpenAI 兼容的第三方 HTTPS 接口地址（填到 /v1 或直接粘贴完整 /chat/completions 均可）。</div>
          </el-form-item>
          <el-form-item label="模型 ID">
            <el-input v-model="model" maxlength="200" placeholder="填写服务商提供的模型 ID，如 deepseek-chat" />
          </el-form-item>
          <el-form-item label="个人 API Key">
            <el-input v-model="apiKey" type="password" autocomplete="new-password" maxlength="512"
              :placeholder="keepsSavedKey ? '已保存，留空继续使用' : '填写该服务商的 API Key'" />
            <div class="note">保存后只显示配置状态。更换服务地址时，请填写对应的新 Key。</div>
          </el-form-item>
        </template>
        <el-alert v-else-if="status.enabled && !status.globalConfigured" title="学校尚未配置共享模型，可以选择使用你的配置。" type="info" :closable="false" />
        <div class="actions">
          <el-button type="primary" :loading="saving" :disabled="invalid" @click="save">保存设置</el-button>
          <el-button v-if="canTest" :loading="testing" :disabled="saving" @click="testAi">测试连接</el-button>
          <el-button v-if="status.hasApiKey" :disabled="saving || testing" @click="clear">清除个人配置</el-button>
        </div>
        <el-alert v-if="testMsg" :title="testMsg" :type="testOk ? 'success' : 'error'" :closable="false" show-icon class="mt" />
      </el-form>
    </template>
  </el-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api, errMsg } from '../../api/client'

type Status = {
  enabled: boolean; globalConfigured: boolean; usePersonal: boolean
  baseUrl: string | null; model: string | null; hasApiKey: boolean; providers: string[]
}

const endpoint = '/teacher/ai/settings'
const status = ref<Status>()
const loading = ref(false)
const saving = ref(false)
const testing = ref(false)
const testMsg = ref('')
const testOk = ref(false)
const error = ref('')
const usePersonal = ref(false)
const baseUrl = ref('')
const model = ref('')
const apiKey = ref('')

const normUrl = (u: string) => u.trim().replace(/\/+$/, '').replace(/\/chat\/completions$/i, '').replace(/\/+$/, '')
const keepsSavedKey = computed(() => !!status.value?.hasApiKey && normUrl(baseUrl.value) === normUrl(status.value.baseUrl || ''))
const invalid = computed(() => usePersonal.value && (!baseUrl.value.trim() || !model.value.trim() || (!keepsSavedKey.value && !apiKey.value.trim())))
const canTest = computed(() => !!status.value?.enabled && (status.value.usePersonal ? status.value.hasApiKey : status.value.globalConfigured))

function apply(saved: Status) {
  status.value = saved
  usePersonal.value = saved.usePersonal
  baseUrl.value = saved.baseUrl || ''
  model.value = saved.model || ''
  apiKey.value = ''
}

async function load() {
  loading.value = true
  try { apply(await api.get(endpoint)) }
  catch (err) { error.value = errMsg(err, '无法加载 AI 设置') }
  finally { loading.value = false }
}

async function save() {
  saving.value = true
  error.value = ''
  try {
    const payload = usePersonal.value ? { usePersonal: true, baseUrl: baseUrl.value, model: model.value, apiKey: apiKey.value } : { usePersonal: false }
    apply(await api.put(endpoint, payload))
    ElMessage.success('AI 设置已保存')
  } catch (err) {
    error.value = errMsg(err, '保存失败')
  } finally {
    saving.value = false
  }
}

async function clear() {
  try { await ElMessageBox.confirm('清除后使用学校配置。再次启用个人配置时需要重新填写 Key。', '清除个人 AI 配置') }
  catch { return }
  saving.value = true
  error.value = ''
  try {
    await api.del(endpoint)
    apply(await api.get(endpoint))
    ElMessage.success('个人配置已清除')
  } catch (err) {
    error.value = errMsg(err, '清除失败')
  } finally {
    saving.value = false
  }
}

async function testAi() {
  testing.value = true
  testMsg.value = ''
  try {
    const res: any = await api.post('/teacher/ai/test', {})
    testOk.value = true
    testMsg.value = `连接成功（${res.host} · ${res.model}）：${res.reply || '响应正常'}`
  } catch (err) {
    testOk.value = false
    testMsg.value = errMsg(err, '连接测试失败')
  } finally {
    testing.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.settings { max-width: 630px; }
.full { width: 100%; }
.el-alert + .el-form { margin-top: 14px; }
.actions { margin-top: 16px; display: flex; gap: 8px; flex-wrap: wrap; }
.mt { margin-top: 12px; }
.note { color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.5; margin-top: 4px; }
</style>
