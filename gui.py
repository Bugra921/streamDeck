# -*- coding: utf-8 -*-
"""
Stream Deck - Kontrol Merkezi & Masaüstü Yönetim Arayüzü (PyQt5)
Konsol penceresi yerine modern, şık, karanlık temalı bir masaüstü kontrol paneli sunar.
"""

import os
import sys
import io
import time
import winreg
import logging
import webbrowser
import subprocess

from PyQt5.QtWidgets import (
    QApplication, QMainWindow, QWidget, QVBoxLayout, QHBoxLayout,
    QLabel, QPushButton, QCheckBox, QPlainTextEdit, QTabWidget,
    QSystemTrayIcon, QMenu, QAction, QFrame, QScrollArea, QMessageBox
)
from PyQt5.QtGui import QIcon, QPixmap, QImage, QFont, QColor, QPalette, QTextCursor
from PyQt5.QtCore import Qt, pyqtSignal, QObject, QSize

logger = logging.getLogger("StreamDeck")

REG_RUN_PATH = r"Software\Microsoft\Windows\CurrentVersion\Run"
REG_APP_NAME = "StreamDeck"

class ServerSignals(QObject):
    log_received = pyqtSignal(str)
    clients_updated = pyqtSignal(list)
    status_changed = pyqtSignal(str, bool)

signals = ServerSignals()

class QtLogHandler(logging.Handler):
    """Python logging mesajlarını Qt Canlı Günlük Sekmesine yönlendirir"""
    def __init__(self, signal):
        super().__init__()
        self.signal = signal

    def emit(self, record):
        try:
            msg = self.format(record)
            self.signal.emit(msg)
        except Exception:
            pass

def is_autostart_enabled():
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, REG_RUN_PATH, 0, winreg.KEY_READ) as key:
            val, _ = winreg.QueryValueEx(key, REG_APP_NAME)
            return bool(val)
    except FileNotFoundError:
        return False
    except Exception:
        return False

def set_autostart(enable=True):
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, REG_RUN_PATH, 0, winreg.KEY_SET_VALUE) as key:
            if enable:
                if getattr(sys, 'frozen', False):
                    target = f'"{sys.executable}"'
                else:
                    py_exe = sys.executable.replace("python.exe", "pythonw.exe")
                    script = os.path.abspath(sys.argv[0])
                    target = f'"{py_exe}" "{script}"'
                winreg.SetValueEx(key, REG_APP_NAME, 0, winreg.REG_SZ, target)
                logger.info(f"Windows otomatik başlatma etkinleştirildi: {target}")
            else:
                try:
                    winreg.DeleteValue(key, REG_APP_NAME)
                    logger.info("Windows otomatik başlatma kaldırıldı.")
                except FileNotFoundError:
                    pass
        return True
    except Exception as e:
        logger.error(f"Otomatik başlatma ayarı değiştirilemedi: {e}")
        return False

def generate_qr_pixmap(url, size=160):
    """Verilen URL için telefon kamerasıyla taranabilir yüksek kaliteli QPixmap oluşturur"""
    try:
        import qrcode
        qr = qrcode.QRCode(box_size=6, border=2)
        qr.add_data(url)
        qr.make(fit=True)
        img = qr.make_image(fill_color="#0f172a", back_color="white").convert("RGBA")
        data = img.tobytes("raw", "RGBA")
        qimg = QImage(data, img.size[0], img.size[1], QImage.Format_RGBA8888)
        pixmap = QPixmap.fromImage(qimg)
        return pixmap.scaled(size, size, Qt.KeepAspectRatio, Qt.SmoothTransformation)
    except Exception as e:
        logger.warning(f"QR kod oluşturulamadı: {e}")
        return None

