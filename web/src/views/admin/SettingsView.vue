<template>
  <el-card shadow="never">
    <template #header><span>系统参数设置</span></template>
    <el-form v-loading="loading" :model="form" label-width="11rem" :label-position="isMobile ? 'top' : 'right'" class="form">
      <el-divider content-position="left">AI 辅助教学</el-divider>
      <el-form-item label="启用 AI 教学">
        <el-switch v-model="aiEnabled" />
        <el-tag v-if="aiStatus" class="ai-tag" :type="!aiStatus.enabled ? 'info' : aiStatus.configured ? 'success' : 'warning'">
          {{ !aiStatus.enabled ? '已关闭' : aiStatus.configured ? '已开启 · 配置齐全' : '已开启 · 等待模型配置' }}
        </el-tag>
        <Hint>关闭并保存后，教师端停止生成和发布 AI 评语，学生端隐藏已发布的 AI 评语。原有评分和教师评语照常使用。</Hint>
      </el-form-item>
      <el-form-item label="模型 ID">
        <el-input v-model="form['ai.model']" maxlength="200" class="w420" :placeholder="aiStatus?.defaultModel || '填写服务商提供的模型 ID'" />
      </el-form-item>
      <el-form-item label="模型服务地址">
        <el-input :model-value="aiStatus?.baseUrl || ''" readonly class="w420" placeholder="在服务器配置 ITTOOLS_AI_BASE_URL" />
      </el-form-item>
      <el-form-item label="API Key">
        <el-tag :type="aiStatus?.hasApiKey ? 'success' : 'info'">{{ aiStatus?.hasApiKey ? '服务器已配置' : '服务器未配置' }}</el-tag>
        <Hint>在启动平台的服务器进程中设置 ITTOOLS_AI_API_KEY 和 ITTOOLS_AI_BASE_URL，重启后这里会显示配置状态。</Hint>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :loading="savingAi" :disabled="!aiStatus" @click="saveAi">保存 AI 设置</el-button>
      </el-form-item>

      <el-divider content-position="left">基本</el-divider>
      <el-form-item label="平台名称">
        <el-input v-model="form['school.name']" maxlength="30" show-word-limit placeholder="信息科技教学辅助平台" />
        <Hint>显示在登录页标题、左侧栏和浏览器标签上，保存后刷新页面生效。</Hint>
      </el-form-item>
      <el-form-item label="平台字号">
        <el-select v-model="fontSize" aria-label="平台字号" class="w200">
          <el-option v-for="size in platformFontSizes" :key="size" :value="size"
            :label="size === defaultPlatformFontSize ? `${size} px（默认）` : `${size} px`" />
        </el-select>
        <Hint>保存后本机立即生效，其他设备刷新页面后生效。</Hint>
      </el-form-item>
      <el-form-item label="工作模式">
        <el-radio-group v-model="form['login.mode']">
          <el-radio value="NORMAL">正常教学模式</el-radio>
          <el-radio value="OPEN_CLASS">公开课模式</el-radio>
          <el-radio value="XJH">学号+密码模式</el-radio>
          <el-radio value="FIXED_SEAT">班级+姓名+固定机位模式</el-radio>
        </el-radio-group>
        <Hint>正常：班级+姓名+密码登录；公开课：学生登录后直接进入当前课堂；学号模式：仅显示学号登录；
          固定机位：班级+姓名登录，已启用固定机位的班级须在绑定机位登录（在“固定机位”中配置）。</Hint>
      </el-form-item>

      <el-divider content-position="left">文件</el-divider>
      <el-form-item label="禁止上传的扩展名">
        <el-input v-model="form['upload.blockedExtensions']" placeholder="逗号分隔，如 exe,bat" />
      </el-form-item>
      <el-form-item label="单文件上限 (MB)">
        <el-input-number v-model="uploadMax" :min="1" :max="200" />
      </el-form-item>
      <el-form-item label="学生网盘容量 (MB)">
        <el-input-number v-model="diskQuota" :min="1" :max="10240" />
      </el-form-item>

      <el-form-item label="学生单处登录">
        <el-switch v-model="singleLogin" />
      </el-form-item>
      <el-form-item v-if="singleLogin" label="重复登录时">
        <el-radio-group v-model="form['login.singleMode']">
          <el-radio value="KICK_OLD">新登录让旧电脑下线</el-radio>
          <el-radio value="KEEP_FIRST">先登录的占用，别的电脑登不上</el-radio>
        </el-radio-group>
        <Hint>“先登录的占用”：账号在一台电脑上登录后，别的电脑用这个账号登录会被拒绝；同一台电脑关了浏览器或重启后可以重新登录。
          学生要换电脑时，老师在“我的班级”或课堂控制台点“强制下线”；学生点“退出”、或关掉浏览器约 30 分钟后也会自动放开。</Hint>
      </el-form-item>
      <el-divider content-position="left">教学</el-divider>
      <el-form-item label="允许作业补交">
        <el-switch v-model="allowLate" />
      </el-form-item>
      <el-form-item label="敏感词过滤">
        <el-input v-model="form['interact.sensitiveWords']" type="textarea" :rows="3"
          placeholder="多个用逗号分隔" />
      </el-form-item>

      <el-divider content-position="left">登录页与学生权限</el-divider>
      <el-form-item label="登录页公告">
        <el-input v-model="form['site.notice']" type="textarea" :rows="3" maxlength="1000" show-word-limit placeholder="显示在登录页" />
      </el-form-item>
      <el-form-item label="班级姓名免密登录">
        <el-switch v-model="studentNoPassword" />
        <Hint>开启后，学生在登录页选学年、班级、姓名，直接点登录，不用输密码；适合机房上课快速登录。
          只放开“班级姓名”这一种方式，学号登录、教师、管理员仍要密码。学生能冒用同学的名字登录，必要时配合“学生单处登录”和课堂考勤核对。</Hint>
      </el-form-item>
      <el-form-item label="学生改密码">
        <el-switch v-model="studentPassword" />
      </el-form-item>
      <el-form-item label="学生传头像">
        <el-switch v-model="studentAvatar" />
      </el-form-item>

      <el-divider content-position="left">第三方程序登录</el-divider>
      <el-form-item label="开启">
        <el-switch v-model="ssoEnabled" />
      </el-form-item>
      <el-form-item label="签名密钥">
        <el-input :model-value="form['sso.secret'] || '（未生成）'" readonly class="w420">
          <template #append><el-button @click="newSecret">生成新密钥</el-button></template>
        </el-input>
      </el-form-item>
      <el-form-item label="接入说明">
        <Hint>
          链接格式：<code>{{ origin }}/api/auth/sso?u=学号&amp;t=当前Unix秒&amp;s=签名[&amp;r=/student/页面]</code><br>
          签名：<code>s = HMAC-SHA256(密钥, 学号 + "|" + t)</code> 的小写十六进制。链接 5 分钟内有效，只能使用一次；登录后进入学生首页（或 r 指定的学生页面）。<br>
          密钥只保存在服务器和第三方系统中，不要放在网页里；生成新密钥后旧密钥立即失效。
        </Hint>
      </el-form-item>

      <el-divider content-position="left">网络控制器（CTR）</el-divider>
      <el-form-item label="启用">
        <el-switch v-model="netEnabled" />
      </el-form-item>
      <el-form-item label="控制器地址">
        <el-input v-model="form['net.ctrUrl']" placeholder="http://127.0.0.1:8770" class="w420" />
        <Hint>网络控制器主控端的 HTTP 接口地址。本平台与控制器在同一台电脑时用 127.0.0.1；不在同一台时，控制器的 api_host 要设为 0.0.0.0，这里填教师机 IP。这是全局控制器，每个机房有自己的控制器时，到“机房模型”里给机房单独设置，没设置的机房用这里的。</Hint>
      </el-form-item>
      <el-form-item label="访问令牌">
        <el-input v-model="form['net.ctrToken']" type="password" show-password placeholder="未设置可留空" class="w420" />
      </el-form-item>
      <el-form-item label="测试">
        <el-button :loading="testing" @click="testNet">保存并测试连接</el-button>
        <span v-if="netResult" class="tip inline" :class="netResult.ok ? 'ok' : 'bad'">
          {{ netResult.ok ? `连接成功：${netResult.agents} 台被控端，在线 ${netResult.online} 台` : (netResult.error || '连接失败') }}
        </span>
      </el-form-item>

      <el-divider content-position="left">内置 MQTT 服务器（代替 SIoT）</el-divider>
      <el-form-item label="启用">
        <el-switch v-model="mqttEnabled" />
        <span v-if="mqtt" class="tip inline" :class="mqtt.running ? 'ok' : 'bad'">
          {{ mqtt.running ? `运行中，端口 ${mqtt.port}，在线设备 ${mqtt.clients} 个` : (mqtt.error || '未运行') }}
        </span>
        <Hint>掌控板在 Mind+ 里物联网平台选 SIoT，服务器地址填本机 IP，端口、账号、密码填下面的。每节课开课时自动生成一个项目名（如 B81_1115_2029），
          课程页面里写 {{ '{' + '{MQTT项目}' + '}' }} 会显示成本节课的项目名；消息按课堂分开保存，不用下课清理。学生和老师在“物联网消息”页面、课堂控制台“物联网消息”里看。
          本机还开着 SIoT 时会占用 1883 端口，先关掉 SIoT。</Hint>
      </el-form-item>
      <el-form-item label="端口">
        <el-input v-model="form['mqtt.port']" class="w200" />
      </el-form-item>
      <el-form-item label="账号">
        <el-input v-model="form['mqtt.username']" class="w200" />
      </el-form-item>
      <el-form-item label="密码">
        <el-input v-model="form['mqtt.password']" class="w200" />
      </el-form-item>

      <el-divider content-position="left">图形化编程</el-divider>
      <el-form-item label="默认运行方式">
        <el-radio-group v-model="form['mpblocks.runMode']">
          <el-radio value="HARDWARE">有实物（上传到板子）</el-radio>
          <el-radio value="SIM">没有实物（模拟运行）</el-radio>
        </el-radio-group>
        <Hint>学生打开图形化编程时默认用哪种方式运行程序。有实物：掌控板用 Mind+ 方式上传；没有实物：右边出现虚拟掌控板，点“模拟运行”就在屏幕上看结果，适合没有板子的时候上课。
          每堂课可以在课堂控制台里单独改；学生自己也可以在编辑器顶上的下拉框里换。</Hint>
      </el-form-item>

      <el-form-item>
        <el-button type="primary" :loading="saving" @click="save">保存设置</el-button>
      </el-form-item>
    </el-form>
  </el-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api, errMsg } from '../../api/client'
