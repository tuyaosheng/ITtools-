# ITtools掌控板助手（学生机）

平台图形化编程用：

- 掌控板“Mind+ 方式”上传：在学生机本机用 Mind+ 自带的 arduino-cli 编译、写进掌控板；
- 行空板“在行空板上运行”（1.2.0 起）：行空板插数据线后板子地址是 10.1.2.3，助手用 SSH（root / dfrobot，和 Mind+ 一样）把程序传到 `/root/ITtools/main.py`，用 `python3 -u main.py`（带伪终端）运行，输出每半秒送回平台；平台回复 `stop` 时发 Ctrl+C 再 `pkill`。

除了连行空板用的 paramiko（打包前 `pip install paramiko`），只用 Python 标准库。

打包（PyInstaller 要在和源码同一个盘的目录里跑，否则报 path is on mount）：

```
copy mpagent.py <临时目录>\
cd <临时目录>
python -m PyInstaller --onefile --noconsole --name "ITtools掌控板助手" mpagent.py --clean --noconfirm
```

成品 `dist\ITtools掌控板助手.exe` 放进交付包 `学生机脚本\`。

- 后台运行：勾“开机在后台自动运行”会在 `HKCU\...\Run` 写入 `"<exe>" --background`，开机后只显示托盘图标（ctypes 调 Shell_NotifyIcon，无第三方依赖）；关窗口=藏到托盘，托盘右键“退出助手”才退出；已运行时再启动会通过隐藏窗口类 `ITtoolsMpAgentTray` 把窗口叫出来。旧版写的不带 `--background` 的自启项启动时会自动改写。
- 配置：`%LOCALAPPDATA%\ITtools掌控板助手\config.json`（`server` = 教师机地址:端口）；也可 `ITtools掌控板助手.exe --server 192.168.1.10:8300`。
- 找 Mind+：卸载信息里登记的安装目录和常见位置下的 `apps\deps\mind-link\tool\arduino-cli.exe`；编译包在 `%LOCALAPPDATA%\mind+\Arduino\packages\mindplus\hardware\esp32`。
- 找掌控板：注册表里 VID 为 1A86/10C4/303A/0403 的 USB 串口。
- 平台接口：`/api/mpagent/agent/poll`（长轮询领任务）、`/api/mpagent/agent/jobs/{id}`（回报进度）、`/api/mpagent/agent/mindplus/{name}`（交 Mind+ 的 main.js，平台只收登记的 SHA-256）。
- 行空板：每轮报到前试连板子的 22 端口（0.6 秒），连得上就在 `poll` 里带 `unihiker=地址`；地址、账号可在 config.json 里用 `unihiker`、`unihikerUser`、`unihikerPassword` 改（比如板子走 Wi-Fi 时）。任务带 `kind: unihiker`，进度状态 `UPLOADING → RUNNING → DONE / STOPPED / FAILED`；学生 20 秒没来看进度（关了网页）平台也会让助手停。