DARK_STYLESHEET = """
QMainWindow {
    background-color: #0f172a;
    color: #f8fafc;
}

QWidget {
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    color: #f8fafc;
}

/* Tab Bar */
QTabWidget::pane {
    border: 1px solid rgba(255, 255, 255, 0.08);
    background-color: #0f172a;
    border-radius: 12px;
}

QTabBar::tab {
    background-color: #1e293b;
    color: #94a3b8;
    padding: 10px 26px;
    min-width: 155px;
    font-size: 13px;
    font-weight: 600;
    border-top-left-radius: 8px;
    border-top-right-radius: 8px;
    margin-right: 4px;
    border: 1px solid rgba(255, 255, 255, 0.05);
    border-bottom: none;
}

QTabBar::tab:selected {
    background-color: #0f172a;
    color: #38bdf8;
    border-top: 2px solid #0ea5e9;
    border-left: 1px solid rgba(255, 255, 255, 0.1);
    border-right: 1px solid rgba(255, 255, 255, 0.1);
}

QTabBar::tab:hover:!selected {
    background-color: #334155;
    color: #f1f5f9;
}

/* Kart Panelleri */
QFrame.Card {
    background-color: #1e293b;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 12px;
}

/* Butonlar */
QPushButton {
    background-color: #334155;
    color: #f8fafc;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    padding: 8px 14px;
    font-size: 12px;
    font-weight: 600;
}

QPushButton:hover {
    background-color: #475569;
    border-color: rgba(255, 255, 255, 0.2);
}

QPushButton:pressed {
    background-color: #1e293b;
}

/* Birincil Aksiyon Butonu */
QPushButton.PrimaryBtn {
    background-color: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 #0284c7, stop:1 #0ea5e9);
    color: #ffffff;
    border: none;
    font-size: 13px;
    font-weight: 700;
    padding: 10px 18px;
    border-radius: 8px;
}

QPushButton.PrimaryBtn:hover {
    background-color: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 #0369a1, stop:1 #38bdf8);
}

QPushButton.CopyBtn {
    background-color: rgba(14, 165, 233, 0.15);
    color: #38bdf8;
    border: 1px solid rgba(14, 165, 233, 0.3);
    border-radius: 6px;
    padding: 5px 10px;
    font-size: 11px;
}

QPushButton.CopyBtn:hover {
    background-color: rgba(14, 165, 233, 0.25);
    border-color: #38bdf8;
}

QPushButton.DangerBtn {
    background-color: rgba(239, 68, 68, 0.15);
    color: #f87171;
    border: 1px solid rgba(239, 68, 68, 0.3);
    border-radius: 8px;
    padding: 6px 14px;
    font-size: 12px;
    font-weight: 600;
}

QPushButton.DangerBtn:hover {
    background-color: rgba(239, 68, 68, 0.25);
    color: #fca5a5;
    border-color: #ef4444;
}

/* Checkbox */
QCheckBox {
    spacing: 8px;
    font-size: 12px;
    color: #cbd5e1;
    font-weight: 500;
}

QCheckBox::indicator {
    width: 18px;
    height: 18px;
    border-radius: 5px;
    border: 1px solid #475569;
    background-color: #0f172a;
}

QCheckBox::indicator:hover {
    border-color: #0ea5e9;
}

QCheckBox::indicator:checked {
    background-color: #0ea5e9;
    border-color: #38bdf8;
    image: none;
}

/* Canlı Log Konsol Kutusu */
QPlainTextEdit {
    background-color: #090d16;
    color: #38bdf8;
    font-family: 'Consolas', 'Segoe UI Mono', monospace;
    font-size: 11px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 8px;
    padding: 10px;
    line-height: 1.4;
}

/* Kaydırma Çubuğu */
QScrollBar:vertical {
    border: none;
    background-color: #0f172a;
    width: 10px;
    margin: 0px;
}

QScrollBar::handle:vertical {
    background-color: #334155;
    min-height: 25px;
    border-radius: 5px;
}

QScrollBar::handle:vertical:hover {
    background-color: #475569;
}

QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical {
    height: 0px;
}
"""