import { useIsMobile } from '../../composables/useIsMobile'
import { applyPlatformFontSize, defaultPlatformFontSize, platformFontSizes } from '../../utils/platformFont'

const form = reactive<Record<string, string>>({})
const loading = ref(false)
const saving = ref(false)
const isMobile = useIsMobile()
const fontSize = computed({
  get: () => Number(form['ui.fontSize'] || defaultPlatformFontSize),
  set: (size: number) => { form['ui.fontSize'] = String(size) }
})

const num = (k: string) => computed({
  get: () => Number(form[k] || 0),
  set: (v: number) => { form[k] = String(v ?? '') }
})
const uploadMax = num('upload.maxMb')
const diskQuota = num('disk.quotaMb')
const singleLogin = computed({
  get: () => form['login.singleSession'] === 'true',
  set: (v: boolean) => { form['login.singleSession'] = String(v) }
})
const bool = (k: string) => computed({
  get: () => form[k] === 'true',
  set: (v: boolean) => { form[k] = String(v) }
})
const studentPassword = bool('student.allowPasswordChange')
const studentAvatar = bool('student.allowAvatarChange')
const studentNoPassword = bool('login.studentNoPassword')
const aiStatus = ref<{ enabled: boolean; configured: boolean; baseUrl: string; hasApiKey: boolean; defaultModel: string }>()
const aiEnabled = computed({
  get: () => form['ai.enabled'] ? form['ai.enabled'] === 'true' : !!aiStatus.value?.enabled,
  set: (enabled: boolean) => { form['ai.enabled'] = String(enabled) }
})
const savingAi = ref(false)

