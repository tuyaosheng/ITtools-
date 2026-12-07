/* 模拟运行 · 行空板 M10 的库（Python，Brython 执行）：unihiker（GUI 屏幕、Audio 录放音）、pinpong（Board、Pin、板载按键 / 光线 /
 * 加速度 / 陀螺仪 / 蜂鸣器，DHT11、舵机、超声波、灯带）、siot（MQTT）。只做积木生成的代码用得到的部分。
 * 屏幕：每个显示对象发给页面（gui_add / gui_cfg / gui_rm），页面照着画；点屏幕上的按钮、按键盘发回来触发回调。 */
self.MOCK_UNIHIKER = String.raw`
import json as _json

def get_asset_path_by_name(name):
    return str(name)

# ---------- 屏幕 GUI ----------
_gui_objs = {}
_gui_seq = [0]
def _jdump(d):
    out = {}
    for k, v in d.items():
        if callable(v):
            out[k] = '__fn__'
        elif isinstance(v, (tuple, list)):
            out[k] = list(v)
        else:
            out[k] = v
    return _json.dumps(out)

class _GObj:
    def __init__(self, kind, props):
        _gui_seq[0] += 1
        self._id = _gui_seq[0]
        self._kind = kind
        self._p = dict(props)
        _gui_objs[self._id] = self
        _op('gui_add', self._id, kind, _jdump(self._p))
    def config(self, **kw):
        self._p.update(kw)
        _op('gui_cfg', self._id, _jdump(kw))
    def remove(self):
        if self._id in _gui_objs:
            del _gui_objs[self._id]
        _op('gui_rm', self._id)
    def _click(self):
        f = self._p.get('onclick')
        if f and self._p.get('state', 'normal') != 'disable':
            _spawn(f)

class _Thread:
    def __init__(self, f):
        self.f = f
        _spawn(f)

class GUI:
    def __init__(self):
        self._keys = {}
        self._ab = {}
        self._wait = {}
        _on_event('gui_click', self._on_click)
        _on_event('btnA:down', lambda: self._button('a'))
        _on_event('btnB:down', lambda: self._button('b'))
        _op('gui_init')
    def _on_click(self):
        i = int(_w.st('gui_click_id'))
        o = _gui_objs.get(i)
        if o:
            o._click()
    def _button(self, ab):
        f = self._ab.get(ab)
        if f:
            _spawn(f)
        self._wait[ab] = True
    def _add(self, kind, kw):
        return _GObj(kind, kw)
    def draw_text(self, **kw):
        return self._add('text', kw)
    def draw_digit(self, **kw):
        return self._add('digit', kw)
    def draw_image(self, **kw):
        return self._add('image', kw)
    def draw_emoji(self, **kw):
        return self._add('emoji', kw)
    def add_button(self, **kw):
        kw.setdefault('state', 'normal')
        return self._add('button', kw)
    def draw_clock(self, **kw):
        return self._add('clock', kw)
    def fill_clock(self, **kw):
        return self._add('fill_clock', kw)
    def draw_qr_code(self, **kw):
        return self._add('qr', kw)
    def draw_line(self, **kw):
        return self._add('line', kw)
    def draw_rect(self, **kw):
        return self._add('rect', kw)
    def fill_rect(self, **kw):
        return self._add('fill_rect', kw)
    def draw_round_rect(self, **kw):
        return self._add('round_rect', kw)
    def fill_round_rect(self, **kw):
        return self._add('fill_round_rect', kw)
    def draw_circle(self, **kw):
        return self._add('circle', kw)
    def fill_circle(self, **kw):
        return self._add('fill_circle', kw)
    def clear(self):
        _gui_objs.clear()
        _op('gui_clear')
    def on_a_click(self, f):
        self._ab['a'] = f
    def on_b_click(self, f):
        self._ab['b'] = f
    def on_key_click(self, key, f):
        k = str(key)
        _on_event('key:' + k, lambda: _spawn(f))
    def on_mouse_move(self, f):
        def h():
            _spawn(f, int(_w.st('mouse_x')), int(_w.st('mouse_y')))
        _on_event('mouse_move', h)
        _op('gui_mouse', 1)
    async def _wait_click(self, ab):
        self._wait[ab] = False
        while not self._wait.get(ab):
            await _sleep(0.02)
    def wait_a_click(self):
        return self._wait_click('a')
    def wait_b_click(self):
        return self._wait_click('b')
    def start_thread(self, f):
        return _Thread(f)
    def stop_thread(self, t):
        print('[模拟] 停止线程（模拟器里线程会跑完当前这一圈）')

class Audio:
    def sound_level(self):
        return int(_w.st('sound'))
    async def record(self, name, secs=5):
        print('[模拟] 录音 ' + str(secs) + ' 秒，存到 ' + str(name))
        _op('audio', 'record', str(name), float(secs))
        await _sleep(float(secs))
    def start_record(self, name):
        print('[模拟] 开始录音，存到 ' + str(name))
    def stop_record(self):
        print('[模拟] 停止录音')
    async def play(self, name):
        print('[模拟] 播放 ' + str(name) + '（模拟器里没有声音文件，用“嘀”代替）')
        _op('tone', 880, 300)
        await _sleep(0.3)
    def start_play(self, name):
        print('[模拟] 后台播放 ' + str(name))
        _op('tone', 880, 300)
    def play_time_remain(self):
        return 0
    def pause_play(self):
        pass
    def resume_play(self):
        pass
    def stop_play(self):
        pass

_mod('unihiker', GUI=GUI, Audio=Audio)

# ---------- pinpong ----------
class Board:
    def __init__(self, *a, **k):
        pass
    def begin(self, *a, **k):
        return self

class Pin:
    IN = 1
    OUT = 2
    PWM = 3
    ANALOG = 4
    PULL_UP = 5
    PULL_DOWN = 6
    def __init__(self, pin=None, mode=None):
        self.name = pin if isinstance(pin, str) else ('P' + str(pin) if pin is not None else 'P0')
        if isinstance(pin, Pin):
            self.name = pin.name
        self.mode = mode
        if mode is not None:
            _op('pin_mode', self.name, {1: 'in', 2: 'out', 3: 'pwm', 4: 'adc'}.get(mode, 'in'))
    def write_digital(self, v):
        _op('pin', self.name, 'out', 1 if v else 0)
    def read_digital(self):
        if self.mode is None:
            _op('pin_mode', self.name, 'in')
        return 1 if _w.st('pin_' + self.name) else 0
    def write_analog(self, v):
        _op('pin', self.name, 'pwm', int(v))
    def read_analog(self):
        if self.mode is None:
            _op('pin_mode', self.name, 'adc')
        return int(_w.st('pin_' + self.name + '_a'))
    def value(self, v=None):
        if v is None:
            return self.read_digital()
        self.write_digital(v)
    def irq(self, *a, **k):
        pass
for _i in range(0, 33):
    setattr(Pin, 'P' + str(_i), 'P' + str(_i))
for _i in range(0, 20):
    setattr(Pin, 'D' + str(_i), 'D' + str(_i))
for _i in range(0, 8):
    setattr(Pin, 'A' + str(_i), 'A' + str(_i))

def _pname(p):
    return p.name if isinstance(p, Pin) else str(p)

class DHT11:
    def __init__(self, pin=None):
        _op('dev', 'dht', _pname(pin))
    def temp_c(self):
        return int(_w.st('dht_t'))
    def humidity(self):
        return int(_w.st('dht_h'))
DHT22 = DHT11

class Servo:
    def __init__(self, pin=None):
        self.pin = _pname(pin)
        _op('dev', 'servo', self.pin)
    def write_angle(self, a):
        a = max(0, min(180, int(a)))
        _op('servo', self.pin, a)
    def angle(self, a):
        self.write_angle(a)

class SR04_URM10:
    def __init__(self, trig=None, echo=None):
        _op('dev', 'sonar', _pname(trig))
    def distance_cm(self):
        return float(_w.st('sonar'))

class NeoPixel:
    def __init__(self, pin=None, num=7):
        self.pin = _pname(pin)
        self.n = int(num)
        self.c = [(0, 0, 0)] * self.n
        self.br = 128
        _op('dev', 'np', self.pin)
        self._show()
    def _show(self):
        a = []
        for t in self.c:
            a.extend([int(t[0]), int(t[1]), int(t[2])])
        _op('np', self.pin, self.br, _json.dumps(a))
    def _rgb(self, v):
        if isinstance(v, (tuple, list)):
            return (int(v[0]), int(v[1]), int(v[2]))
        v = int(v)
        return ((v >> 16) & 255, (v >> 8) & 255, v & 255)
    def __setitem__(self, i, v):
        i = int(i)
        if 0 <= i < self.n:
            self.c[i] = self._rgb(v)
            self._show()
    def __getitem__(self, i):
        return self.c[int(i)]
    def brightness(self, b):
        self.br = max(0, min(255, int(b)))
        self._show()
    def range_color(self, a, b, color):
        for i in range(int(a), int(b) + 1):
            if 0 <= i < self.n:
                self.c[i] = self._rgb(color)
        self._show()
    def rainbow(self, a, b, h1=1, h2=360):
        a, b = int(a), int(b)
        n = max(1, b - a)
        for i in range(a, b + 1):
            if 0 <= i < self.n:
                h = (h1 + (h2 - h1) * (i - a) / n) % 360
                x = 1 - abs((h / 60) % 2 - 1)
                r, g, bb = [(1, x, 0), (x, 1, 0), (0, 1, x), (0, x, 1), (x, 0, 1), (1, 0, x)][int(h // 60) % 6]
                self.c[i] = (int(r * 255), int(g * 255), int(bb * 255))
        self._show()
    def clear(self):
        self.c = [(0, 0, 0)] * self.n
        self._show()
    def shift(self, k):
        k = int(k)
        if k > 0:
            self.c = [(0, 0, 0)] * k + self.c[:-k]
        elif k < 0:
            self.c = self.c[-k:] + [(0, 0, 0)] * (-k)
        self._show()
    def rotate(self, k):
        k = int(k) % self.n if self.n else 0
        self.c = self.c[-k:] + self.c[:-k] if k else self.c
        self._show()

# 板载：按键、光线、加速度、陀螺仪、蜂鸣器
class _Btn:
    def __init__(self, key):
        self.key = key
    def is_pressed(self):
        return bool(_w.st(self.key))
    def value(self):
        return 1 if self.is_pressed() else 0
    def irq(self, *a, **k):
        pass

class _Light:
    def read(self):
        return int(_w.st('light'))

class _Acc:
    def get_x(self):
        return float(_w.st('ax'))
    def get_y(self):
        return float(_w.st('ay'))
    def get_z(self):
        return float(_w.st('az'))
    def get_strength(self):
        x, y, z = self.get_x(), self.get_y(), self.get_z()
        return (x * x + y * y + z * z) ** 0.5

class _Gyro:
    def get_x(self):
        return float(_w.st('gx'))
    def get_y(self):
        return float(_w.st('gy'))
    def get_z(self):
        return float(_w.st('gz'))

_MEL = {
    'DADADADUM': 'r4:2|g|g|g|eb:8|r:2|f|f|f|d:8|',
    'ENTERTAINER': 'd4:1|d#|e|c5:2|e4:1|c5:2|e4:1|c5:3|c:1|d|d#|e|c|d|e:2|b4:1|d5:2|c:4|',
    'PRELUDE': 'c4:1|e|g|c5|e|g4|c5|e|c4|e|g|c5|e|g4|c5|e|',
    'ODE': 'e4|e|f|g|g|f|e|d|c|c|d|e|e:6|d:2|d:8|e:4|e|f|g|g|f|e|d|c|c|d|e|d:6|c:2|c:8|',
    'NYAN': 'f#5:2|g#|c#:1|d#:2|b4:1|d5:1|c#|b4:2|b|c#5|d|d:1|c#|b4:1|c#5:1|d#|f#|g#|d#|f#|c#|d|b4|c#5|b4|',
    'RINGTONE': 'c4:1|d|e:2|g|d:1|e|f:2|a|e:1|f|g:2|b|c5:4|',
    'FUNK': 'c2:2|c|d#|c:1|f:2|c:1|f:2|f#|g|c|c|g|c:1|f#:2|c:1|f#:2|f|d#|',
    'BLUES': 'c2:2|e|g|a|a#|a|g|e|c2:2|e|g|a|a#|a|g|e|',
    'BIRTHDAY': 'c4:3|c:1|d:4|c:4|f|e:8|c:3|c:1|d:4|c:4|g|f:8|c:3|c:1|c5:4|a4|f|e|d|a#:3|a#:1|a:4|f|g|f:8|',
    'WEDDING': 'c4:4|f:3|f:1|f:8|c:4|g:3|e:1|f:8|c:4|f:3|a:1|c5:4|a4:3|f:1|f:4|e:3|f:1|g:8|',
    'FUNERAL': 'c3:4|c:3|c:1|c:4|d#:3|d:1|d:3|c:1|c:3|b2:1|c3:4|',
    'PUNCHLINE': 'c4:3|g3:1|f#|g|g#:3|g|r|b|c4|',
    'BADDY': 'c3:3|r|d:2|d#|r|c|r|f#:8|',
    'CHASE': 'a4:1|b|c5|b4|a:2|r|a:1|b|c5|b4|a:2|r|a:2|e5|d#|e|f|e|d#|e|',
    'BA_DING': 'b5:1|e6:3|',
    'WAWAWAWAA': 'e3:3|r:1|d#:3|r:1|d:4|r:1|c#:8|',
    'JUMP_UP': 'c5:1|d|e|f|g|',
    'JUMP_DOWN': 'g5:1|f|e|d|c|',
    'POWER_UP': 'g4:1|c5|e|g:2|e:1|g:3|',
    'POWER_DOWN': 'g5:1|d#|c|g4:2|b:1|c5:3|',
}
_NOTE = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}

class _Buzzer:
    Once = 1
    Forever = 2
    OnceInBackground = 4
    ForeverInBackground = 8
    def __init__(self):
        self.ticks = 4
        self.bpm = 120
        self.gen = 0
        for k in _MEL:
            setattr(self, k, k)
    def _notes(self, m):
        out = []
        octave, dur = 4, 4
        for tok in str(m).split('|'):
            tok = tok.strip()
            if not tok:
                continue
            if ':' in tok:
                tok, d = tok.split(':', 1)
                dur = int(d)
            name, rest, semi = tok[0].lower(), tok[1:], 0
            if rest[:1] == '#':
                semi, rest = 1, rest[1:]
            elif rest[:1] == 'b':
                semi, rest = -1, rest[1:]
            if rest.isdigit():
                octave = int(rest)
            ms = int(dur * 60000 / self.bpm / self.ticks)
            if name == 'r':
                out.append((0, ms))
            else:
                n = (octave + 1) * 12 + _NOTE.get(name, 0) + semi
                out.append((int(round(440 * 2 ** ((n - 69) / 12))), ms))
        return out
    def set_tempo(self, ticks=4, bpm=120):
        self.ticks = max(1, int(ticks))
        self.bpm = max(1, int(bpm))
    def pitch(self, freq, beats=None):
        if beats is None:
            _op('tone', int(freq), -1)
        else:
            _op('tone', int(freq), int(int(beats) * 60000 / self.bpm / self.ticks))
    def stop(self):
        self.gen += 1
        _op('tone', 0, 0)
    def redirect(self, pin):
        pass
    def play(self, m, mode=1):
        aio.run(_guard(_buzz_play(m, mode if mode in (4, 8) else (4 if mode == 1 else 8))))

buzzer = _Buzzer()

async def _buzz_pitch(freq, beats):
    ms = int(int(beats) * 60000 / buzzer.bpm / buzzer.ticks)
    _op('tone', int(freq), ms)
    await _sleep(ms / 1000)

async def _buzz_list(notes, loop, gen):
    while True:
        for f, ms in notes:
            if buzzer.gen != gen:
                return
            _op('tone', f, ms) if f else _op('tone', 0, 0)
            await _sleep(ms / 1000)
        if not loop or buzzer.gen != gen:
            break
    if buzzer.gen == gen:
        _op('tone', 0, 0)

async def _buzz_play(m, mode):
    buzzer.gen += 1
    g = buzzer.gen
    notes = buzzer._notes(_MEL.get(m, m))
    loop = mode in (2, 8)
    if mode in (1, 2):
        await _buzz_list(notes, loop, g)
    else:
        aio.run(_guard(_buzz_list(notes, loop, g)))

button_a = _Btn('btnA')
button_b = _Btn('btnB')
light = _Light()
accelerometer = _Acc()
gyroscope = _Gyro()

_pp = _mod('pinpong')
_ppb = _mod('pinpong.board', Board=Board, Pin=Pin, DHT11=DHT11, DHT22=DHT22, Servo=Servo, SR04_URM10=SR04_URM10, NeoPixel=NeoPixel)
_ppe = _mod('pinpong.extension')
_ppu = _mod('pinpong.extension.unihiker', button_a=button_a, button_b=button_b, light=light, accelerometer=accelerometer,
            gyroscope=gyroscope, buzzer=buzzer, Pin=Pin, Board=Board)
_pp.board = _ppb
_pp.extension = _ppe
_ppe.unihiker = _ppu

# ---------- 平台虚拟 RFID ----------
_rfid_value = ''
_rfid_busy = False

def _rfid_on_read(callback):
    async def scan(card):
        global _rfid_value, _rfid_busy
        if _rfid_busy:
            return
        _rfid_value = card
        _rfid_busy = True
        try:
            await callback()
        finally:
            _rfid_busy = False
            _op('rfid', 'ready')
    _on_event('rfid', scan)
    _op('rfid', 'show')

_nfc_pending = None
_nfc_uid = 'no card!'
_nfc_data = {}

def _nfc_offer(card):
    global _nfc_pending
    _nfc_pending = card

def _nfc_init_scan():
    _on_event('nfc_scan', _nfc_offer)
    _op('rfid', 'scan')

def _nfc_scan(expected_uid=''):
    global _nfc_pending, _nfc_uid
    if _nfc_pending is None:
        _nfc_uid = 'no card!'
        return False
    _nfc_uid, _nfc_pending = _nfc_pending, None
    _op('rfid', 'ready')
    return expected_uid == '' or _nfc_uid == expected_uid

def _nfc_read_data(block, index=None):
    if _nfc_uid == 'no card!':
        return 'no card!'
    data = _nfc_data.get((_nfc_uid, int(block)), [0] * 16)
    if index is None:
        return ''.join('0x{:02x} '.format(value) for value in data)
    return data[int(index) - 1]

def _nfc_write_data(block, index, value):
    if _nfc_uid != 'no card!':
        data = _nfc_data.setdefault((_nfc_uid, int(block)), [0] * 16)
        data[int(index) - 1] = int(value) & 255

_mod('ittools_rfid', on_read=_rfid_on_read, card_id=lambda: _rfid_value,
     init_scan=_nfc_init_scan, scan=_nfc_scan, read_uid=lambda: _nfc_uid,
     read_data=_nfc_read_data, write_index_data=_nfc_write_data)

# ---------- siot（MQTT）：由页面连接 WebSocket broker ----------
class _Msg:
    def __init__(self, t, m):
        self.topic = t
        self.payload = str(m).encode()

_siot = {'cb': None, 'subs': [], 'config': (), 'started': False}
def _siot_init(client_id='', server='', port=1883, user='', password=''):
    _siot['config'] = (server, port, user, password, client_id)
def _siot_connect():
    if not _siot['config']:
        print('请先初始化 MQTT')
        return
    _siot['started'] = True
    _op('mqtt_ws', 'connect', *_siot['config'])
    for topic in _siot['subs']:
        _op('mqtt_ws', 'subscribe', topic)
def _siot_stop():
    _siot['started'] = False
    _op('mqtt_ws', 'disconnect')
def _mqtt_in(t, m):
    if _siot['cb']:
        _spawn(_siot['cb'], None, None, _Msg(t, m))
def _siot_sub(topic=''):
    if topic not in _siot['subs']:
        _siot['subs'].append(topic)
        if _siot['started']:
            _op('mqtt_ws', 'subscribe', topic)
def _siot_pub(topic='', data=''):
    if not _siot['started']:
        print('MQTT 还没连接，消息没发出去')
        return
    _op('mqtt_ws', 'publish', str(topic), str(data))
def _siot_cb(f):
    _siot['cb'] = f
_mod('siot', init=_siot_init, connect=_siot_connect, loop=lambda *a: None, stop=_siot_stop, getsubscribe=_siot_sub,
     subscribe=_siot_sub, publish=_siot_pub, publish_save=_siot_pub, set_callback=_siot_cb)

async def _input(prompt=''):
    if prompt:
        print(prompt, end='')
    s = await _sim_ser_line()
    s = s.rstrip('\r\n')
    print(s)
    return s

_SIM_EXTRA = {'get_asset_path_by_name': get_asset_path_by_name, '_buzz_play': _buzz_play, '_buzz_pitch': _buzz_pitch, '_input': _input}
`;