class StreamDeckControlWindow(QMainWindow):
    def __init__(self, ip, port, hostname, icon_path=None, base_dir=None):
        super().__init__()
        self.ip = ip
        self.port = port
        self.hostname = hostname
        self.base_dir = base_dir or os.getcwd()
        self.icon_path = icon_path

        self.setWindowTitle("Stream Deck - Kontrol Merkezi")
        self.resize(660, 700)
        self.setMinimumSize(580, 640)

        # Uygulama simgesi
        if self.icon_path and os.path.exists(self.icon_path):
            self.setWindowIcon(QIcon(self.icon_path))

        self.setStyleSheet(DARK_STYLESHEET)
        self._init_ui()
        self._init_tray()

        # Sinyal bağlantıları
        signals.log_received.connect(self._append_log)
        signals.clients_updated.connect(self._update_clients_list)

        self._first_close_prompted = False

    def _init_ui(self):
        main_widget = QWidget()
        main_layout = QVBoxLayout(main_widget)
        main_layout.setContentsMargins(18, 16, 18, 14)
        main_layout.setSpacing(12)

        # --- ÜST BAŞLIK ALANI ---
        top_bar = QHBoxLayout()

        # Logo & İsim
        title_box = QVBoxLayout()
        title_box.setSpacing(2)

        app_title = QLabel("STREAM DECK")
        app_title.setStyleSheet("font-size: 20px; font-weight: 800; color: #f8fafc; letter-spacing: 1px;")

        app_sub = QLabel("Kablosuz Kontrol Paneli")
        app_sub.setStyleSheet("font-size: 11px; color: #94a3b8; font-weight: 500;")
        title_box.addWidget(app_title)
        title_box.addWidget(app_sub)
        top_bar.addLayout(title_box)

        top_bar.addStretch()

        # Durum Hapı (Pill)
        status_pill = QLabel("🟢 Aktif")
        status_pill.setStyleSheet("""
            background-color: rgba(16, 185, 129, 0.15);
            color: #34d399;
            font-size: 11px;
            font-weight: 700;
            padding: 5px 12px;
            border-radius: 12px;
            border: 1px solid rgba(16, 185, 129, 0.3);
        """)
        top_bar.addWidget(status_pill)

        # "Web'de Aç" Butonu
        btn_open_web = QPushButton("🌐 Tarayıcıda Aç")
        btn_open_web.setProperty("class", "PrimaryBtn")
        btn_open_web.setCursor(Qt.PointingHandCursor)
        btn_open_web.clicked.connect(self._open_in_browser)
        top_bar.addWidget(btn_open_web)

        main_layout.addLayout(top_bar)

        # --- SEKME ALANI ---
        self.tabs = QTabWidget()

        # Sekme 1: Genel Bakış & Bağlantı
        tab_overview = QWidget()
        self._setup_overview_tab(tab_overview)
        self.tabs.addTab(tab_overview, "📱 Bağlantı && Durum")

        # Sekme 2: Canlı Konsol / Loglar
        tab_logs = QWidget()
        self._setup_logs_tab(tab_logs)
        self.tabs.addTab(tab_logs, "📋 Canlı İşlem Günlüğü")

        main_layout.addWidget(self.tabs, stretch=1)

        # --- ALT ÇUBUK (FOOTER) ---
        footer_layout = QHBoxLayout()

        info_label = QLabel("ℹ️ Pencereyi kapattığınızda sistem tepsisinde çalışmaya devam eder.")
        info_label.setStyleSheet("color: #64748b; font-size: 11px;")
        footer_layout.addWidget(info_label)

        footer_layout.addStretch()

        btn_quit = QPushButton("🛑 Tamamen Kapat")
        btn_quit.setProperty("class", "DangerBtn")
        btn_quit.setCursor(Qt.PointingHandCursor)
        btn_quit.clicked.connect(self._quit_application)
        footer_layout.addWidget(btn_quit)

        main_layout.addLayout(footer_layout)

        self.setCentralWidget(main_widget)

    def _setup_overview_tab(self, parent):
        layout = QVBoxLayout(parent)
        layout.setContentsMargins(14, 14, 14, 14)
        layout.setSpacing(12)

        # 1. QR KOD & BAĞLANTI KARTI
        qr_card = QFrame()
        qr_card.setProperty("class", "Card")
        qr_layout = QVBoxLayout(qr_card)
        qr_layout.setContentsMargins(14, 14, 14, 14)
        qr_layout.setSpacing(10)

        qr_header = QLabel("📱 Telefondan veya Tabletten Bağlanın")
        qr_header.setStyleSheet("font-size: 13px; font-weight: 700; color: #f8fafc;")
        qr_layout.addWidget(qr_header)

        # QR Kod ve İpucu
        qr_inner = QHBoxLayout()
        qr_inner.setSpacing(16)

        # Beyaz arkaplanlı şık QR kutusu
        qr_container = QFrame()
        qr_container.setStyleSheet("background-color: #ffffff; border-radius: 12px; padding: 6px;")
        qr_c_layout = QVBoxLayout(qr_container)
        qr_c_layout.setContentsMargins(6, 6, 6, 6)

        qr_label = QLabel()
        qr_label.setAlignment(Qt.AlignCenter)
        pix = generate_qr_pixmap(f"http://{self.ip}:{self.port}", size=140)
        if pix:
            qr_label.setPixmap(pix)
        qr_c_layout.addWidget(qr_label)
        qr_inner.addWidget(qr_container)

        # Sağ taraftaki IP ve yerel adres bilgileri
        addr_box = QVBoxLayout()
        addr_box.setSpacing(8)

        desc = QLabel("Telefonunuzun kamerasını soldaki QR koda tutarak saniyeler içinde bağlanabilirsiniz:")
        desc.setWordWrap(True)
        desc.setStyleSheet("color: #94a3b8; font-size: 11px; line-height: 1.3;")
        addr_box.addWidget(desc)

        # IP Satırı
        ip_row = QHBoxLayout()
        ip_row.setSpacing(6)
        lbl_ip_title = QLabel("IP Adresi:")
        lbl_ip_title.setStyleSheet("font-size: 11px; color: #64748b; font-weight: 600; min-width: 70px;")

        self.lbl_ip_val = QLabel(f"http://{self.ip}:{self.port}")
        self.lbl_ip_val.setStyleSheet("font-size: 12px; font-weight: 700; color: #38bdf8;")

        btn_copy_ip = QPushButton("📋 Kopyala")
        btn_copy_ip.setProperty("class", "CopyBtn")
        btn_copy_ip.setCursor(Qt.PointingHandCursor)
        btn_copy_ip.clicked.connect(lambda: self._copy_to_clipboard(f"http://{self.ip}:{self.port}", btn_copy_ip))

        ip_row.addWidget(lbl_ip_title)
        ip_row.addWidget(self.lbl_ip_val)
        ip_row.addStretch()
        ip_row.addWidget(btn_copy_ip)
        addr_box.addLayout(ip_row)

        # Local Hostname Satırı
        local_row = QHBoxLayout()
        local_row.setSpacing(6)
        lbl_local_title = QLabel("Yerel Adres:")
        lbl_local_title.setStyleSheet("font-size: 11px; color: #64748b; font-weight: 600; min-width: 70px;")

        self.lbl_local_val = QLabel(f"http://{self.hostname}.local:{self.port}")
        self.lbl_local_val.setStyleSheet("font-size: 11px; font-weight: 600; color: #94a3b8;")

        btn_copy_local = QPushButton("📋 Kopyala")
        btn_copy_local.setProperty("class", "CopyBtn")
        btn_copy_local.setCursor(Qt.PointingHandCursor)
        btn_copy_local.clicked.connect(lambda: self._copy_to_clipboard(f"http://{self.hostname}.local:{self.port}", btn_copy_local))

        local_row.addWidget(lbl_local_title)
        local_row.addWidget(self.lbl_local_val)
        local_row.addStretch()
        local_row.addWidget(btn_copy_local)
        addr_box.addLayout(local_row)

        addr_box.addStretch()
        qr_inner.addLayout(addr_box, stretch=1)
        qr_layout.addLayout(qr_inner)

        layout.addWidget(qr_card)

        # 2. AKTİF İSTEMCİLER / BAĞLI CİHAZLAR KARTI
        clients_card = QFrame()
        clients_card.setProperty("class", "Card")
        c_layout = QVBoxLayout(clients_card)
        c_layout.setContentsMargins(14, 12, 14, 12)
        c_layout.setSpacing(8)

        c_header_box = QHBoxLayout()
        self.lbl_clients_title = QLabel("🟢 Aktif İstemciler (0)")
        self.lbl_clients_title.setStyleSheet("font-size: 13px; font-weight: 700; color: #f8fafc;")
        c_header_box.addWidget(self.lbl_clients_title)
        c_header_box.addStretch()
        c_layout.addLayout(c_header_box)

        self.lbl_clients_detail = QLabel("⚪ Şu anda bağlı cihaz yok. (Telefonunuzdan bağlandığınızda burada görünecektir)")
        self.lbl_clients_detail.setWordWrap(True)
        self.lbl_clients_detail.setStyleSheet("color: #64748b; font-size: 11px; padding: 4px 0;")
        c_layout.addWidget(self.lbl_clients_detail)

        layout.addWidget(clients_card)

        # 3. SİSTEM AYARLARI KARTI
        settings_card = QFrame()
        settings_card.setProperty("class", "Card")
        s_layout = QVBoxLayout(settings_card)
        s_layout.setContentsMargins(14, 12, 14, 12)
        s_layout.setSpacing(10)

        s_header = QLabel("⚙️ Hızlı Tercihler & Kısayollar")
        s_header.setStyleSheet("font-size: 13px; font-weight: 700; color: #f8fafc;")
        s_layout.addWidget(s_header)

        # Windows Başlangıç Checkbox
        self.chk_autostart = QCheckBox("🚀 Windows ile birlikte otomatik başlat")
        self.chk_autostart.setChecked(is_autostart_enabled())
        self.chk_autostart.toggled.connect(self._toggle_autostart)
        s_layout.addWidget(self.chk_autostart)

        # Klasörü Aç Butonu
        btn_open_folder = QPushButton("📁 Stream Deck Klasörünü ve Buton Dosyasını Aç")
        btn_open_folder.setCursor(Qt.PointingHandCursor)
        btn_open_folder.clicked.connect(self._open_folder)
        s_layout.addWidget(btn_open_folder)

        layout.addWidget(settings_card)
        layout.addStretch()

    def _setup_logs_tab(self, parent):
        layout = QVBoxLayout(parent)
        layout.setContentsMargins(14, 14, 14, 14)
        layout.setSpacing(8)

        # Log Araç Çubuğu
        tools_layout = QHBoxLayout()
        lbl_log_title = QLabel("Canlı Sistem & Eylem Kayıtları")
        lbl_log_title.setStyleSheet("font-size: 12px; font-weight: 700; color: #94a3b8;")
        tools_layout.addWidget(lbl_log_title)

        tools_layout.addStretch()

        self.chk_autoscroll = QCheckBox("Otomatik Kaydır")
        self.chk_autoscroll.setChecked(True)
        tools_layout.addWidget(self.chk_autoscroll)

        btn_copy_logs = QPushButton("📋 Kopyala")
        btn_copy_logs.setCursor(Qt.PointingHandCursor)
        btn_copy_logs.clicked.connect(self._copy_all_logs)
        tools_layout.addWidget(btn_copy_logs)

        btn_clear_logs = QPushButton("🗑️ Temizle")
        btn_clear_logs.setCursor(Qt.PointingHandCursor)
        btn_clear_logs.clicked.connect(self._clear_logs)
        tools_layout.addWidget(btn_clear_logs)

        layout.addLayout(tools_layout)

        # Log Metin Kutusu
        self.txt_logs = QPlainTextEdit()
        self.txt_logs.setReadOnly(True)
        self.txt_logs.setMaximumBlockCount(3000)
        layout.addWidget(self.txt_logs, stretch=1)

    def _init_tray(self):
        """Windows sistem tepsisi (System Tray) ikonu ve menüsünü oluşturur"""
        self.tray = QSystemTrayIcon(self)

        # Keskin ve kaliteli logo yükleme (Önce ICO, sonra PNG)
        icon = None
        for candidate in [
            self.icon_path,
            os.path.join(self.base_dir, "app_icon.ico"),
            os.path.join(self.base_dir, "_internal", "app_icon.ico"),
            os.path.join(self.base_dir, "static", "icon-512.png"),
            os.path.join(self.base_dir, "static", "icon-192.png")
        ]:
            if candidate and os.path.exists(candidate):
                loaded_icon = QIcon(candidate)
                if not loaded_icon.isNull():
                    icon = loaded_icon
                    break

        if icon is None or icon.isNull():
            icon = self.windowIcon()

        self.tray.setIcon(icon)
        self.setWindowIcon(icon)

        # Fare ile üzerine gelindiğinde zengin araç ipucu
        self.tray.setToolTip(f"🚀 Stream Deck - Aktif\n📱 IP: {self.ip}:{self.port}\n🔗 Yerel: {self.hostname}.local:{self.port}")

        # Sağ Tık Menüsü
        tray_menu = QMenu()
        tray_menu.setStyleSheet("""
            QMenu {
                background-color: #1e293b;
                color: #f8fafc;
                border: 1px solid rgba(255, 255, 255, 0.15);
                border-radius: 8px;
                padding: 6px;
                font-family: 'Segoe UI', system-ui;
            }
            QMenu::item {
                padding: 6px 20px;
                border-radius: 4px;
                font-size: 12px;
            }
            QMenu::item:disabled {
                color: #38bdf8;
                font-weight: 700;
                background-color: transparent;
            }
            QMenu::item:selected:!disabled {
                background-color: #0ea5e9;
                color: #ffffff;
            }
            QMenu::separator {
                height: 1px;
                background-color: rgba(255, 255, 255, 0.1);
                margin: 4px 6px;
            }
        """)

        # 1. Durum Başlığı (Bilgi)
        act_status = QAction("🚀 Stream Deck (Aktif)", self)
        act_status.setEnabled(False)
        tray_menu.addAction(act_status)

        tray_menu.addSeparator()

        # 2. Doğrudan IP ve Yerel Ağ Adresi Gösterimi (Tıklayınca Kopyalar ve Bildirim Verir)
        act_ip = QAction(f"📱 IP: {self.ip}:{self.port}", self)
        act_ip.triggered.connect(lambda: self._copy_to_clipboard(f"http://{self.ip}:{self.port}"))
        tray_menu.addAction(act_ip)

        act_local = QAction(f"🔗 Yerel Adres: {self.hostname}.local:{self.port}", self)
        act_local.triggered.connect(lambda: self._copy_to_clipboard(f"http://{self.hostname}.local:{self.port}"))
        tray_menu.addAction(act_local)

        tray_menu.addSeparator()

        # 3. Kontrol Merkezi ve Tarayıcı Kısayolları
        act_show = QAction("🖥️ Kontrol Merkezini Aç", self)
        font = act_show.font()
        font.setBold(True)
        act_show.setFont(font)
        act_show.triggered.connect(self._restore_window)
        tray_menu.addAction(act_show)

        act_web = QAction("🌐 Tarayıcıda Aç (Web)", self)
        act_web.triggered.connect(self._open_in_browser)
        tray_menu.addAction(act_web)

        act_copy = QAction("📋 IP Adresini Kopyala", self)
        act_copy.triggered.connect(lambda: self._copy_to_clipboard(f"http://{self.ip}:{self.port}"))
        tray_menu.addAction(act_copy)

        act_folder = QAction("📁 Stream Deck Klasörünü Aç", self)
        act_folder.triggered.connect(self._open_folder)
        tray_menu.addAction(act_folder)

        tray_menu.addSeparator()

        # 4. Tamamen Kapat
        act_quit = QAction("🛑 Tamamen Kapat / Çıkış", self)
        act_quit.triggered.connect(self._quit_application)
        tray_menu.addAction(act_quit)

        self.tray.setContextMenu(tray_menu)

        # Sol tıklandığında kontrol merkezini açar/odaklar
        self.tray.activated.connect(self._on_tray_activated)
        self.tray.show()

        # Başlangıçta açılış bildirimi göster
        from PyQt5.QtCore import QTimer
        QTimer.singleShot(700, self._show_startup_notification)

    def _show_startup_notification(self):
        try:
            self.tray.showMessage(
                "Stream Deck Başlatıldı",
                f"🚀 Arka planda aktif olarak çalışıyor!\n📱 IP: http://{self.ip}:{self.port}\nSimgeye sağ tıklayarak yönetebilirsiniz.",
                QSystemTrayIcon.Information,
                3000
            )
        except Exception:
            pass

    def _on_tray_activated(self, reason):
        if reason in (QSystemTrayIcon.Trigger, QSystemTrayIcon.DoubleClick):
            if self.isVisible() and self.isActiveWindow() and not self.isMinimized():
                self.hide()
            else:
                self._restore_window()

    def _restore_window(self):
        self.showNormal()
        self.raise_()
        self.activateWindow()

    def closeEvent(self, event):
        """Pencere kapatıldığında uygulamayı öldürmek yerine tepsiye gizler"""
        event.ignore()
        self.hide()
        if not self._first_close_prompted:
            self._first_close_prompted = True
            self.tray.showMessage(
                "Stream Deck Çalışmaya Devam Ediyor",
                "Uygulama arka planda aktiftir. Tekrar açmak için sistem tepsisindeki logoya tıklayabilirsiniz.",
                QSystemTrayIcon.Information,
                2500
            )

    def _open_in_browser(self):
        try:
            webbrowser.open(f"http://localhost:{self.port}")
        except Exception as e:
            logger.error(f"Tarayıcı açılamadı: {e}")

    def _open_folder(self):
        try:
            os.startfile(self.base_dir)
        except Exception as e:
            logger.error(f"Klasör açılamadı: {e}")

    def _copy_to_clipboard(self, text, button=None):
        try:
            cb = QApplication.clipboard()
            cb.setText(text)
            if button:
                orig_text = button.text()
                button.setText("✓ Kopyalandı!")
                from PyQt5.QtCore import QTimer
                QTimer.singleShot(1500, lambda: button.setText(orig_text))
            self.tray.showMessage("Kopyalandı", f"{text} panoya kopyalandı.", QSystemTrayIcon.Information, 1500)
        except Exception:
            pass

    def _toggle_autostart(self, checked):
        success = set_autostart(checked)
        if not success:
            # Revert if failed
            self.chk_autostart.blockSignals(True)
            self.chk_autostart.setChecked(not checked)
            self.chk_autostart.blockSignals(False)

    def _append_log(self, text):
        self.txt_logs.appendPlainText(text)
        if self.chk_autoscroll.isChecked():
            self.txt_logs.moveCursor(QTextCursor.End)

    def _clear_logs(self):
        self.txt_logs.clear()

    def _copy_all_logs(self):
        try:
            cb = QApplication.clipboard()
            cb.setText(self.txt_logs.toPlainText())
            self.tray.showMessage("Kopyalandı", "Tüm günlükler panoya kopyalandı.", QSystemTrayIcon.Information, 1500)
        except Exception:
            pass

    def _update_clients_list(self, clients):
        count = len(clients)
        if count == 0:
            self.lbl_clients_title.setText("🟢 Aktif İstemciler (0)")
            self.lbl_clients_detail.setText("⚪ Şu anda bağlı cihaz yok. (Telefonunuzdan bağlandığınızda burada görünecektir)")
            self.lbl_clients_detail.setStyleSheet("color: #64748b; font-size: 11px; padding: 4px 0;")
        else:
            self.lbl_clients_title.setText(f"🟢 Aktif İstemciler ({count})")
            lines = []
            for c in clients:
                ip = c.get("ip", "Bilinmeyen")
                t = c.get("time", "")
                lines.append(f"📱 {ip}  (Bağlantı: {t})")
            self.lbl_clients_detail.setText("\n".join(lines))
            self.lbl_clients_detail.setStyleSheet("color: #38bdf8; font-size: 12px; font-weight: 600; padding: 4px 0;")

    def _quit_application(self):
        reply = QMessageBox.question(
            self,
            "Stream Deck'i Kapat",
            "Stream Deck sunucusunu ve telefon bağlantısını tamamen kapatmak istediğinize emin misiniz?",
            QMessageBox.Yes | QMessageBox.No,
            QMessageBox.No
        )
        if reply == QMessageBox.Yes:
            logger.info("Kullanıcı tarafından Stream Deck tamamen kapatıldı.")
            try:
                self.tray.hide()
            except Exception:
                pass
            QApplication.quit()
            os._exit(0)
