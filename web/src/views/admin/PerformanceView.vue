<template>
  <section class="monitor">
    <header><h2>性能监控</h2>
      <el-select v-model="day" style="width:160px" @change="refresh">
        <el-option label="今天 · 实时" value="" />
        <el-option v-for="d in days" :key="d" :label="d" :value="d"/>
      </el-select>
      <el-button @click="refresh">刷新</el-button>
      <a :href="'/api/admin/performance/export?day='+day">导出诊断包</a>
    </header>
    <el-alert v-if="error" type="error" :title="error" :closable="false"/>
    <p>每 30 秒采样一次 · 性能数据保留 30 天 · 运行日志保留 7 天 · 导出包含所选日数据、运行日志及当前线程快照</p>
    <template v-if="last">
      <p>最近采样 {{last.time}}　进程已运行 {{Math.floor(last.uptime/60)}} 小时 {{last.uptime%60}} 分钟</p>
      <div class="grid">
        <article v-for="m in metrics" :key="m.key">
          <small>{{m.label}}</small>
          <strong>{{format(last[m.key],m.unit)}}</strong>
          <svg viewBox="0 0 300 58" preserveAspectRatio="none">
            <polyline :points="line(m.key)" fill="none" stroke="#147c84" stroke-width="2" vector-effect="non-scaling-stroke"/>
          </svg>
        </article>
      </div>
      <p>折线按当日采样顺序绘制，各图独立缩放。业务请求耗时不含助手长轮询。课堂账号仅统计已连接实时通道的账号。</p>
      <h3>慢请求与异常 · 最近 200 条</h3>
      <el-table :data="events" max-height="340" empty-text="暂无记录">
        <el-table-column prop="time" label="时间" width="110"/>
        <el-table-column prop="kind" label="类别" width="150"/>
        <el-table-column prop="detail" label="位置或指标" min-width="250"/>
        <el-table-column prop="ms" label="耗时 (ms)" width="110"/>
      </el-table>
      <h3>慢接口排行</h3>
      <el-table :data="ranking" empty-text="暂无超过 1 秒的请求">
        <el-table-column prop="name" label="接口" min-width="235"/>
        <el-table-column prop="count" label="记录次数" width="115"/>
        <el-table-column prop="max" label="最长 (ms)" width="130"/>
      </el-table>
      <h3>采样明细</h3>
      <p>登录、查到课、无课、签到均为该周期的成功请求数，含重复请求。失败列统计这四类请求的 HTTP 错误。</p>
      <el-table :data="rows" max-height="410">
        <el-table-column prop="time" label="时间" fixed width="105"/>
        <el-table-column v-for="(name,key) in stages" :key="key" :label="name" width="95">
          <template #default="{row}">{{ row.flow?.[key] || 0 }}</template>
        </el-table-column>
        <el-table-column prop="failedFlow" label="失败" width="85"/>
        <el-table-column v-for="m in columns" :key="m.key" :prop="m.key" :label="m.label+' '+m.unit" min-width="135"/>
      </el-table>
      <el-pagination v-model:current-page="page" layout="prev, pager, next" :page-size="50" :total="points.length"/>
    </template>
    <el-empty v-else description="暂无采样，请等待首个采样周期"/>
  </section>
</template>
<script setup lang="ts">
import {ref, computed, onMounted, onUnmounted} from 'vue'
import {http} from '../../api/http'
const day=ref(''), days=ref<string[]>([]), error=ref(''), page=ref(1)
type Point = { time:string, events:unknown[], uptime:number, [key:string]:any }
const points=ref<Point[]>([])
const last=computed(()=>points.value[points.value.length-1])
const rows=computed(()=>points.value.slice().reverse().slice((page.value-1)*50,page.value*50))
const events=computed(()=>points.value.flatMap(p=>p.events).slice(-200).reverse())
const ranking=computed(()=>{
 const rank=new Map<string,{name:string,count:number,max:number}>()
 for(const p of points.value) for(const e of p.events as {kind:string,ms:number,detail:string}[]){
   if(e.detail==='MpAgentController.poll'||!e.kind.startsWith('HTTP ')||e.ms<1000)continue
   const r=rank.get(e.detail)||{name:e.detail,count:0,max:0}
   r.count++
   r.max=Math.max(r.max,e.ms)
   rank.set(e.detail,r)
 }
 return [...rank.values()].sort((a,b)=>b.count-a.count||b.max-a.max).slice(0,10)
})
const stages={login_200:'登录',current_200:'查到课',empty_200:'无课',join_200:'签到'}
const columns=[
 ['httpBusy','HTTP 忙碌线程','个'],['httpFree','HTTP 可用额度','个'],['agentOnline','助手在线','台'],['agentWaiting','助手异步等待','台'],
 ['cpu','系统 CPU','%'],['ram','系统内存','%'],['heap','Java 堆','%'],['gcMs','GC 累计耗时 / 周期','ms'],
 ['users','课堂账号','个'],['ws','实时连接','条'],['waiters','等待数据库','线程'],['maxMs','最慢接口','ms'],
 ['httpLimit','HTTP 线程上限','个'],['httpQueue','HTTP 排队','个'],['agentDuplicates','重复等待 IP','个'],['agentBusy','编译或上传','个'],
 ['disconnects','实时断开','次'],['requests','请求数','次'],['avgMs','平均耗时','ms'],['active','数据库使用中','个'],['idle','数据库空闲','个'],
 ['limit','连接池上限','个'],['disk','磁盘剩余','%'],['gc','GC 次数','次'],['used','堆已用','MB'],['capacity','堆上限','MB'],
 ['threads','JVM 线程','个'],['slowSql','慢 SQL','次'],['errors','HTTP 5xx','次'],['dropped','省略事件','条']
].map(([key,label,unit])=>({key,label,unit}))
const metrics=columns.slice(0,12)
const format=(v:number,u:string)=>v>=0?v+' '+u:'—'
function line(key:string){
 const values=points.value.map(p=>Math.max(0,p[key]??0))
 const max=Math.max(1,...values)
 return values.map((v,i)=>[300*i/Math.max(1,values.length-1),56-53*v/max].join(',')).join(' ')
}
let timer:number, seq=0
async function refresh(){
 const id=++seq
 try {
   const {data}=await http.get('/admin/performance',{params:{day:day.value}})
   if(id!==seq)return
   days.value=data.days
   points.value=data.points.map((p:Point)=>({...p,failedFlow:Object.keys(p.flow||{}).reduce((n,k)=>n+(/_[45]../.test(k)?p.flow[k]:0),0)}))
   error.value=data.failed?'采样写入失败，请检查服务器 logs 目录权限和磁盘空间。':''
   if(page.value>Math.ceil(points.value.length/50))page.value=1
 }catch{if(id===seq)error.value='读取监控数据失败，请检查登录状态或服务连接。'}
}
onMounted(()=>{refresh(); timer=window.setInterval(()=>{if(!day.value&&!document.hidden)refresh()},30000)})
onUnmounted(()=>clearInterval(timer))
</script>
<style scoped>
.monitor{max-width:1450px;margin:auto}
header{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
h2{margin-right:auto}a{color:#126b71}
p,small{color:#53677a;font-size:14px}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr))}
article{padding:18px;background:white;border:1px solid #dae4eb;border-radius:12px}
strong{display:block;font-size:24px;margin:8px 0}
svg{display:block;width:100%;height:58px}
h3{margin-top:28px}
</style>
