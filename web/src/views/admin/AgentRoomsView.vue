<template>
  <section>
    <header>
      <h2>掌控板助手</h2>
      <el-button :loading="loading" @click="load">刷新</el-button>
      <router-link to="/admin/performance">查看性能监控</router-link>
    </header>
    <p>按机房模型中的机位 IP 统计，最近 45 秒内报到的助手计为在线。设置同时适用于掌控板和行空板。</p>
    <el-table :data="rows" empty-text="请先在机房模型中配置机位" stripe>
      <el-table-column label="机房" prop="name" min-width="140"/>
      <el-table-column label="在线 / 已配置" width="140">
        <template #default="{row}">{{row.online}} / {{row.seats}}</template>
      </el-table-column>
      <el-table-column label="使用模式 · 选择后立即生效" min-width="310">
        <template #default="{row}">
          <el-radio-group :model-value="row.mode" :disabled="loading" @change="(value: unknown) => change(row,String(value))">
            <el-radio-button label="AUTO">自动</el-radio-button>
            <el-radio-button label="ALWAYS">始终启用</el-radio-button>
            <el-radio-button label="OFF">禁用</el-radio-button>
          </el-radio-group>
        </template>
      </el-table-column>
    </el-table>
    <dl>
      <dt>自动（默认）</dt><dd>学生所在班级有正在进行的课堂时可提交任务。教师可随时备课。</dd>
      <dt>始终启用</dt><dd>允许学生课外练习，仍需登录平台。</dd>
      <dt>禁用</dt><dd>拒绝新任务，取消尚未领取的任务。已经领取的任务继续运行，助手保持在线。</dd>
    </dl>
    <p>未绑定机房的机位沿用原规则。同一机位属于多个机房时，禁用优先，其次为始终启用。</p>
  </section>
</template>
<script setup lang="ts">
import {ref,onMounted,onUnmounted} from 'vue'
import {api,errMsg} from '../../api/client'
import {ElMessage,ElMessageBox} from 'element-plus'
type Room={id:number,name:string,mode:string,online:number,seats:number}
const rows=ref<Room[]>([])
const loading=ref(false)
async function load(){
  if(loading.value)return
  loading.value=true
  try { rows.value=await api.get('/admin/agent-rooms') }
  catch(e){ElMessage.error(errMsg(e))}
  finally{loading.value=false}
}
async function change(row:Room,mode:string){
  if(loading.value)return
  loading.value=true
  try{
    if(mode==='OFF')await ElMessageBox.confirm('禁用后将取消尚未领取的任务，确定禁用“'+row.name+'”吗？','禁用助手')
    await api.put('/admin/agent-rooms/'+row.id,{mode})
    row.mode=mode
    ElMessage.success('使用模式已保存')
  }catch(e){if(e!=='cancel'&&e!=='close')ElMessage.error(errMsg(e))}
  finally{loading.value=false}
}
let timer:number
onMounted(()=>{load();timer=window.setInterval(()=>{if(!document.hidden)load()},30000)})
onUnmounted(()=>clearInterval(timer))
</script>
<style scoped>
section{max-width:1100px;margin:auto}
header{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
h2{margin-right:auto}a{color:#147c84}
p,dd{font-size:14px;color:#526478;line-height:1.7}
dl{display:grid;grid-template-columns:max-content 1fr;gap:12px;padding:22px;background:white;border-radius:12px}
dt{font-weight:600}dd{margin:0}
</style>
