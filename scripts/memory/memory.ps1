# Windows PowerShell 5.1. Only the local report is written.
param(
    [ValidateRange(2,121)][int]$Samples = 7,
    [ValidateRange(1,60)][int]$Interval = 10
)
$ErrorActionPreference = 'Stop'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$outFile = Join-Path $PSScriptRoot "Memory-$stamp.txt"
function Write-ReportLine([string]$Line) {
    Add-Content -LiteralPath $outFile -Value $Line -Encoding UTF8
}
function Format-MiB([double]$Bytes) {
    return [math]::Round($Bytes / 1MB,1)
}
$os = Get-CimInstance Win32_OperatingSystem -Property TotalVisibleMemorySize
$total = [math]::Round($os.TotalVisibleMemorySize/1024)
$platformId = 0
try {
    $listener = Get-NetTCPConnection -State Listen -LocalPort 8300 -ErrorAction Stop | Select-Object -First 1
    $platformId = [int]$listener.OwningProcess
} catch { }
$vmEnabled = [bool](Get-Command Get-VM -Module Hyper-V -ErrorAction SilentlyContinue)
$vmLines = @()
$vmIds = @{}
$history = @{}
$timeline = @()
Write-ReportLine "ITtools 主机内存报告  $stamp    系统可见物理内存总量 $total MiB"
Write-ReportLine '统计进程名、内存、系统性能计数、Hyper-V 资源和默认 8300 端口对应的进程，不采集账号、路径、命令行、IP 或文件内容。'
Write-ReportLine '以下内存单位为 MiB。分页读入与写出单位为页/秒。缓存和待机内存不应与进程统计相加。'
Write-ReportLine '时间     可用内存  已提交  提交上限  非分页池  分页池驻留  系统缓存  待机  读入  写出  8300进程私有驻留'
for ($i=0; $i -lt $Samples; $i++) {
    $timer = [Diagnostics.Stopwatch]::StartNew()
    $time = Get-Date -Format 'HH:mm:ss'
    Write-Host "[$time] 正在采样 $($i+1)/$Samples"
    $mem = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
    $proc = @(Get-CimInstance Win32_PerfFormattedData_PerfProc_Process |
        Where-Object { $_.IDProcess -gt 0 -and $_.Name -ne '_Total' })
    if (!$mem -or !$proc.Count -or $null -eq $proc[0].WorkingSetPrivate) {
        throw '未取得 Windows 性能计数器，报告不完整。'
    }
    $portRam = '未识别'
    $groups = @{}
    foreach ($item in $proc) {
        $name = $item.Name -replace '#[0-9]+$',''
        if ($item.IDProcess -eq $platformId) {
            $portRam = "$name $(Format-MiB $item.WorkingSetPrivate)"
        }
        if (!$groups.ContainsKey($name)) {
            $groups[$name] = [pscustomobject]@{Name=$name; Count=0; Resident=0.0; Private=0.0; PeakSingle=0.0}
        }
        $g = $groups[$name]
        $g.Count++
        $g.Resident += $item.WorkingSetPrivate
        $g.Private += $item.PrivateBytes
        $g.PeakSingle = [math]::Max($g.PeakSingle,[double]$item.WorkingSetPrivate)
    }
    foreach ($g in $groups.Values) {
        if (!$history.ContainsKey($g.Name)) {
            $history[$g.Name] = [pscustomobject]@{Name=$g.Name; First=$g.Resident; Peak=0.0; Last=$g; Seen=0; Start=$i; End=$i}
        }
        $h = $history[$g.Name]
        $h.Peak = [math]::Max($h.Peak,$g.Resident)
        $h.Last = $g
        $h.Seen++
        $h.End = $i
    }
    $standby = $mem.StandbyCacheCoreBytes + $mem.StandbyCacheNormalPriorityBytes + $mem.StandbyCacheReserveBytes
    $timeline += [double]$mem.AvailableMBytes
    Write-ReportLine (@($time,$mem.AvailableMBytes,(Format-MiB $mem.CommittedBytes),(Format-MiB $mem.CommitLimit),
        (Format-MiB $mem.PoolNonpagedBytes),(Format-MiB $mem.PoolPagedResidentBytes),(Format-MiB $mem.CacheBytes),
        (Format-MiB $standby),$mem.PagesInputPersec,$mem.PagesOutputPersec,$portRam) -join "    ")
    if ($vmEnabled) {
        try {
            $machines = @(Hyper-V\Get-VM -ErrorAction Stop)
            foreach ($vm in $machines) {
                $key = [string]$vm.Id
                if (!$vmIds.ContainsKey($key)) {
                    $vmIds[$key] = $vmIds.Count+1
                    Write-Host ("VM{0} = {1}" -f $vmIds[$key],$vm.Name)
                }
                $vmLines += @($time,("VM"+$vmIds[$key]),$vm.State,$vm.ProcessorCount,$vm.CPUUsage,
                    $vm.DynamicMemoryEnabled,(Format-MiB $vm.MemoryMinimum),(Format-MiB $vm.MemoryStartup),
                    (Format-MiB $vm.MemoryMaximum),(Format-MiB $vm.MemoryAssigned),(Format-MiB $vm.MemoryDemand),
                    $vm.MemoryStatus) -join "    "
            }
        } catch {
            $vmLines += 'Hyper-V 读取失败。请在宿主机以管理员权限运行。'
            $vmEnabled = $false
        }
    }
    $delay = [int]($Interval*1000 - $timer.ElapsedMilliseconds)
    if ($i -lt $Samples-1 -and $delay -gt 0) { Start-Sleep -Milliseconds $delay }
}
Write-ReportLine ""
Write-ReportLine "Hyper-V 虚拟机统计（MiB，虚拟机名称仅在窗口中显示）"
if ($vmLines.Count -gt 0) {
    Write-ReportLine '时间    编号    状态    虚拟CPU数    CPU百分比    动态内存    最小    启动    最大    已分配    需求估计    内存状态'
    foreach ($line in $vmLines) { Write-ReportLine $line }
    Write-ReportLine '关闭动态内存时以启动内存为准。关机或来宾未上报时，需求为 0 不代表不需要内存。'
} else {
    Write-ReportLine '未检测到可读取的 Hyper-V 虚拟机。请在 Windows 宿主机检查管理模块和权限。'
}
$min = ($timeline | Measure-Object -Minimum).Minimum
Write-ReportLine ""
Write-ReportLine "采样期间最低可用内存 $min MiB。按同名进程合计的私有驻留峰值排序。"
Write-ReportLine '私有驻留表示当前占用的独享物理内存。私有提交可包含未驻留部分。PostgreSQL 共享缓冲区等共享内存未计入私有驻留。'
Write-ReportLine '进程名    末次数量    首次驻留    末次驻留    驻留峰值    首末变化    末次私有提交    末次最大单进程    出现次数'
foreach ($h in ($history.Values | Sort-Object Peak -Descending)) {
    $g = $h.Last
    $delta = '-'
    if ($h.Start -eq 0 -and $h.End -eq $Samples-1) { $delta = Format-MiB ($g.Resident-$h.First) }
    Write-ReportLine (@($h.Name,$g.Count,(Format-MiB $h.First),(Format-MiB $g.Resident),(Format-MiB $h.Peak),
        $delta,(Format-MiB $g.Private),(Format-MiB $g.PeakSingle),"$($h.Seen)/$Samples") -join "    ")
}
Write-ReportLine '末次为该程序最后一次出现时的记录。短期增长不代表内存泄漏。'
Write-Host "完成。最低可用内存 $min MiB，报告保存在 $outFile"
Write-Host '分享前请检查报告中的程序名称。'

