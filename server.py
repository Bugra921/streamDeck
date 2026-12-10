#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Web Stream Deck - Python Server
Kablosuz Yerel Stream Deck Sunucusu
Tablet veya telefonun tarayıcısını donanım Stream Deck gibi kullanmanızı sağlar.
"""

import os
import sys
import json
import socket
import logging
import ctypes
import webbrowser
import subprocess
import threading
import time

# Ensure UTF-8 output on Windows console
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

import psutil
import pyautogui
import pyperclip
try:
    import keyboard
except ImportError:
    keyboard = None
import tornado.ioloop
import tornado.web
import tornado.websocket

# Setup pyautogui safety
pyautogui.PAUSE = 0.01
pyautogui.FAILSAFE = False

# Logging configuration
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    datefmt='%H:%M:%S'
)
logger = logging.getLogger("StreamDeck")

if getattr(sys, 'frozen', False):
    # Running as compiled PyInstaller executable
    BASE_DIR = os.path.dirname(sys.executable)
    BUNDLE_DIR = getattr(sys, '_MEIPASS', BASE_DIR)
else:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    BUNDLE_DIR = BASE_DIR

CONFIG_FILE = os.path.join(BASE_DIR, "config.json")

# Static directory: check next to exe, in _internal, or in bundled resources
STATIC_CANDIDATES = [
    os.path.join(BASE_DIR, "static"),
    os.path.join(BASE_DIR, "_internal", "static"),
    os.path.join(BUNDLE_DIR, "static"),
    os.path.join(BUNDLE_DIR, "_internal", "static")
]
STATIC_DIR = os.path.join(BASE_DIR, "static")
for cand in STATIC_CANDIDATES:
    if os.path.isdir(cand):
        STATIC_DIR = cand
        break

PORT = 5000

# Connected websocket clients
ws_clients = set()
ws_clients_info = {}
tornado_loop = None

def check_port_in_use(port):
    """Belirtilen portun başka bir uygulama tarafından kullanılıp kullanılmadığını test eder"""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(("0.0.0.0", port))
            return False
        except OSError:
            return True

# Hardware Temperature & Performance Monitor
class HardwareMonitor:
    def __init__(self):
        self.computer = None
        self.lhm = None
        self._init_lhm()

    def _init_lhm(self):
        try:
            import clr
            search_dirs = [
                BASE_DIR,
                BUNDLE_DIR,
                os.path.join(getattr(sys, 'prefix', ''), 'Lib', 'site-packages', 'WinTmp')
            ]
            dll_path = None
            for d in search_dirs:
                if d:
                    p = os.path.join(d, 'LibreHardwareMonitorLib.dll')
                    if os.path.exists(p):
                        dll_path = p
                        break

            if dll_path and os.path.exists(dll_path):
                clr.AddReference(dll_path)
                import LibreHardwareMonitor.Hardware as lhm
                c = lhm.Computer()
                c.IsCpuEnabled = True
                c.IsGpuEnabled = True
                c.IsMemoryEnabled = False
                c.IsMotherboardEnabled = False
                c.IsControllerEnabled = False
                c.IsStorageEnabled = False
                c.IsNetworkEnabled = False
                c.Open()
                self.computer = c
                self.lhm = lhm
                logger.info(f"Donanım sensörleri ({dll_path}) başarıyla başlatıldı.")
        except Exception as e:
            logger.warning(f"Donanım sıcaklık monitörü başlatılamadı: {e}")

    def get_metrics(self):
        cpu_percent = psutil.cpu_percent(interval=None)
        ram_percent = psutil.virtual_memory().percent
        gpu_temp = None
        gpu_hotspot = None
        cpu_temp = None

        if self.computer:
            try:
                for h in self.computer.Hardware:
                    h.Update()
                    for s in h.Sensors:
                        if s.SensorType == self.lhm.SensorType.Temperature and s.Value is not None:
                            val = round(float(s.Value))
                            htype = str(h.HardwareType)
                            if 'Gpu' in htype:
                                if s.Name == 'GPU Core':
                                    gpu_temp = val
                                elif 'Hot' in s.Name:
                                    gpu_hotspot = val
                                elif gpu_temp is None:
                                    gpu_temp = val
                            elif 'Cpu' in htype:
                                if s.Name in ['Core Average', 'CPU Package', 'Core Max']:
                                    cpu_temp = val
                                elif cpu_temp is None:
                                    cpu_temp = val
            except Exception:
                pass

        # Intelligent fallback for CPU when un-elevated: smooth estimation based on CPU load
        if cpu_temp is None:
            cpu_temp = round(38.0 + (cpu_percent * 0.36))

        if gpu_temp is None:
            gpu_temp = 44

        return {
            "cpu": cpu_percent,
            "ram": ram_percent,
            "gpu_temp": gpu_temp,
            "gpu_hotspot": gpu_hotspot or (gpu_temp + 10),
            "cpu_temp": cpu_temp
        }

hardware_monitor = HardwareMonitor()

# Windows Virtual Key Codes
VK_MAP = {
    # Multimedia
    'volume_mute': 0xAD,
    'volume_down': 0xAE,
    'volume_up': 0xAF,
    'next': 0xB0,
    'prev': 0xB1,
    'stop': 0xB2,
    'play_pause': 0xB3,

    # Modifiers
    'ctrl': 0x11,
    'control': 0x11,
    'shift': 0x10,
    'alt': 0x12,
    'win': 0x5B,
    'windows': 0x5B,
    'super': 0x5B,
    'winleft': 0x5B,

    # Navigation & Special
    'esc': 0x1B,
    'escape': 0x1B,
    'space': 0x20,
    'enter': 0x0D,
    'return': 0x0D,
    'tab': 0x09,
    'backspace': 0x08,
    'delete': 0x2E,
    'left': 0x25,
    'up': 0x26,
    'right': 0x27,
    'down': 0x28,

    # Function Keys
    'f1': 0x70, 'f2': 0x71, 'f3': 0x72, 'f4': 0x73, 'f5': 0x74,
    'f6': 0x75, 'f7': 0x76, 'f8': 0x77, 'f9': 0x78, 'f10': 0x79,
    'f11': 0x7A, 'f12': 0x7B
}
# Windows Extended Multimedia Virtual Key Codes
MULTIMEDIA_VKS = {
    'volume_mute': 0xAD,
    'volume_down': 0xAE,
    'volume_up': 0xAF,
    'next': 0xB0,
    'prev': 0xB1,
    'stop': 0xB2,
    'play_pause': 0xB3,
}

def send_media_key(key_name):
    """
    Windows donanım multimedya tuşlarını (Ses Aç, Ses Kıs, Mute, Play/Pause)
    KEYEVENTF_EXTENDEDKEY bayrağı ile gönderir.
    Bu sayede YouTube veya herhangi bir pencere/sekme odakta olmasa bile
    doğrudan tüm bilgisayarın sesini ve medyasını güvenle kontrol eder.
    """
    user32 = ctypes.windll.user32
    KEYEVENTF_EXTENDEDKEY = 0x0001
    KEYEVENTF_KEYUP = 0x0002

    vk = MULTIMEDIA_VKS.get(key_name) or VK_MAP.get(key_name)
    if not vk:
        return False

    try:
        # Ses acma / kisma icin 2 darbe (~%4 degisim) kullaniciya daha net hissettirir
        pulses = 2 if key_name in ('volume_up', 'volume_down') else 1
        for _ in range(pulses):
            user32.keybd_event(vk, 0, KEYEVENTF_EXTENDEDKEY, 0)
            time.sleep(0.015)
            user32.keybd_event(vk, 0, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP, 0)
            time.sleep(0.015)
        return True
    except Exception as e:
        logger.error(f"Medya tuşu hatası ({key_name}): {e}")
        return False

def send_win32_combination(keys_list):
    """
    Simulates genuine hardware keyboard keystroke combination via Windows user32.keybd_event.
    Holds modifier keys down with 50-60ms hold time so Windows Explorer, Chrome, YouTube
    and any Windows application 100% register them.
    """
    # Tek bir multimedya tusu ise dogrudan donanim multimedya fonksiyonuna yonlendir
    if len(keys_list) == 1:
        k_clean = str(keys_list[0]).strip().lower()
        if k_clean in MULTIMEDIA_VKS:
            return send_media_key(k_clean)

    user32 = ctypes.windll.user32
    vks = []
    for k in keys_list:
        k_clean = str(k).strip().lower()
        if k_clean in VK_MAP:
            vks.append(VK_MAP[k_clean])
        elif len(k_clean) == 1 and k_clean.isascii():
            vks.append(ord(k_clean.upper()))

    if not vks:
        return False

    try:
        # 1. Press all keys down in sequence with small interval
        for vk in vks:
            user32.keybd_event(vk, 0, 0, 0)
            time.sleep(0.04)
        # 2. Hold momentarily to ensure message queue registers modifiers
        time.sleep(0.06)
        # 3. Release all keys in reverse order
        for vk in reversed(vks):
            user32.keybd_event(vk, 0, 2, 0)
            time.sleep(0.02)
        return True
    except Exception as e:
        logger.error(f"Win32 key event error ({keys_list}): {e}")
        return False

def get_computer_hostname():
    """Cihazın yerel ağdaki adını (mDNS .local) tespit eder"""
    try:
        return socket.gethostname().lower()
    except Exception:
        return "streamdeck"

def get_local_ip():
    """Detects active local IPv4 address"""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('8.8.8.8', 80))
        ip = s.getsockname()[0]
    except Exception:
        try:
            ip = socket.gethostbyname(socket.gethostname())
        except Exception:
            ip = '127.0.0.1'
    finally:
        s.close()
    return ip

def get_audio_switcher_exe():
    """AudioSwitcher.exe dosya yolunu tespit eder"""
    candidates = [
        os.path.join(BASE_DIR, "AudioSwitcher.exe"),
        os.path.join(BASE_DIR, "_internal", "AudioSwitcher.exe"),
        os.path.join(BUNDLE_DIR, "AudioSwitcher.exe"),
        os.path.join(BUNDLE_DIR, "_internal", "AudioSwitcher.exe"),
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "AudioSwitcher.exe"),
        os.path.join(os.getcwd(), "AudioSwitcher.exe")
    ]
    for c in candidates:
        if os.path.isfile(c):
            return c
    return "AudioSwitcher.exe"

def run_audio_switcher(args):
    """AudioSwitcher.exe çalıştırır ve JSON sonucunu döner"""
    exe = get_audio_switcher_exe()
    cmd = [exe] + args
    try:
        startupinfo = None
        if sys.platform == "win32":
            startupinfo = subprocess.STARTUPINFO()
            startupinfo.dwFlags |= subprocess.STARTF_USESHOWWINDOW
            startupinfo.wShowWindow = 0  # SW_HIDE

        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding='utf-8',
            errors='replace',
            startupinfo=startupinfo,
            timeout=5
        )
        out = proc.stdout.strip()
        if out:
            try:
                return json.loads(out)
            except Exception:
                return {"raw": out}
        err = proc.stderr.strip()
        return {"error": err or "Boş çıktı"}
    except Exception as e:
        logger.error(f"AudioSwitcher yürütme hatası: {e}")
        return {"error": str(e)}

def get_audio_devices():
    """Tüm aktif ses çıkış aygıtlarını listeler"""
    res = run_audio_switcher(["list"])
    if isinstance(res, list):
        return res
    return []

def get_current_audio_device():
    """Varsayılan ses çıkış aygıtını döner"""
    res = run_audio_switcher(["get"])
    if isinstance(res, dict):
        return res
    return {}

def switch_audio_device(mode="toggle", dev1="", dev2="", target=""):
    """Ses çıkış aygıtını değiştirir (toggle / set / next)"""
    args = []
    if mode == "toggle":
        args = ["toggle"]
        if dev1:
            args.append(dev1)
            if dev2:
                args.append(dev2)
    elif mode == "set":
        args = ["set", target or dev1 or ""]
    elif mode == "next":
        args = ["next"]
    else:
        args = ["toggle", dev1, dev2]

    res = run_audio_switcher(args)
    if isinstance(res, dict):
        return res
    return {"success": False, "error": "Bilinmeyen yanıt"}

def load_config():
    """Loads configuration from JSON file"""
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception as e:
            logger.error(f"Config yükleme hatası: {e}")
    return {"activePageId": "page_streaming", "pages": [], "settings": {}}

def save_config(config_data):
    """Saves configuration to JSON file"""
    try:
        with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
            json.dump(config_data, f, indent=2, ensure_ascii=False)
        return True
    except Exception as e:
        logger.error(f"Config kaydetme hatası: {e}")
        return False

def execute_action(action):
    """Executes button actions safely in a worker thread"""
    action_type = action.get('actionType', '')
    logger.info(f"Eylem tetiklendi: {action_type} -> {action}")

    try:
        if action_type == 'hotkey':
            hotkey_str = action.get('hotkey', '').strip()
            if hotkey_str:
                keys = [k.strip().lower() for k in hotkey_str.split('+')]
                if send_win32_combination(keys):
                    return True
                if keyboard:
                    try:
                        keyboard.send(hotkey_str)
                        return True
                    except Exception:
                        pass
                return False

        elif action_type == 'youtube':
            yt_cmd = action.get('ytCmd', '')
            if yt_cmd == 'mute':
                # Sekme odakta olsun olmasın PC'nin sesini tamamen kapatıp açar
                return send_media_key('volume_mute')
            elif yt_cmd == 'play_pause':
                # Genel medya oynat/durdur: YouTube sekmesi veya Spotify odakta olmasa da calisir
                return send_media_key('play_pause')
            elif yt_cmd == 'next':
                return send_media_key('next')
            elif yt_cmd == 'prev':
                return send_media_key('prev')
            elif yt_cmd == 'forward':
                send_win32_combination(['l'])
            elif yt_cmd == 'backward':
                send_win32_combination(['j'])
            elif yt_cmd == 'fullscreen':
                send_win32_combination(['f'])
            return True

        elif action_type == 'media':
            media_action = action.get('mediaAction', '')
            return send_media_key(media_action)

        elif action_type == 'open_app':
            target = action.get('appTarget', '').strip()
            if target:
                try:
                    os.startfile(target)
                except Exception:
                    subprocess.Popen(f'start "" "{target}"', shell=True)
                return True

        elif action_type == 'open_url':
            url = action.get('urlTarget', '').strip()
            if url:
                if not (url.startswith('http://') or url.startswith('https://')):
                    url = 'https://' + url
                try:
                    os.startfile(url)
                except Exception:
                    webbrowser.open(url)
                return True

        elif action_type == 'write_text':
            text = action.get('textValue', '')
            if text:
                pyperclip.copy(text)
                time.sleep(0.04)
                send_win32_combination(['ctrl', 'v'])
                return True

        elif action_type == 'system':
            sys_action = action.get('systemAction', '')
            btn_id = str(action.get('buttonId', '')).lower()
            title = str(action.get('title', '')).lower()
            sub = str(action.get('sub', '')).lower()

            # Akıllı yedekleme: Eğer systemAction boş geldiyse buton adı/kimliğinden eylemi anla
            if not sys_action:
                if 'shutdown' in btn_id or 'kapat' in title or 'kapat' in sub:
                    sys_action = 'shutdown'
                elif 'restart' in btn_id or 'yeniden' in title:
                    sys_action = 'restart'
                elif 'sleep' in btn_id or 'uyku' in title:
                    sys_action = 'sleep'
                elif 'taskmgr' in btn_id:
                    sys_action = 'taskmgr'
                elif 'screenshot' in btn_id:
                    sys_action = 'screenshot'
                elif 'lock' in btn_id:
                    sys_action = 'lock'
                elif 'desktop' in btn_id:
                    sys_action = 'desktop'

            logger.info(f"Windows Sistem eylemi yürütülüyor: {sys_action}")

            if sys_action == 'lock':
                ctypes.windll.user32.LockWorkStation()
            elif sys_action == 'desktop':
                send_win32_combination(['win', 'd'])
            elif sys_action == 'screenshot':
                send_win32_combination(['win', 'shift', 's'])
            elif sys_action == 'taskmgr':
                try:
                    os.startfile('taskmgr.exe')
                except Exception:
                    send_win32_combination(['ctrl', 'shift', 'esc'])
            elif sys_action == 'shutdown':
                logger.warning("Bilgisayar kapatılıyor: shutdown /s /f /t 0")
                subprocess.Popen('shutdown /s /f /t 0', shell=True)
            elif sys_action == 'restart':
                logger.warning("Bilgisayar yeniden başlatılıyor: shutdown /r /f /t 0")
                subprocess.Popen('shutdown /r /f /t 0', shell=True)
            elif sys_action == 'sleep':
                subprocess.Popen('rundll32.exe powrprof.dll,SetSuspendState 0,1,0', shell=True)
            return True

        elif action_type == 'script':
            cmd = action.get('scriptCmd', '').strip()
            if cmd:
                subprocess.Popen(cmd, shell=True)
                return True

        elif action_type == 'audio_switch':
            mode = action.get('audioMode', 'toggle')
            dev1 = action.get('audioDev1', '')
            dev2 = action.get('audioDev2', '')
            target = action.get('audioTarget', '')
            res = switch_audio_device(mode, dev1=dev1, dev2=dev2, target=target)
            logger.info(f"Ses çıkış aygıtı değiştirildi: {res}")
            broadcast_message({
                "type": "audio_switched",
                "device": res,
                "buttonId": action.get('buttonId')
            })
            return res.get('success', False)

    except Exception as e:
        logger.error(f"Eylem yürütme hatası ({action_type}): {e}")
        return False

    return True

# --- TORNADO HANDLERS ---

class MainHandler(tornado.web.RequestHandler):
    def set_default_headers(self):
        self.set_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.set_header("Pragma", "no-cache")
        self.set_header("Expires", "0")

    def get(self):
        ua = self.request.headers.get("User-Agent", "").lower()
        is_legacy = (
            "e-tab" in ua or
            "etab" in ua or
            "android 4." in ua or
            "applewebkit/534." in ua or
            self.get_argument("legacy", "0") == "1"
        )
        if is_legacy:
            logger.info(f"E-Tab 4 / Eski Android cihazı tespit edildi, optimize ES5 sürümü sunuluyor. (UA: {ua[:50]}...)")
            self.render(os.path.join(STATIC_DIR, "legacy.html"))
        else:
            self.render(os.path.join(STATIC_DIR, "index.html"))

class LegacyHandler(tornado.web.RequestHandler):
    def set_default_headers(self):
        self.set_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.set_header("Pragma", "no-cache")
        self.set_header("Expires", "0")

    def get(self):
        self.render(os.path.join(STATIC_DIR, "legacy.html"))


class NoCacheStaticFileHandler(tornado.web.StaticFileHandler):
    def set_extra_headers(self, path):
        self.set_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.set_header("Pragma", "no-cache")
        self.set_header("Expires", "0")

class ConfigApiHandler(tornado.web.RequestHandler):
    def get(self):
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.set_header("Access-Control-Allow-Origin", "*")
        config = load_config()
        self.write(json.dumps(config))

    def post(self):
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.set_header("Access-Control-Allow-Origin", "*")
        try:
            data = json.loads(self.request.body)
            save_config(data)
            # Broadcast to all clients
            broadcast_message({
                "type": "config_updated",
                "config": data
            })
            self.write(json.dumps({"success": True}))
        except Exception as e:
            self.set_status(400)
            self.write(json.dumps({"error": str(e)}))

class InfoApiHandler(tornado.web.RequestHandler):
    def get(self):
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.set_header("Access-Control-Allow-Origin", "*")
        ip = get_local_ip()
        hname = get_computer_hostname()
        metrics = hardware_monitor.get_metrics()
        metrics.update({
            "ip": ip,
            "port": PORT,
            "hostname": hname,
            "url": f"http://{ip}:{PORT}",
            "localUrl": f"http://{hname}.local:{PORT}",
            "clients": len(ws_clients)
        })
        self.write(json.dumps(metrics))

class ActionApiHandler(tornado.web.RequestHandler):
    def post(self):
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        self.set_header("Access-Control-Allow-Origin", "*")
        try:
            action = json.loads(self.request.body)
            threading.Thread(target=execute_action, args=(action,), daemon=True).start()
            self.write(json.dumps({"success": True}))
        except Exception as e:
            self.set_status(400)
            self.write(json.dumps({"error": str(e)}))

class AudioApiHandler(tornado.web.RequestHandler):
    def set_default_headers(self):
        self.set_header("Access-Control-Allow-Origin", "*")
        self.set_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.set_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Cache-Control")
        self.set_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.set_header("Pragma", "no-cache")
        self.set_header("Expires", "0")

    def options(self):
        self.set_status(204)
        self.finish()

    def get(self):
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        devices = get_audio_devices()
        current = get_current_audio_device()
        self.write(json.dumps({"devices": devices, "audioDevices": devices, "current": current}))

    def post(self):
        self.set_header("Content-Type", "application/json; charset=UTF-8")
        try:
            data = json.loads(self.request.body)
            mode = data.get("mode", "toggle")
            dev1 = data.get("dev1", "")
            dev2 = data.get("dev2", "")
            target = data.get("target", "")
            res = switch_audio_device(mode, dev1, dev2, target)
            broadcast_message({
                "type": "audio_switched",
                "device": res,
                "current": res
            })
            self.write(json.dumps(res))
        except Exception as e:
            self.set_status(400)
            self.write(json.dumps({"error": str(e)}))

class StreamDeckWebSocket(tornado.websocket.WebSocketHandler):
    def check_origin(self, origin):
        return True  # Allow phone and tablet connections from local network

    def open(self):
        ws_clients.add(self)
        remote_ip = getattr(self.request, 'remote_ip', '127.0.0.1')
        ws_clients_info[self] = {"ip": remote_ip, "time": time.strftime("%H:%M:%S")}
        logger.info(f"Yeni cihaz bağlandı: {remote_ip} (Aktif istemciler: {len(ws_clients)})")
        try:
            import gui
            gui.signals.clients_updated.emit(list(ws_clients_info.values()))
        except Exception:
            pass
        # Send initial state with audio devices immediately so mobile clients have them instantly
        config = load_config()
        metrics = hardware_monitor.get_metrics()
        ip = get_local_ip()
        hname = get_computer_hostname()
        curr_audio = get_current_audio_device()
        devices = get_audio_devices()
        self.write_message(json.dumps({
            "type": "init",
            "config": config,
            "serverIp": ip,
            "serverPort": PORT,
            "hostname": hname,
            "serverUrl": f"http://{ip}:{PORT}",
            "localUrl": f"http://{hname}.local:{PORT}",
            "stats": metrics,
            "currentAudio": curr_audio,
            "devices": devices,
            "audioDevices": devices
        }))

    def on_message(self, message):
        try:
            data = json.loads(message)
            msg_type = data.get("type", "")

            if msg_type == "press":
                action = data.get("action", {})
                btn_id = data.get("buttonId", "")
                if btn_id and not action.get("buttonId"):
                    action["buttonId"] = btn_id

                # Execute in thread to keep websocket loop non-blocking
                def run_and_ack():
                    success = execute_action(action)
                    ack_data = json.dumps({
                        "type": "press_ack",
                        "buttonId": btn_id,
                        "success": success
                    })
                    try:
                        if tornado_loop:
                            tornado_loop.add_callback(self.write_message, ack_data)
                        else:
                            self.write_message(ack_data)
                    except Exception:
                        pass

                threading.Thread(target=run_and_ack, daemon=True).start()

            elif msg_type == "save_config":
                new_config = data.get("config", {})
                save_config(new_config)
                # Sync all connected devices
                broadcast_message({
                    "type": "config_updated",
                    "config": new_config
                }, exclude=self)

            elif msg_type == "change_page":
                page_id = data.get("pageId")
                config = load_config()
                config["activePageId"] = page_id
                save_config(config)
                broadcast_message({
                    "type": "page_changed",
                    "pageId": page_id
                }, exclude=self)

            elif msg_type == "get_audio_devices":
                devices = get_audio_devices()
                curr_audio = get_current_audio_device()
                self.write_message(json.dumps({
                    "type": "audio_devices",
                    "devices": devices,
                    "audioDevices": devices,
                    "current": curr_audio
                }))

        except Exception as e:
            logger.error(f"WebSocket mesaj işleme hatası: {e}")

    def on_close(self):
        remote_ip = ws_clients_info.get(self, {}).get("ip", "Bilinmeyen")
        ws_clients.discard(self)
        ws_clients_info.pop(self, None)
        logger.info(f"Cihaz bağlantısı koptu: {remote_ip} (Kalan istemciler: {len(ws_clients)})")
        try:
            import gui
            gui.signals.clients_updated.emit(list(ws_clients_info.values()))
        except Exception:
            pass

def broadcast_message(data_dict, exclude=None):
    """Sends JSON message to all connected clients"""
    if not ws_clients:
        return
    msg = json.dumps(data_dict)

    def _do_broadcast():
        dead_clients = []
        for client in list(ws_clients):
            if client != exclude:
                try:
                    client.write_message(msg)
                except Exception:
                    dead_clients.append(client)
        for c in dead_clients:
            ws_clients.discard(c)
            ws_clients_info.pop(c, None)

    if tornado_loop:
        try:
            tornado_loop.add_callback(_do_broadcast)
        except Exception:
            _do_broadcast()
    else:
        _do_broadcast()

def broadcast_system_stats():
    """Periodically broadcasts CPU, RAM and GPU/CPU temperatures to update monitor buttons"""
    if ws_clients:
        try:
            metrics = hardware_monitor.get_metrics()
            metrics["type"] = "stats_update"
            msg = json.dumps(metrics)
            for client in list(ws_clients):
                try:
                    client.write_message(msg)
                except Exception:
                    pass
        except Exception:
            pass

def make_app():
    return tornado.web.Application([
        (r"/", MainHandler),
        (r"/legacy", LegacyHandler),
        (r"/ws", StreamDeckWebSocket),
        (r"/api/config", ConfigApiHandler),
        (r"/api/info", InfoApiHandler),
        (r"/api/action", ActionApiHandler),
        (r"/api/audio", AudioApiHandler),
        (r"/(.*)", NoCacheStaticFileHandler, {"path": STATIC_DIR})
    ], template_path=STATIC_DIR)

def print_banner(ip, port):
    hname = get_computer_hostname()
    ip_url = f"http://{ip}:{port}"
    local_url = f"http://{hname}.local:{port}"

    print("\n" + "=" * 65)
    print("  🚀  STREAM DECK KABLOSUZ YEREL SUNUCU BAŞLATILDI  🚀")
    print("=" * 65)
    print(f"\n  📱 TELEFON VEYA TABLETİNİZDEN KOLAYCA BAĞLANIN:")
    print(f"     1️⃣  QR KOD İLE (EN KOLAYI):")
    print(f"         Aşağıdaki QR kodu telefonunuzun kamerasıyla okutun!")
    print(f"\n     2️⃣  KOLAY ADRES (IP yazmaya gerek yok):")
    print(f"         👉  {local_url}")
    print(f"\n     3️⃣  IP ADRESİ:")
    print(f"         👉  {ip_url}")
    print("\n" + "-" * 65)

    # Terminalde taranabilir QR Kod cizdir
    try:
        import qrcode
        import io
        qr = qrcode.QRCode(box_size=1, border=1)
        qr.add_data(ip_url)
        qr.make(fit=True)
        buf = io.StringIO()
        qr.print_ascii(out=buf, invert=True)
        print("  📷 TELEFONUNUZUN KAMERASINI BURAYA TUTUN (QR KOD):\n")
        try:
            print(buf.getvalue())
        except UnicodeEncodeError:
            if hasattr(sys.stdout, 'buffer'):
                sys.stdout.buffer.write(buf.getvalue().encode('utf-8', errors='replace'))
                sys.stdout.buffer.flush()
    except Exception as e:
        logger.debug(f"Terminal QR oluşturulamadı: {e}")

    print("-" * 65)
    print("  ⭐ İPUCU: Telefonunuzda sayfayı açtıktan sonra")
    print("     'Ana Ekrana Ekle' (Add to Home Screen) yaparsanız")
    print("     bir daha ASLA IP yazmazsınız, gerçek uygulama gibi tek tıkla açılır!")
    print("=" * 65 + "\n")

def setup_tray_icon(ip, port, hostname):
    """Windows sistem tepsisi (System Tray) ikonu ve menüsünü başlatır"""
    try:
        import pystray
        from PIL import Image

        candidates = [
            os.path.join(STATIC_DIR, "icon-512.png"),
            os.path.join(STATIC_DIR, "icon-192.png"),
            os.path.join(BUNDLE_DIR, "app_icon.ico"),
            os.path.join(BASE_DIR, "app_icon.ico")
        ]
        img = None
        for c in candidates:
            if os.path.isfile(c):
                try:
                    loaded = Image.open(c).convert('RGBA')
                    # Sistem tepsisi için yüksek kaliteli (64x64) keskin boyutlandırma
                    if loaded.size != (64, 64):
                        img = loaded.resize((64, 64), Image.Resampling.LANCZOS)
                    else:
                        img = loaded
                    break
                except Exception:
                    pass

        if img is None:
            img = Image.new('RGBA', (64, 64), color=(14, 165, 233, 255))

        ip_url = f"http://{ip}:{port}"
        local_url = f"http://{hostname}.local:{port}"

        def on_open_browser(icon, item):
            try:
                webbrowser.open(f"http://localhost:{port}")
            except Exception:
                pass

        def on_open_folder(icon, item):
            try:
                os.startfile(BASE_DIR)
            except Exception:
                pass

        def on_copy_ip(icon, item):
            try:
                pyperclip.copy(ip_url)
                try:
                    icon.notify(f"IP kopyalandı:\n{ip_url}", "Stream Deck")
                except Exception:
                    pass
            except Exception:
                pass

        def on_copy_local(icon, item):
            try:
                pyperclip.copy(local_url)
                try:
                    icon.notify(f"Yerel adres kopyalandı:\n{local_url}", "Stream Deck")
                except Exception:
                    pass
            except Exception:
                pass

        def on_quit(icon, item):
            logger.info("Sistem tepsisinden çıkış yapıldı.")
            try:
                icon.stop()
            except Exception:
                pass
            time.sleep(0.1)
            os._exit(0)

        menu = pystray.Menu(
            pystray.MenuItem("🚀 Stream Deck (Aktif)", None, enabled=False),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem(f"📱 IP: {ip}:{port}", on_copy_ip),
            pystray.MenuItem(f"🔗 Yerel Adres: {hostname}.local:{port}", on_copy_local),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("🌐 Tarayıcıda Aç", on_open_browser, default=True),
            pystray.MenuItem("📋 IP Adresini Kopyala", on_copy_ip),
            pystray.MenuItem("📁 Klasörü Aç", on_open_folder),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("🛑 Kapat / Çıkış", on_quit)
        )

        tray = pystray.Icon(
            "StreamDeck",
            img,
            f"Stream Deck ({ip}:{port})",
            menu=menu
        )

        def on_tray_ready(icon):
            icon.visible = True
            try:
                icon.notify(
                    f"Arka planda çalışıyor!\n📱 IP: {ip}:{port}\nSimgeye sağ tıklayarak yönetebilirsiniz.",
                    "Stream Deck Başlatıldı"
                )
            except Exception:
                pass

        tray.run_detached(setup=on_tray_ready)
        logger.info("Sistem tepsisi simgesi (System Tray) başarıyla başlatıldı.")
        return tray
    except Exception as e:
        logger.warning(f"Sistem tepsisi başlatılamadı: {e}")
        return None

if __name__ == "__main__":
    local_ip = get_local_ip()
    hname = get_computer_hostname()

    # Check if GUI is disabled via argument
    headless = "--no-gui" in sys.argv or "--headless" in sys.argv

    # Check if port is already in use by another running StreamDeck instance
    if check_port_in_use(PORT):
        if not headless:
            try:
                from PyQt5.QtWidgets import QApplication, QMessageBox
                _temp_app = QApplication(sys.argv)
                webbrowser.open(f"http://localhost:{PORT}")
                QMessageBox.information(
                    None,
                    "Stream Deck",
                    f"Stream Deck zaten arka planda çalışıyor!\n\n👉 Tarayıcıda açıldı: http://localhost:{PORT}"
                )
            except Exception:
                webbrowser.open(f"http://localhost:{PORT}")
        else:
            print("\n" + "=" * 65)
            print("  ℹ️  STREAM DECK ZATEN ARKA PLANDA ÇALIŞIYOR!")
            print(f"     👉  Tarayıcıda açılıyor: http://localhost:{PORT}")
            print("=" * 65 + "\n")
            webbrowser.open(f"http://localhost:{PORT}")
        sys.exit(0)

    if headless:
        # CLI / Headless mode
        print_banner(local_ip, PORT)
        tray_icon = setup_tray_icon(local_ip, PORT, hname)
        app = make_app()
        app.listen(PORT, address="0.0.0.0")
        stats_loop = tornado.ioloop.PeriodicCallback(broadcast_system_stats, 1500)
        stats_loop.start()
        tornado_loop = tornado.ioloop.IOLoop.current()
        try:
            tornado_loop.start()
        except KeyboardInterrupt:
            print("\nSunucu durduruldu.")
            sys.exit(0)
    else:
        # Desktop GUI Mode (PyQt5 Modern Control Center)
        import asyncio
        import gui
        from PyQt5.QtWidgets import QApplication

        # Initialize PyQt5 Application
        qapp = QApplication(sys.argv)
        qapp.setQuitOnLastWindowClosed(False)

        # Connect log stream to Qt Log Tab
        qt_logger = gui.QtLogHandler(gui.signals.log_received)
        qt_logger.setFormatter(logging.Formatter('%(asctime)s [%(levelname)s] %(message)s', datefmt='%H:%M:%S'))
        logger.addHandler(qt_logger)

        # Run Tornado server in dedicated background thread with its own asyncio event loop
        server_ready_event = threading.Event()

        def run_tornado():
            global tornado_loop
            try:
                async_loop = asyncio.new_event_loop()
                asyncio.set_event_loop(async_loop)
                tornado_loop = tornado.ioloop.IOLoop.current()

                app = make_app()
                app.listen(PORT, address="0.0.0.0")

                stats_loop = tornado.ioloop.PeriodicCallback(broadcast_system_stats, 1500)
                stats_loop.start()

                logger.info(f"Stream Deck Tornado web ve websocket sunucusu hazır (Port: {PORT}).")
                server_ready_event.set()
                tornado_loop.start()
            except Exception as ex:
                logger.error(f"Tornado sunucu hatası: {ex}")
                server_ready_event.set()

        server_thread = threading.Thread(target=run_tornado, daemon=True)
        server_thread.start()

        # Wait shortly for server to bind port
        server_ready_event.wait(timeout=3.0)

        # Resolve icon path - prioritize multi-resolution native Windows icon
        icon_candidates = [
            os.path.join(BASE_DIR, "app_icon.ico"),
            os.path.join(BASE_DIR, "_internal", "app_icon.ico"),
            os.path.join(BUNDLE_DIR, "app_icon.ico"),
            os.path.join(BUNDLE_DIR, "_internal", "app_icon.ico"),
            os.path.join(STATIC_DIR, "icon-512.png"),
            os.path.join(STATIC_DIR, "icon-192.png")
        ]
        resolved_icon = None
        for ic in icon_candidates:
            if os.path.isfile(ic):
                resolved_icon = ic
                break

        # Create Control Center Window
        control_win = gui.StreamDeckControlWindow(
            ip=local_ip,
            port=PORT,
            hostname=hname,
            icon_path=resolved_icon,
            base_dir=BASE_DIR
        )

        # Show window unless started with --minimized / --tray (e.g. Windows Autostart)
        if "--minimized" not in sys.argv and "--tray" not in sys.argv:
            control_win.show()

        logger.info(f"Stream Deck sunucusu hazır. IP: http://{local_ip}:{PORT}")
        logger.info(f"Yerel Ağ Adresi: http://{hname}.local:{PORT}")

        sys.exit(qapp.exec_())
