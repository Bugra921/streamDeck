# Katkıda Bulunma Rehberi (Contributing)

**Web Stream Deck** projesine katkıda bulunmak istediğiniz için teşekkürler!

## Nasıl Katkıda Bulunabilirsiniz?

1. **Hata Bildirimi (Bug Report):** Karşılaştığınız bir hatayı detaylı adımlarla, işletim sistemi ve tarayıcı bilgisiyle birlikte bir *Issue* açarak bildirin.
2. **Özellik Önerisi (Feature Request):** Yeni eylem tipleri, donanım sensörleri veya arayüz iyileştirmeleri için fikirlerinizi paylaşın.
3. **Pull Request (PR):**
   - Depoyu fork edin ve yeni bir dal (branch) oluşturun (`git checkout -b feat/yeni-ozellik`).
   - Değişikliklerinizi temiz ve okunabilir biçimde yapın.
   - Kişisel yol, IP adresi veya donanım adlarının `config.json` içine sızmadığından emin olun.
   - Modern (`static/index.html`, `static/js/app.js`) arayüzde yapılan temel işlevsel değişikliklerin mümkünse eski cihaz (`static/legacy.html`, `static/js/legacy.js`) sürümüyle uyumlu kaldığını doğrulayın.
   - Açıklayıcı bir commit mesajı ile Pull Request açın.

## Kod Standartları

- **Python (`server.py`, `gui.py`):** PEP 8 kurallarına ve okunabilir Türkçe/İngilizce yorum satırlarına özen gösterin.
- **JavaScript (`static/js/legacy.js`):** Eski Android / WebKit 534 uyumluluğu için yalnızca saf **ES5** sözdizimi kullanın (`var`, `function`, CSS Grid yok).
- **C# (`AudioSwitcher.cs`):** Ek NuGet paketi gerektirmeden Windows yerleşik `.NET Framework 4.x` `csc.exe` derleyicisiyle derlenebilir kalmasına dikkat edin.
