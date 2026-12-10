<div align="center">

# 🎛️ Web Stream Deck

**Herhangi bir telefon veya tableti — hiçbir APK/uygulama kurmadan — kablosuz bir Stream Deck, Ses Kontrolcüsü ve Canlı Donanım Monitörüne dönüştürün.**

[![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D6?style=for-the-badge&logo=windows&logoColor=white)](#kurulum)
[![Tornado](https://img.shields.io/badge/Server-Tornado%20WebSocket-0EA5E9?style=for-the-badge)](#mimari-ve-proje-yapısı)
[![PyQt5](https://img.shields.io/badge/Desktop%20GUI-PyQt5-41CD52?style=for-the-badge&logo=qt&logoColor=white)](#ekran-görüntüleri)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-8B5CF6?style=for-the-badge)](#telefondan-veya-tabletten-bağlanma)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge)](LICENSE)

[Özellikler](#-öne-çıkan-özellikler) •
[Ekran Görüntüleri](#-ekran-görüntüleri) •
[Kurulum](#-kurulum) •
[Kullanım](#-kullanım) •
[Eylem Türleri](#-desteklenen-eylem-türleri) •
[EXE Derleme](#-bağımsız-exe-derleme) •
[Sorun Giderme](#-sorun-giderme)

<br />

<img src="docs/screenshots/web-hardware-dashboard.png" alt="Web Stream Deck - Canlı Donanım ve Sistem Kontrol Paneli" width="90%" />

</div>

---

## 🚀 Proje Hakkında

**Web Stream Deck**, yerel Wi-Fi ağınız üzerinden çalışan düşük gecikmeli bir **Python (Tornado + WebSocket)** sunucusu, modern bir **PyQt5 Masaüstü Kontrol Merkezi** ve mobil cihazlar için optimize edilmiş dokunmatik bir **PWA (Progressive Web App)** arayüzünden oluşur.

Eski bir Android tableti (E-Tab 4 dahil), yedek bir telefonu veya günlük akıllı telefonunuzu yalnızca tarayıcı üzerinden bilgisayarınıza bağlayarak:
- **GPU & CPU sıcaklıklarını**, **CPU & RAM yükünü** canlı izleyebilir,
- Tek dokunuşla **kulaklık ⇄ monitör / hoparlör** ses çıkışları arasında geçiş yapabilir,
- **Medya, sistem kısayolları, uygulama başlatıcıları, hazır metin makroları ve F13–F24 özel makro tuşlarını** anlık (0 ms gecikme hissiyle) tetikleyebilirsiniz.

---

## ✨ Öne Çıkan Özellikler

| Kategori | Özellik |
| :--- | :--- |
| 📱 **Sıfır Kurulum & PWA** | Telefona veya tablete APK / uygulama kurulumu gerektirmez. QR kod okutarak anında bağlanır; *"Ana Ekrana Ekle"* ile tam ekran gerçek uygulama gibi çalışır. |
| 🌡️ **Canlı Donanım Monitörü** | `LibreHardwareMonitorLib.dll` ve `psutil` ile gerçek zamanlı **GPU Sıcaklığı (°C)**, **CPU Sıcaklığı (°C)**, **CPU Kullanımı (%)** ve **RAM Kullanımı (%)** göstergeleri. |
| 🎧 **Tek Tıkla Ses Çıkışı Değiştirici** | C# Windows Core Audio COM API (`AudioSwitcher.cs`) ile belirli bir ses aygıtına geçme, 2 aygıt arası geçiş (toggle) veya tüm aygıtlar arasında döngü (next). |
| 🎨 **Canlı Buton Özelleştirme** | Tarayıcı üzerinden anlık önizlemeli buton düzenleyici, 60+ çevrimdışı vektörel SVG ikon, emoji desteği, renk paleti, özel ızgara boyutu (`3x2` – `8x4`) ve çoklu sayfa/profil desteği. |
| 🖥️ **PyQt5 Kontrol Merkezi & Tepsi** | Karanlık temalı masaüstü yönetim penceresi, yerleşik QR kod, mDNS (`.local`) ve IP kopyalama, bağlı istemci takibi, canlı işlem günlüğü ve Windows Sistem Tepsisi (System Tray) desteği. |
| 📼 **Eski Cihaz / E-Tab 4 Modu** | Eski Android 4.x / WebKit 534 tarayıcıları otomatik algılar ve CSS Grid / ES6 gerektirmeyen ultra hızlı **ES5 Legacy (`/legacy`)** sürümünü sunar. |
| ⚡ **Taktil Geri Bildirim & WakeLock** | Web Audio API ile sıfır gecikmeli mekanik tıklama sesi, dokunmatik titreşim (Haptic) geri bildirimi ve tablet ekranının kapanmasını önleyen **WakeLock** modu. |
| 🔄 **Çoklu Cihaz Senkronizasyonu** | Yapılan buton ve sayfa değişiklikleri WebSocket üzerinden bağlı tüm cihazlara anında yansır. Ayarlar JSON olarak dışa/içe aktarılabilir. |

---

## 📸 Ekran Görüntüleri

### 1. Donanım & Sistem Monitörü (Ana Sayfa)
Canlı GPU/CPU sıcaklıkları, işlemci/bellek kullanımı ve hızlı Windows sistem kontrolleri:

![Donanım ve Sistem Monitörü](docs/screenshots/web-hardware-dashboard.png)

### 2. Medya & Ses Kontrolü + Buton Özelleştirici
<table>
  <tr>
    <td width="50%" align="center">
      <b>📺 Medya & Ses Kontrol Sayfası</b><br/><br/>
      <img src="docs/screenshots/web-media-controls.png" alt="Medya ve Ses Kontrolü" width="100%" />
    </td>
    <td width="50%" align="center">
      <b>🎨 Canlı Buton Özelleştirme Modalı</b><br/><br/>
      <img src="docs/screenshots/web-button-editor.png" alt="Buton Özelleştirici" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <b>📷 QR Kod & Kolay Bağlantı Ayarları</b><br/><br/>
      <img src="docs/screenshots/web-qr-settings.png" alt="QR Kod ve Ayarlar" width="100%" />
    </td>
    <td width="50%" align="center">
      <b>🖥️ PyQt5 Masaüstü Kontrol Merkezi</b><br/><br/>
      <img src="docs/screenshots/desktop-control-center.png" alt="Masaüstü Kontrol Merkezi" width="100%" />
    </td>
  </tr>
</table>

---

## 🛠️ Kurulum

### Gereksinimler

- **İşletim Sistemi:** Windows 10 veya Windows 11
- **Python:** 3.9 veya üzeri ([python.org](https://www.python.org/downloads/) — kurulumda *"Add python.exe to PATH"* seçeneğini işaretleyin)
- Bilgisayar ve telefon/tablet **aynı yerel Wi-Fi ağına** bağlı olmalıdır.

### Adım Adım Kurulum

```bash
# 1. Depoyu bilgisayarınıza klonlayın
git clone https://github.com/Bugra921/streamDeck.git
cd streamDeck

# 2. (Önerilen) Sanal ortam oluşturun ve etkinleştirin
python -m venv .venv
.venv\Scripts\activate

# 3. Gerekli Python kütüphanelerini kurun
pip install -r requirements.txt

# 4. Uygulamayı başlatın
python server.py
```

> **İpucu:** Dilerseniz komut satırı açmadan doğrudan klasördeki **`Baslat.bat`** dosyasına çift tıklayarak da başlatabilirsiniz.

### Komut Satırı Seçenekleri

| Argüman | Açıklama |
| :--- | :--- |
| `python server.py` | PyQt5 Masaüstü Kontrol Merkezi ve sistem tepsisiyle birlikte başlatır. |
| `python server.py --minimized` | Kontrol merkezi penceresini gizleyerek doğrudan sistem tepsisinde başlatır. |
| `python server.py --no-gui` | PyQt5 penceresi olmadan terminalde ASCII QR kod + `pystray` tepsi ikonuyla çalışır. |

---

## 📱 Telefondan veya Tabletten Bağlanma

1. Bilgisayarınızda **Stream Deck** uygulamasını başlatın.
2. Masaüstü Kontrol Merkezi'ndeki (veya web arayüzündeki **📱 Telefondan Bağlan** butonundaki) **QR Kodu** telefonunuzun kamerasıyla okutun.
   - Alternatif olarak tarayıcıya **`http://<bilgisayar-adiniz>.local:5000`** veya yerel IP adresini (`http://192.168.x.x:5000`) yazabilirsiniz.
3. **Uygulama Gibi Sabitleme (PWA):**
   - **iOS (Safari):** Alt menüden **Paylaş** → **"Ana Ekrana Ekle"**
   - **Android (Chrome):** Sağ üst **⋮ (Üç Nokta)** → **"Ana Ekrana Ekle"**

### Eski Tabletler (Örn. General Mobile E-Tab 4 / Android 4.2)
Sunucu, eski WebKit tarayıcıları otomatik olarak algılar ve `/legacy` arayüzüne yönlendirir. İsterseniz doğrudan şu adresten de açabilirsiniz:
```
http://<bilgisayar-ip>:5000/legacy
```

---

## ⚡ Windows Başlangıcında Otomatik Çalıştırma

İki yöntemden birini seçebilirsiniz:
1. **Arayüzden (Önerilen):** Masaüstü Kontrol Merkezi'ndeki **"🚀 Windows ile birlikte otomatik başlat"** kutucuğunu işaretleyin.
2. **Başlangıç Klasörü Kısayolu ile:**
   - Kurmak için: `Otomatik_Baslatma_Kur.bat` dosyasına çift tıklayın.
   - Kaldırmak için: `Otomatik_Baslatma_Kaldir.bat` dosyasına çift tıklayın.

---

## 🎯 Desteklenen Eylem Türleri

| Eylem Türü (`actionType`) | Açıklama | Örnek Kullanım |
| :--- | :--- | :--- |
| `hotkey` | Windows donanım seviyesi tuş kombinasyonu (`user32.keybd_event`) | `ctrl+c`, `win+shift+s`, `alt+f4`, `f13`–`f24` |
| `media` | Odaktan bağımsız global Windows medya & ses tuşları | Oynat/Durdur, Sonraki/Önceki, Ses +/-, Mute |
| `youtube` | YouTube oynatma ve ses kısayolları | Oynat/Durdur, 10sn İleri/Geri (`L`/`J`), Tam Ekran (`F`) |
| `audio_switch` | Windows varsayılan ses çıkış aygıtını anında değiştirme | Belirli aygıt (`set`), 2 aygıt arası (`toggle`), Döngü (`next`) |
| `open_app` | Uygulama, oyun veya sistem aracı başlatma | `powershell.exe`, `calc.exe`, `C:\...\app.exe` |
| `open_url` | Varsayılan tarayıcıda web sitesi açma | `https://www.youtube.com` |
| `write_text` | Hazır metni/makroyu panoya alıp anında yapıştırma | Sık kullanılan mesajlar, kod parçacıkları |
| `system` | Windows güç ve sistem eylemleri (kapat/yeniden başlat onaylı) | Masaüstü, Ekran Alıntısı, Kilit, Görev Yöneticisi, Uyku, Kapat |
| `system_monitor` | Canlı donanım gösterge butonu (ilerleme çubuklu) | GPU °C, CPU °C, CPU %, RAM % |
| `goto_page` | Farklı buton sayfaları / profiller arası geçiş | Donanım ↔ Medya ↔ Makrolar |

---

## 🏗️ Mimari ve Proje Yapısı

```text
streamDeck/
├── server.py                     # Ana Tornado HTTP/WebSocket sunucusu, Win32 eylem motoru & donanım monitörü
├── gui.py                        # PyQt5 Masaüstü Kontrol Merkezi & Sistem Tepsisi (System Tray)
├── AudioSwitcher.cs              # Windows Core Audio COM API ses çıkış değiştirici (C# kaynak kodu)
├── AudioSwitcher.exe             # Derlenmiş ses değiştirici aracı (build_audio_switcher.bat ile yeniden derlenebilir)
├── LibreHardwareMonitorLib.dll   # Donanım sıcaklık sensör kütüphanesi (MPL-2.0)
├── config.json                   # Varsayılan sayfa, buton ve ızgara yapılandırması
├── requirements.txt              # Python bağımlılıkları
├── StreamDeck.spec               # PyInstaller bağımsız .exe paketleme yapılandırması
├── app_icon.ico                  # Uygulama ve sistem tepsisi ikonu
├── Baslat.bat                    # Tek tıkla başlatıcı (EXE varsa EXE, yoksa Python ile açar)
├── Baslat_Sessiz.vbs             # Konsol penceresi olmadan sessiz arka plan başlatıcısı
├── Otomatik_Baslatma_Kur.bat     # Windows başlangıcına ekleme betiği
├── Otomatik_Baslatma_Kaldir.bat  # Windows başlangıcından kaldırma betiği
├── Telefondan_Baglan.bat         # Bilgisayarda hızlıca web arayüzünü ve QR kodunu açar
├── build_audio_switcher.bat      # AudioSwitcher.cs dosyasını yerleşik csc.exe ile derler
├── static/
│   ├── index.html                # Modern PWA dokunmatik arayüzü
│   ├── legacy.html               # Eski Android / E-Tab 4 optimize ES5 arayüzü
│   ├── manifest.json             # PWA Web App Manifest
│   ├── css/
│   │   ├── style.css             # Modern glassmorphism koyu tema
│   │   └── legacy.css            # ES5 uyumlu float tabanlı tema
│   └── js/
│       ├── app.js                # Modern istemci WebSocket, ses sentezi, QR & düzenleyici
│       ├── icons.js              # Çevrimdışı vektörel SVG ikon kütüphanesi
│       ├── legacy.js             # ES5 istemci motoru
│       ├── legacy-icons.js       # ES5 ikon kütüphanesi
│       └── qrcode.min.js         # Çevrimdışı QR kod üreteci
└── docs/
    └── screenshots/              # README ekran görüntüleri
```

---

## 📦 Bağımsız `.exe` Derleme

Python kurulu olmayan Windows bilgisayarlarda çalıştırmak için **PyInstaller** ile tek paket oluşturabilirsiniz:

```bash
# PyInstaller kurun
pip install pyinstaller

# (İsteğe bağlı) AudioSwitcher.cs üzerinde değişiklik yaptıysanız yeniden derleyin
build_audio_switcher.bat

# StreamDeck.exe paketini oluşturun
pyinstaller StreamDeck.spec --noconfirm
```

Derleme tamamlandığında çalıştırılabilir paket `dist/StreamDeck/StreamDeck.exe` konumunda oluşturulur.

---

## 🔌 HTTP API & WebSocket Uç Noktaları

| Uç Nokta | Metod | Açıklama |
| :--- | :--- | :--- |
| `/` | `GET` | Modern PWA arayüzünü (eski cihazlarda otomatik olarak `legacy.html`) sunar. |
| `/legacy` | `GET` | Eski Android / WebKit 534 uyumlu arayüzü doğrudan açar. |
| `/ws` | `WS` | Gerçek zamanlı tuş tetikleme, canlı donanım metrikleri ve yapılandırma senkronizasyonu. |
| `/api/config` | `GET` / `POST` | `config.json` buton yapılandırmasını okur veya günceller. |
| `/api/info` | `GET` | Sunucu IP, hostname, port, bağlı istemci sayısı ve canlı sistem metriklerini döner. |
| `/api/action` | `POST` | JSON gövdesiyle doğrudan bir eylemi tetikler. |
| `/api/audio` | `GET` / `POST` | Aktif Windows ses çıkış aygıtlarını listeler veya değiştirir. |

---

## ❓ Sorun Giderme

<details>
<summary><b>Telefon veya tablet sunucuya bağlanamıyor</b></summary>

1. Bilgisayar ve telefonun **aynı Wi-Fi ağına** bağlı olduğundan emin olun (misafir ağı veya AP izolasyonu kapalı olmalıdır).
2. **Windows Güvenlik Duvarı (Firewall)** TCP `5000` portunu engelliyor olabilir. Yönetici olarak PowerShell açıp şu kuralı ekleyebilirsiniz:
   ```powershell
   New-NetFirewallRule -DisplayName "Web Stream Deck (Port 5000)" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow
   ```
</details>

<details>
<summary><b>CPU / GPU sıcaklığı gerçek sensör yerine tahmini değer gösteriyor</b></summary>

Windows güvenlik kısıtlamaları nedeniyle bazı işlemci (CPU) sıcaklık sensörlerini okumak için **Yönetici (Administrator)** yetkisi gerekir. `Baslat.bat` veya `StreamDeck.exe` dosyasını **Yönetici olarak çalıştır** dediğinizde `LibreHardwareMonitorLib.dll` doğrudan donanım sensörlerine erişir.
</details>

<details>
<summary><b>Ses çıkışı değiştirme çalışmıyor</b></summary>

Klasörde `AudioSwitcher.exe` dosyasının bulunduğundan emin olun. Yoksa `build_audio_switcher.bat` dosyasına çift tıklayarak Windows'un yerleşik .NET Framework derleyicisiyle anında oluşturabilirsiniz.
</details>

---

## 🤝 Katkıda Bulunma

Katkılarınız memnuniyetle karşılanır! Ayrıntılar için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına göz atabilirsiniz.

## 📄 Lisans ve Teşekkürler

- Bu proje [MIT Lisansı](LICENSE) altında lisanslanmıştır.
- Donanım sensör okuması için kullanılan **LibreHardwareMonitorLib** ([LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor)) **MPL-2.0** lisansı altındadır.
- İstemci tarafı QR kod üretimi için **QRCode.js** (MIT) kullanılmıştır.
