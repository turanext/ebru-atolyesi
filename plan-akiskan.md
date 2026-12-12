Ebru sanatının fiziksel modellemesi gerçekten çok zengin bir matematik içeriyor. Plan detaylı olacak, önce mimariyi göstereyim, ardından her katmanı açıklayayım.Şimdi her katmanın matematiksel modellemesini detaylıca açıklayayım.

---

## Katman 1 — Akışkan çekirdeği (2D Navier-Stokes)

Ebru teknesindeki kitre çözeltisi viskoz, neredeyse sıkışmaz bir sıvıdır. Temel denklem:

```
∂u/∂t + (u·∇)u = -∇p/ρ + ν∇²u + f_ext
∇·u = 0  (sıkışmazlık)
```

Çözüm yöntemi olarak **projection method** (Chorin) kullanılır: önce basınç gözetmeksizin ara hız hesaplanır, ardından Poisson denklemi çözülerek hız düzeltilir. Izgarada **MAC (Marker-And-Cell)** düzeni tercih edilir; u ve v bileşenleri hücre kenarlarında, basınç merkezde tanımlanır.

---

## Katman 2 — Boya taşınımı

Her renk kanalı (R, G, B, Alpha + yoğunluk `ρ_ink`) ayrı bir skaler alan olarak taşınır:

```
∂C/∂t + u·∇C = D∇²C
```

`D` (difüzyon katsayısı) boyaya göre değişir: ağır pigmentler düşük D, baskul boyası yüksek D. **Semi-Lagrangian** izleme (geri adımlı ışın) sayısal stabiliteyi garanti eder.

---

## Katman 3 — Yüzey gerilimi ve Marangoni etkisi

Bu katman Ebru'nun en kritik fiziğidir. Boya-su arayüzü bir **level-set fonksiyonu φ** ile temsil edilir. Eğrilik `κ = ∇·(∇φ/|∇φ|)` üzerinden hesaplanır ve akışkana kuvvet olarak eklenir:

```
F_surface = σ · κ · n̂ · δ(φ)
```

Yüzey gerilimi farklı boyalarda farklıdır, bu fark **Marangoni akışı** yaratır ve boya damlasının komşu boyayı itmesini açıklar.

---

## Katman 4 — Damla düşüşü fiziği

Boya damlalandığında radyal bir basınç dalgası yayılır. Damla yarıçapı zaman içinde büyür:

```
r(t) = r₀ · (1 + α√t)     α ~ 0.3–0.8 (boyanın vizkozitesine göre)
```

Yeni bir damla düştüğünde var olan katmanları iterek halka deseni oluşturur. Bu, merkez noktada radyal Stokeslet kuvvetiyle modellenir. İlk 200ms içinde çok hızlı yayılır, sonra logaritmik yavaşlama görülür.

---

## Katman 5 — Alet etkileşimi

**Biz (iğne/stylus):** Bir nokta kuvveti olarak modellenir. Akışkanda anlık bir **Stokeslet** yaratır. Hız alanına katkı:

```
u_stokeslet(r) = (F / 4πμ) · (1/r + r̂r̂/r)   (2D Green fonksiyonu)
```

Biz hareketi sırasında bu kuvvet sürekli uygulanır; alet hızı arttıkça oluşan desen daha sivri ve uzun olur.

**Tarak:** `N` diş = `N` paralel Stokeslet. Dişler arası mesafe `d`, tarak hızı `v_sweep`. Tüm Stokesletlerin süperpozisyonu tarak desenini oluşturur. Tarakla yapılan tek bir geçişte `N` adet paralel şerit boya biçimlenir.

---

## Katman 6 — Render

Boya katmanları arka-öne sırayla **alpha compositing** ile üst üste getirilir. Fragment shader'da iki şey hesaplanır: boyaların opaklığı (yoğunluk skaleri) ve hafif bir **specular highlight** (ıslak boya parlaklığı). Kağıt transferi için boya yoğunluğu eşiğinin üzerindeki alanlar kağıt dokusuna emilir; kenar yumuşama için Gaussian blur uygulanır.

---

## Uygulama yol haritası---

## Kritik teknik kararlar

**Çözücü seçimi:** Jos Stam'ın "Stable Fluids" yöntemi (1999) başlangıç için idealdir — her zaman adımında kararlıdır ve gerçek zamanlı çalışır. Daha yüksek doğruluk için FLIP (Fluid Implicit Particles) + Eulerian hibridine geçilebilir.

**Izgara çözünürlüğü:** 512×512 hücre gerçek zamanlı WebGL için yeterlidir. Her hücre ~1mm²'ye karşılık gelir (50×50cm tekne). Kenar ve alet bölgelerinde adaptif ızgara sıklaştırması yapılabilir.

**Renk karışması:** Ebru boyaları gerçekte karışmaz, birbiri üzerinde tabakalar oluşturur. Bu yüzden renkleri tek bir skaler alanda toplamak yerine her boya için ayrı bir `float texture` katmanı tutmak ve bunları render sırasında birleştirmek gerçekçilik açısından çok daha doğru sonuç verir.

**Marangoni etkisinin kalibrasyonu:** Kitre yoğunluğu ve boya vizkozitesi parametrelerini gerçek ebru ustalarının çalışmalarındaki damla yayılma ölçümleriyle eşleştirmek gerekir. Bu kalibrasyon olmadan görsel gerçekçilik eksik kalır.

---

Bu planla başlamak ister misiniz? İlk adım olarak **akışkan çekirdeğinin WebGL prototipi**ni birlikte geliştirebiliriz — temel Navier-Stokes çözücüsünü tarayıcıda çalışır hale getirmek birkaç saatte mümkün.