async function loadAiStatus() {
  try {
    aiStatus.value = await api.get('/admin/ai/status')
  } catch (err) {
    aiStatus.value = undefined
    ElMessage.error(errMsg(err, '无法读取 AI 配置'))
  }
}

async function saveAi() {
  savingAi.value = true
  try {
    const saved = await api.put<Record<string, string>>('/admin/settings', {
      'ai.enabled': String(aiEnabled.value), 'ai.model': form['ai.model'] || ''
    })
    form['ai.enabled'] = saved['ai.enabled']
    form['ai.model'] = saved['ai.model']
    await loadAiStatus()
    ElMessage.success('AI 设置已保存')
  } catch (err) {
    ElMessage.error(errMsg(err, '保存 AI 设置失败'))
  } finally {
    savingAi.value = false
  }
}

function regularSettings() {
  const other = { ...form }
  delete other['ai.enabled']
  delete other['ai.model']
  return other
}

function applyRegularSettings(saved: Record<string, string>) {
  const other = { ...saved }
  delete other['ai.enabled']
  delete other['ai.model']
  Object.assign(form, other)
  applyPlatformFontSize(other['ui.fontSize'])
}
const ssoEnabled = bool('sso.enabled')
const origin = window.location.origin
const netEnabled = bool('net.enabled')
const mqttEnabled = bool('mqtt.enabled')
const mqtt = ref<any>(null)
async function loadMqtt() {
  try { mqtt.value = await api.get('/admin/mqtt/status') } catch { mqtt.value = null }
}
const testing = ref(false)
const netResult = ref<any>(null)

