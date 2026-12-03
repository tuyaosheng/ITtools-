/* 模拟运行的公共部分（Python，Brython 执行）：输出、等待和让步、后台协程、事件分发、串口、MQTT、time 补充。
 * MOCK_START 最后把积木生成的程序放进去跑。 */
self.MOCK_COMMON = String.raw`
import sys, types, traceback
import time as _time_std
from browser import self as _w, aio

def _op(*a):
    _w.op(*a)

class _Out:
    def __init__(self, kind):
        self.kind = kind
    def write(self, s):
        s = str(s)
        if s:
            _op('out', s, self.kind)
        return len(s)
    def flush(self):
        pass
sys.stdout = _Out('out')
sys.stderr = _Out('err')

_ERR_CN = {
    'IndexError': '列表里没有这一项（编号超出了列表长度）',
    'ZeroDivisionError': '除数不能是 0',
    'NameError': '用到了还没有的名字',
    'TypeError': '数据类型不对（比如文字和数字直接相加）',
    'ValueError': '数值不对（比如把文字转成数字失败）',
    'KeyError': '找不到这一项',
    'RecursionError': '函数一直调用自己，停不下来',
    'SyntaxError': '代码写法不对（常见原因：积木里有空着的格子，比如比较积木两边没填）',
    'IndentationError': '代码缩进不对',
}
def _report(e):
    # 出错时告诉学生出错的那一句代码（代码区里能找到）；模拟用的代码比代码区多几行，所以不报行号
    line = 0
    tb = e.__traceback__
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == 'main.py':
            line = tb.tb_lineno
        tb = tb.tb_next
    src = ''
    if not line and isinstance(e, SyntaxError) and getattr(e, 'lineno', None):
        line = e.lineno
    if line:
        lines = str(_w.pyCode).split('\n')
        if 0 < line <= len(lines):
            src = lines[line - 1].strip().replace('await ', '')
    name = type(e).__name__
    msg = _ERR_CN.get(name, '') or (name + ': ' + str(e))
    if name in _ERR_CN:
        msg += '（' + name + ': ' + str(e) + '）'
    _w.pyErr(msg + (('\n出错的那一句：' + src) if src else ''))

# ---------- time：补上 MicroPython 的 ticks_ms 等 ----------
_t0 = _time_std.time()
def _ticks_ms():
    return int((_time_std.time() - _t0) * 1000)
_tm = types.ModuleType('time')
for _k in dir(_time_std):
    if not _k.startswith('__'):
        setattr(_tm, _k, getattr(_time_std, _k))
_tm.ticks_ms = _ticks_ms
_tm.ticks_us = lambda: int((_time_std.time() - _t0) * 1000000)
_tm.ticks_diff = lambda a, b: a - b
_tm.ticks_add = lambda a, b: a + b
_tm.sleep_ms = lambda ms: None
_tm.sleep_us = lambda us: None
sys.modules['time'] = _tm
# Mind+ 生成 random.seed(time.localtime())：行空板的 Python 3.7 接受，这里也接受
import random as _random
_seed0 = _random.seed
def _seed(a=None, *k):
    try:
        _seed0(a)
    except TypeError:
        _seed0(str(a))
_random.seed = _seed
# Brython 的 binascii.a2b_base64 不收文字（CPython 收），补上
import binascii as _ba
_a2b0 = _ba.a2b_base64
def _a2b(s, *k):
    if isinstance(s, str):
        s = s.encode()
    return _a2b0(s)
_ba.a2b_base64 = _a2b
sys.modules['utime'] = _tm

def _mod(name, **kw):
    m = types.ModuleType(name)
    for k, v in kw.items():
        setattr(m, k, v)
    sys.modules[name] = m
    return m

# ---------- 等待、让步、协程 ----------
_last = [0]
async def _sleep(s):
    try:
        s = float(s)
    except Exception:
        s = 0
    _last[0] = _ticks_ms()
    await aio.sleep(max(0, s))

async def _tick():
    # 循环每圈调用：一直算不停的程序每 12 毫秒让一下，虚拟板子才能刷新、响应按键
    now = _ticks_ms()
    if now - _last[0] >= 12:
        _last[0] = now
        await aio.sleep(0)

async def _guard(c):
    try:
        await c
    except Exception as e:
        _report(e)

def _spawn(f, *args):
    try:
        r = f(*args)
    except Exception as e:
        _report(e)
        return
    if r is not None and hasattr(r, 'send') and hasattr(r, 'throw'):
        aio.run(_guard(r))

def _run(main):
    _spawn(main)

# ---------- 事件：页面发来的按键、触摸、MQTT 消息 ----------
_handlers = {}
def _on_event(name, f):
    _handlers[name] = f

async def _pump():
    while True:
        while True:
            e = _w.popEvent()
            if not e:
                break
            if e.startswith('mqtt\x01'):
                _, t, m = e.split('\x01', 2)
                _mqtt_in(t, m)
                continue
            if e.startswith(('rfid\x01', 'nfc_scan\x01')):
                name, card = e.split('\x01', 1)
                f = _handlers.get(name)
                if f:
                    _spawn(f, card)
                continue
            f = _handlers.get(e)
            if f:
                try:
                    f()
                except Exception as ex:
                    _report(ex)
        await aio.sleep(0.01)

# ---------- 串口（页面下方“串口”框里输入的内容）----------
def _sim_ser_ready():
    return bool(_w.serAvail())
def _sim_ser_read1():
    return str(_w.serRead1() or '')
async def _sim_ser_line():
    while not _w.serHasLine():
        await _sleep(0.03)
    return str(_w.serReadLine())

# ---------- MQTT：模拟器里只在本机转一圈（订阅了自己发的主题就能收到）----------
_mq_state = {'cb': None, 'subs': []}
def _sim_mqtt_connect(server, topics, cb):
    _mq_state['cb'] = cb
    _mq_state['subs'] = list(topics)
    _op('mqtt', 'connect', str(server), ','.join(topics))
    print('[模拟] MQTT 已连接 ' + str(server) + '（模拟器里消息只在本机转一圈）')
    return True
def _sim_mqtt_subscribe(t):
    if t not in _mq_state['subs']:
        _mq_state['subs'].append(t)
    _op('mqtt', 'sub', t, '')
def _sim_mqtt_publish(t, m):
    _op('mqtt', 'pub', t, m)
    if t in _mq_state['subs'] and _mq_state['cb']:
        _mq_state['cb'](t, m)
def _mqtt_in(t, m):
    if t in _mq_state['subs'] and _mq_state['cb']:
        _mq_state['cb'](t, m)
`;

// 准备好以后页面点“运行”只调用 simStart()：库在后台预先编译好，运行时只编译学生的程序，快很多
self.MOCK_START = String.raw`
def _sim_start():
    g = {'__name__': '__main__'}
    for k in ('_sleep', '_tick', '_spawn', '_run', '_sim_ser_ready', '_sim_ser_read1', '_sim_ser_line',
              '_sim_mqtt_connect', '_sim_mqtt_subscribe', '_sim_mqtt_publish'):
        g[k] = globals()[k]
    g.update(globals().get('_SIM_EXTRA', {}))
    aio.run(_pump())
    try:
        exec(compile(str(_w.pyCode), 'main.py', 'exec'), g)
    except SystemExit:
        pass
    except BaseException as e:
        _report(e)
_w.simStart = _sim_start
`;
