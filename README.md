# Ebru Atölyesi — Geleneksel Türk Ebru Sanatı

Gerçek zamanlı **sıkıştırılamaz (alan koruyan) Lagrangian akışkan fiziği**, **WebGL2 4x MSAA Stencil** boya işleme ve **Three.js 3D stüdyo sahnesi** ile tarayıcıda çalışan geleneksel Türk Ebru sanatı simülatörü.

**[Canlı Demo — GitHub Pages](https://turanext.github.io/ebru-atolyesi/)**

---

## Özellikler

- **Sıfır Bulanıklık — Keskin Pigment Sınırları (`src/physics.js`)**:
  - Izgara tabanlı bulanıklaşan akışkan çözücüleri yerine, **Lu–Jaffer / Stokes sıkıştırılamaz akış** matematiği ve adaptif 4-noktalı (*Dyn–Levin–Gregory*) eğri alt-bölümlemesi kullanır.
  - Yeni damlalar organik çeperleriyle tam alan koruyarak ($r' = \sqrt{r^2 + \Delta r^2 f(\theta)^2}$) etrafındaki boyaları iter; iç içe damlalarda keskin halkalar oluşur.
- **Three.js + WebGL2 4x MSAA Stencil Motoru (`src/renderer.js`, `src/waterWave.js`)**:
  - Üçgenleme maliyeti olmadan 2K çözünürlükte 4x MSAA stencil-fan boya katmanı (`THREE.ExternalTexture` ile sıfır kopya).
  - Damla ve biz hareketlerinde sönümlü 2D kitre su yüzeyi dalgalanması; su durulunca tamamen mat, doğal mineral pigment dokusu.
  - Ceviz ve pirinç çerçeveli 3D Ebru teknesi.
- **3D Kağıda Alma & 2K PNG İndirme**:
  - **Kağıda Al** komutuyla pamuklu kağıt tekneye yatıp boyaları kapiler olarak emer, ayna yansımalı olarak sıyrılır ve yüksek çözünürlüklü PNG olarak indirilebilir.
- **Geleneksel Aletler**:
  - **Damla (`1`)**: Tek tıkla damla veya basılı tutarak damlayı büyütme + **Öd** yayılma ayarı.
  - **Serpme (`2`)**: At kılı fırça tarzı Battal serpme.
  - **İnce Biz (`3`)** & **Kalın Biz (`4`)**: İki ölçekli diverjanssız akım fonksiyonu (RK2 + kitre ataleti). `Shift` ile düz hat kilidi.
  - **Tarak (`5`)**: 6–28 diş arası ayarlanabilir tarak (Serbest / Yatay / Dikey geçiş + canlı pirinç diş önizlemesi).
  - **Girdap (`6`)**: Alan koruyan Lamb–Oseen girdabı (*Bülbül Yuvası*, `Alt` ile ters yön).
- **Canlı Fizikle Çizilen Hazır Desenler (`src/presets.js`)**:
  - **Battal**, **Taraklı (Nonpareil)**, **Bülbül Yuvası** ve **Osmanlı Lalesi** — tamamı gerçek zamanlı fizik motoruyla çizilir.
- **Geleneksel Boya Paletleri (`src/palettes.js`)**:
  - *Klasik Osmanlı*, *İznik & Boğaz*, *Anadolu Toprağı* + özel renk seçici.
- **Çoklu Dil Desteği (`src/i18n.js`)**:
  - **Türkçe (TR)**, **English (EN)** ve **Nederlands (NL)** anlık dil geçişi, tarayıcı dili algılama ve `localStorage` kaydı (`?lang=en` / `?lang=nl` / `?lang=tr` destekli).
- **Mobil-Öncelikli Deneyim & PWA (`manifest.webmanifest`, `sw.js`, `icons/`)**:
  - Dikey telefon ekranlarında otomatik **90° dönen Ebru teknesi**, kaydırılabilir seramik boya paleti, açılır desen ve alet ayar çekmeceleri.
  - **Çift parmak dokunuşla Geri Al**, **üç parmak dokunuşla İleri Al**, Apple Pencil / kalem basıncı desteği ve yerel **Paylaş (Web Share API)** entegrasyonu.
  - iOS Safari ve Android Chrome'dan **"Ana Ekrana Ekle"** ile tam ekran, çevrimdışı çalışan uygulama olarak kurulabilir.
- **Geri Al / İleri Al**: 25 adımlı geçmiş (`Cmd/Ctrl + Z`, `Cmd/Ctrl + Shift + Z`).

---

## Yerel Çalıştırma

Herhangi bir statik dosya sunucusuyla doğrudan çalıştırabilirsiniz:

```bash
npx http-server -p 8082 -c-1 .
```

Ardından tarayıcıda `http://127.0.0.1:8082/index.html` adresini açın.

---

## Dosya Yapısı

- `index.html` — Uygulama giriş noktası ve stüdyo arayüzü
- `styles.css` — Stüdyo tema ve duyarlı arayüz stilleri
- `src/physics.js` — Alan koruyan Lagrangian akışkan ve adaptif alt-bölümleme motoru
- `src/renderer.js` — WebGL2 4x MSAA stencil pass, Three.js 3D tekne ve 3D kağıt transferi
- `src/waterWave.js` — 2D sönümlü kitre su yüzeyi dalga simülatörü
- `src/presets.js` — Canlı fizik koreografisi (Battal, Taraklı, Bülbül Yuvası, Lale)
- `src/palettes.js` — Geleneksel mineral pigment paletleri
- `src/main.js` — Etkileşim, kısayollar ve animasyon döngüsü
