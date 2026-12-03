/* 模拟运行 · 掌控板 2.x 的库（Python，Brython 执行）：mpython（按键、触摸键、光线、声音、加速度、OLED、RGB、引脚）、
 * music（蜂鸣器，曲子数据和 Mind+ 掌控板库一样）、machine、network。只做积木生成的代码用得到的部分。 */
self.MOCK_HANDPY = String.raw`
# 引脚：P 编号 ↔ ESP32 GPIO（掌控板 2.x 引脚表；触摸键 P Y T H O N）
_GPIO_P = {33: 'P0', 32: 'P1', 35: 'P2', 34: 'P3', 39: 'P4', 0: 'P5', 16: 'P6', 17: 'P7', 26: 'P8', 25: 'P9', 36: 'P10',
           2: 'P11', 18: 'P13', 19: 'P14', 21: 'P15', 5: 'P16', 22: 'P19', 23: 'P20',
           27: 'P', 14: 'Y', 12: 'T', 13: 'H', 15: 'O', 4: 'N'}

class _Button:
    def __init__(self, key):
        self.key = key
        self.event_pressed = None
        self.event_released = None
        self._was = False
        _on_event(key + ':down', self._down)
        _on_event(key + ':up', self._up)
    def _down(self):
        self._was = True
        if self.event_pressed:
            _spawn(self.event_pressed, None)
    def _up(self):
        if self.event_released:
            _spawn(self.event_released, None)
    def is_pressed(self):
        return bool(_w.st(self.key))
    def was_pressed(self):
        v = self._was
        self._was = False
        return v
    def value(self):
        return 0 if self.is_pressed() else 1
    def irq(self, *a, **k):
        pass

class _Touch(_Button):
    def read(self):
        return 40 if self.is_pressed() else 620

class _Sensor:
    def __init__(self, key):
        self.key = key
    def read(self):
        return int(_w.st(self.key))

class _Accel:
    def get_x(self):
        return float(_w.st('ax'))
    def get_y(self):
        return float(_w.st('ay'))
    def get_z(self):
        return float(_w.st('az'))

class _Oled:
    def fill(self, c):
        _op('oled_fill', int(c))
    def fill_rect(self, x, y, w, h, c):
        _op('oled_fill_rect', int(x), int(y), int(w), int(h), int(c))
    def rect(self, x, y, w, h, c):
        _op('oled_rect', int(x), int(y), int(w), int(h), int(c))
    def line(self, x1, y1, x2, y2, c):
        _op('oled_line', int(x1), int(y1), int(x2), int(y2), int(c))
    def hline(self, x, y, w, c):
        self.line(x, y, x + w - 1, y, c)
    def vline(self, x, y, h, c):
        self.line(x, y, x, y + h - 1, c)
    def pixel(self, x, y, c=None):
        if c is None:
            return 0
        _op('oled_pixel', int(x), int(y), int(c))
    def circle(self, x, y, r, c):
        _op('oled_circle', int(x), int(y), int(r), int(c), 0)
    def fill_circle(self, x, y, r, c):
        _op('oled_circle', int(x), int(y), int(r), int(c), 1)
    def DispChar(self, s, x, y, mode=1, *a, **k):
        _op('oled_text', str(s), int(x), int(y), int(mode))
    def text(self, s, x, y, c=1):
        _op('oled_text', str(s), int(x), int(y), int(c))
    def Bitmap(self, x, y, data, w, h, c=1):
        _op('oled_bitmap', int(x), int(y), ''.join('%02x' % b for b in data), int(w), int(h), int(c))
    def show(self):
        _op('oled_show')
    def rotation(self, r):
        _op('oled_rotate', int(r))
    rotate = rotation
    def contrast(self, v):
        pass
    def poweroff(self):
        pass
    def poweron(self):
        pass

class _Rgb:
    def __init__(self):
        self.c = [(0, 0, 0), (0, 0, 0), (0, 0, 0)]
    def __setitem__(self, i, v):
        self.c[i] = (int(v[0]), int(v[1]), int(v[2]))
    def __getitem__(self, i):
        return self.c[i]
    def __len__(self):
        return 3
    def fill(self, v):
        for i in range(3):
            self[i] = v
    def write(self):
        a = []
        for t in self.c:
            a.extend(t)
        _op('rgb', *a)

class PinMode:
    IN = 1
    OUT = 2
    PWM = 3
    ANALOG = 4
    OUT_DRAIN = 5

class MPythonPin:
    def __init__(self, pin, mode=PinMode.IN, pull=None):
        self.name = 'P' + str(pin)
        self.mode = mode
        kind = {1: 'in', 2: 'out', 3: 'pwm', 4: 'adc', 5: 'out'}.get(mode, 'in')
        _op('pin_mode', self.name, kind)
    def write_digital(self, v):
        _op('pin', self.name, 'out', 1 if v else 0)
    def read_digital(self):
        return 1 if _w.st('pin_' + self.name) else 0
    def write_analog(self, v):
        _op('pin', self.name, 'pwm', int(v))
    def read_analog(self):
        return int(_w.st('pin_' + self.name + '_a'))
    def irq(self, *a, **k):
        pass

button_a = _Button('btnA')
button_b = _Button('btnB')
touchpad_p = _Touch('touch_p')
touchpad_y = _Touch('touch_y')
touchpad_t = _Touch('touch_t')
touchpad_h = _Touch('touch_h')
touchpad_o = _Touch('touch_o')
touchpad_n = _Touch('touch_n')
light = _Sensor('light')
sound = _Sensor('sound')
accelerometer = _Accel()
oled = _Oled()
rgb = _Rgb()
def sleep_ms(ms):
    pass
_mod('mpython', button_a=button_a, button_b=button_b, touchpad_p=touchpad_p, touchpad_y=touchpad_y, touchpad_t=touchpad_t,
     touchpad_h=touchpad_h, touchpad_o=touchpad_o, touchpad_n=touchpad_n, light=light, sound=sound,
     accelerometer=accelerometer, oled=oled, rgb=rgb, PinMode=PinMode, MPythonPin=MPythonPin, sleep_ms=sleep_ms)

# ---------- machine ----------
def _gname(p):
    n = p.id if isinstance(p, _MPin) else int(p)
    return _GPIO_P.get(n, 'GPIO' + str(n))
class _MPin:
    IN = 1
    OUT = 3
    PULL_UP = 2
    PULL_DOWN = 1
    IRQ_RISING = 1
    IRQ_FALLING = 2
    def __init__(self, id, mode=None, pull=None, value=None):
        self.id = int(id)
        self.name = _gname(self.id)
        if mode is not None:
            _op('pin_mode', self.name, 'out' if mode == 3 else 'in')
    def value(self, v=None):
        if v is None:
            if self.name in ('P', 'Y', 'T', 'H', 'O', 'N'):
                return 1 if _w.st('touch_' + self.name.lower()) else 0
            return 1 if _w.st('pin_' + self.name) else 0
        _op('pin', self.name, 'out', 1 if v else 0)
    def on(self):
        self.value(1)
    def off(self):
        self.value(0)
    def irq(self, *a, **k):
        pass
class _ADC:
    ATTN_11DB = 3
    def __init__(self, pin):
        self.name = _gname(pin)
        _op('pin_mode', self.name, 'adc')
    def read(self):
        return int(_w.st('pin_' + self.name + '_a'))
    def atten(self, a):
        pass
    def width(self, w):
        pass
class _PWM:
    def __init__(self, pin, freq=1000, duty=0):
        self.name = _gname(pin)
        _op('pin_mode', self.name, 'pwm')
    def duty(self, v=None):
        if v is not None:
            _op('pin', self.name, 'pwm', int(v))
    def freq(self, f=None):
        pass
    def deinit(self):
        pass
class _UART:
    def __init__(self, *a, **k):
        pass
    def write(self, s):
        print(s, end='')
    def any(self):
        return 0
    def read(self, n=None):
        return None
    def readline(self):
        return None
class _Timer:
    PERIODIC = 1
    ONE_SHOT = 0
    def __init__(self, n=0):
        pass
    def init(self, *a, **k):
        pass
    def deinit(self):
        pass
_mod('machine', Pin=_MPin, ADC=_ADC, PWM=_PWM, UART=_UART, Timer=_Timer, unique_id=lambda: b'\x24\x0a\xc4\x11\x22\x33',
     reset=lambda: None, freq=lambda *a: 240000000)
_mod('ubinascii', hexlify=lambda b: ''.join('%02x' % x for x in b).encode())

# ---------- network：Wi-Fi 假装连上 ----------
class _WLAN:
    def __init__(self, kind=0):
        self.kind = kind
        self._on = False
        self._at = None
        self.ip = '192.168.4.1' if kind == 1 else '192.168.1.%d' % (100 + int(_ticks_ms()) % 100)
    def active(self, v=None):
        if v is None:
            return self._on
        self._on = bool(v)
    def connect(self, ssid, pwd=''):
        self._at = _ticks_ms() + 1200
        _op('wifi', 'connect', str(ssid))
        print('[模拟] Wi-Fi 连接 ' + str(ssid) + ' …')
    def isconnected(self):
        ok = self._at is not None and _ticks_ms() >= self._at
        if ok and self._at > 0:
            self._at = -1
            _op('wifi', 'connected', self.ip)
        return ok
    def disconnect(self):
        self._at = None
        _op('wifi', 'off', '')
    def ifconfig(self):
        return (self.ip, '255.255.255.0', self.ip.rsplit('.', 1)[0] + '.1', self.ip.rsplit('.', 1)[0] + '.1')
    def config(self, *a, **k):
        if 'essid' in k:
            _op('wifi', 'ap', str(k['essid']))
            print('[模拟] 开了热点 ' + str(k['essid']))
_mod('network', WLAN=_WLAN, STA_IF=0, AP_IF=1)

# ---------- music：蜂鸣器（曲子和 Mind+ 掌控板库里的一样）----------
_MEL = {
    'DADADADUM': 'r4:2|g|g|g|eb:8|r:2|f|f|f|d:8|',
    'ENTERTAINER': 'd4:1|d#|e|c5:2|e4:1|c5:2|e4:1|c5:3|c:1|d|d#|e|c|d|e:2|b4:1|d5:2|c:4|',
    'PRELUDE': 'c4:1|e|g|c5|e|g4|c5|e|c4|e|g|c5|e|g4|c5|e|c4|d|g|d5|f|g4|d5|f|c4|d|g|d5|f|g4|d5|f|b3|d4|g|d5|f|g4|d5|f|b3|d4|g|d5|f|g4|d5|f|c4|e|g|c5|e|g4|c5|e|c4|e|g|c5|e|g4|c5|e|',
    'ODE': 'e4|e|f|g|g|f|e|d|c|c|d|e|e:6|d:2|d:8|e:4|e|f|g|g|f|e|d|c|c|d|e|d:6|c:2|c:8|',
    'NYAN': 'f#5:2|g#|c#:1|d#:2|b4:1|d5:1|c#|b4:2|b|c#5|d|d:1|c#|b4:1|c#5:1|d#|f#|g#|d#|f#|c#|d|b4|c#5|b4|d#5:2|f#|g#:1|d#|f#|c#|d#|b4|d5|d#|d|c#|b4|c#5|d:2|b4:1|c#5|d#|f#|c#|d|c#|b4|c#5:2|b4|c#5|b4|f#:1|g#|b:2|f#:1|g#|b|c#5|d#|b4|e5|d#|e|f#|b4:2|b|f#:1|g#|b|f#|e5|d#|c#|b4|f#|d#|e|f#|b:2|f#:1|g#|b:2|f#:1|g#|b|b|c#5|d#|b4|f#|g#|f#|b:2|b:1|a#|b|f#|g#|b|e5|d#|e|f#|b4:2|c#5|',
    'RINGTONE': 'c4:1|d|e:2|g|d:1|e|f:2|a|e:1|f|g:2|b|c5:4|',
    'FUNK': 'c2:2|c|d#|c:1|f:2|c:1|f:2|f#|g|c|c|g|c:1|f#:2|c:1|f#:2|f|d#|',
    'BLUES': 'c2:2|e|g|a|a#|a|g|e|c2:2|e|g|a|a#|a|g|e|f|a|c3|d|d#|d|c|a2|c2:2|e|g|a|a#|a|g|e|g|b|d3|f|f2|a|c3|d#|c2:2|e|g|e|g|f|e|d|',
    'BIRTHDAY': 'c4:3|c:1|d:4|c:4|f|e:8|c:3|c:1|d:4|c:4|g|f:8|c:3|c:1|c5:4|a4|f|e|d|a#:3|a#:1|a:4|f|g|f:8|',
    'WEDDING': 'c4:4|f:3|f:1|f:8|c:4|g:3|e:1|f:8|c:4|f:3|a:1|c5:4|a4:3|f:1|f:4|e:3|f:1|g:8|',
    'FUNERAL': 'c3:4|c:3|c:1|c:4|d#:3|d:1|d:3|c:1|c:3|b2:1|c3:4|',
    'PUNCHLINE': 'c4:3|g3:1|f#|g|g#:3|g|r|b|c4|',
    'BADDY': 'c3:3|r|d:2|d#|r|c|r|f#:8|',
    'CHASE': 'a4:1|b|c5|b4|a:2|r|a:1|b|c5|b4|a:2|r|a:2|e5|d#|e|f|e|d#|e|b4:1|c5|d|c|b4:2|r|b:1|c5|d|c|b4:2|r|b:2|e5|d#|e|f|e|d#|e|',
    'BA_DING': 'b5:1|e6:3|',
    'WAWAWAWAA': 'e3:3|r:1|d#:3|r:1|d:4|r:1|c#:8|',
    'JUMP_UP': 'c5:1|d|e|f|g|',
    'JUMP_DOWN': 'g5:1|f|e|d|c|',
    'POWER_UP': 'g4:1|c5|e|g:2|e:1|g:3|',
    'POWER_DOWN': 'g5:1|d#|c|g4:2|b:1|c5:3|',
}
_NOTE = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
_mus = {'ticks': 4, 'bpm': 120, 'gen': 0}

def _notes(m):
    out = []
    octave, dur = 4, 4
    for tok in str(m).split('|'):
        tok = tok.strip()
        if not tok:
            continue
        if ':' in tok:
            tok, d = tok.split(':', 1)
            dur = int(d)
        name = tok[0].lower()
        rest = tok[1:]
        semi = 0
        if rest[:1] == '#':
            semi, rest = 1, rest[1:]
        elif rest[:1] == 'b':
            semi, rest = -1, rest[1:]
        if rest.isdigit():
            octave = int(rest)
        ms = int(dur * 60000 / _mus['bpm'] / _mus['ticks'])
        if name == 'r':
            out.append((0, ms))
        else:
            n = (octave + 1) * 12 + _NOTE.get(name, 0) + semi
            out.append((int(round(440 * 2 ** ((n - 69) / 12))), ms))
    return out

def pitch(freq, duration=-1, pin=None, wait=True):
    _op('tone', int(freq), int(duration))

def stop(pin=None):
    _mus['gen'] += 1
    _op('tone', 0, 0)

def set_tempo(ticks=4, bpm=120):
    _mus['ticks'] = max(1, int(ticks))
    _mus['bpm'] = max(1, int(bpm))

async def _play_list(notes, loop, gen):
    while True:
        for f, ms in notes:
            if _mus['gen'] != gen:
                return
            _op('tone', f, ms) if f else _op('tone', 0, 0)
            await _sleep(ms / 1000)
        if not loop or _mus['gen'] != gen:
            break
    if _mus['gen'] == gen:
        _op('tone', 0, 0)

async def play_async(m, wait=True, loop=False):
    _mus['gen'] += 1
    g = _mus['gen']
    notes = _notes(_MEL.get(m, m))
    if wait:
        await _play_list(notes, loop, g)
    else:
        aio.run(_guard(_play_list(notes, loop, g)))

def play(m, wait=True, loop=False, pin=None):
    aio.run(_guard(play_async(m, False, loop)))

_music = _mod('music', pitch=pitch, stop=stop, set_tempo=set_tempo, play=play, play_async=play_async)
for _k, _v in _MEL.items():
    setattr(_music, _k, _k)
`;