async function testNet() {
  testing.value = true
  netResult.value = null
  try {
    applyRegularSettings(await api.put('/admin/settings', regularSettings()))
    netResult.value = await api.get('/admin/lab/network/test')
  } catch (err) {
    netResult.value = { ok: false, error: errMsg(err) }
  } finally {
    testing.value = false
  }
}

async function newSecret() {
  try {
    const r = await api.post('/admin/settings/sso-secret')
    form['sso.secret'] = r.secret
    ElMessage.success('已生成新密钥')
  } catch (err) {
    ElMessage.error(errMsg(err))
  }
}

const allowLate = computed({
  get: () => form['homework.allowLate'] === 'true',
  set: (v: boolean) => { form['homework.allowLate'] = String(v) }
})

async function load() {
  loading.value = true
  try {
    const settings = await api.get<Record<string, string>>('/admin/settings')
    Object.assign(form, settings)
    applyPlatformFontSize(settings['ui.fontSize'])
  } finally {
    loading.value = false
  }
  loadMqtt()
  loadAiStatus()
}

async function save() {
  saving.value = true
  try {
    applyRegularSettings(await api.put('/admin/settings', regularSettings()))
    ElMessage.success('设置已保存')
    loadMqtt()
  } catch (err) {
    ElMessage.error(errMsg(err))
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.form { max-width: 820px; }
.ai-tag { margin-left: 8px; }
.tip { font-size: 12px; color: var(--el-text-color-secondary); line-height: 1.6; margin-top: 4px; }
.tip.inline { margin: 0 0 0 10px; }
.w420 { width: 420px; max-width: 100%; }
.w200 { width: 200px; max-width: 100%; }
.ok { color: var(--el-color-success); }
.bad { color: var(--el-color-danger); }
.doc { font-size: 12px; line-height: 1.8; color: var(--el-text-color-regular); }
.doc code { background: var(--el-fill-color-light); padding: 1px 4px; border-radius: 3px; word-break: break-all; }
</style>
