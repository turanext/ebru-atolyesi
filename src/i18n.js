// ============================================================================
// INTERNATIONALIZATION (i18n) — TR / EN / NL
// Supports instant zero-reload language switching, localStorage persistence,
// URL (?lang=en|nl|tr) override, and browser locale auto-detection.
// ============================================================================

export const SUPPORTED_LANGS = ['tr', 'en', 'nl'];

export const TRANSLATIONS = {
  tr: {
    pageTitle: 'Ebru Atölyesi — Geleneksel Türk Ebru Sanatı',
    brandTitle: 'Ebru Atölyesi',
    dropCount: (n) => `${n} damla`,

    presetsNavAria: 'Geleneksel Ebru Desenleri',
    presetsLabel: 'Desenler',
    presetBattal: 'Battal',
    presetBattalTip: 'Geleneksel Battal Ebru',
    presetTarakli: 'Taraklı',
    presetTarakliTip: 'Gelgit ve Taraklı Ebru',
    presetBulbul: 'Bülbül Yuvası',
    presetBulbulTip: 'Bülbül Yuvası Ebrusu',
    presetLale: 'Lale',
    presetLaleTip: 'Osmanlı Lalesi Ebrusu',

    undoTip: 'Geri Al (Cmd/Ctrl + Z)',
    redoTip: 'İleri Al (Cmd/Ctrl + Shift + Z)',
    clear: 'Temizle',
    clearTip: 'Tekneyi Temizle',
    clearConfirmTitle: 'Tekneyi temizlemek istediğinize emin misiniz?',
    clearConfirmDesc: 'Mevcut çalışmanız temizlenecek. İsterseniz Geri Al ile geri getirebilirsiniz.',
    clearConfirmCancel: 'Vazgeç',
    clearConfirmOk: 'Evet, Temizle',
    transfer: 'Kağıda Al',
    transferTip: 'Teknedeki Ebruyu Kağıda Al',

    dockAria: 'Boya ve Aletler',
    langAria: 'Dil Seçimi',
    paletteAria: 'Boya Paleti',
    customColorTip: 'Özel Renk Seç',
    customPaintName: 'Özel Boya',
    toolsAria: 'Ebru Aletleri',

    toolDamla: 'Damla',
    toolDamlaTip: 'Tek Damla (1)',
    toolSerpme: 'Serpme',
    toolSerpmeTip: 'At Kılı Fırça Serpme (2)',
    toolInceBiz: 'İnce Biz',
    toolInceBizTip: 'İnce Biz — Çiçek / Lale / Detay (3)',
    toolKalinBiz: 'Kalın Biz',
    toolKalinBizTip: 'Kalın Biz — Gelgit & Şal (4)',
    toolTarak: 'Tarak',
    toolTarakTip: 'Tarak — Taraklı Ebru (5)',
    toolGirdap: 'Girdap',
    toolGirdapTip: 'Girdap — Bülbül Yuvası (6)',

    hints: {
      0: 'Tekneye tıklayarak boya damlatın; basılı tutarak damlayı büyütün.',
      1: 'At kılı fırça gibi tıklayıp gezdirerek Battal zemin serpin.',
      2: 'Lale, karanfil, hatip ve ince detaylar için biz ile şekil verin.',
      3: 'Gelgit ve Şal desenleri için tekne boyunca geniş hareketler çizin. (Shift: Düz hat)',
      4: 'Taraklı ebru için tarağı tekne boyunca sürükleyin. (Shift: Düz hat)',
      5: 'Bülbül Yuvası sarmalları için basılı tutun. (Alt/Shift: Ters yön)',
    },

    paramDrop: 'Damla',
    paramOxGall: 'Öd',
    paramNeedleTip: 'İğne Ucu',
    paramStylusWidth: 'Biz Çapı',
    paramTeeth: 'Diş Sayısı',
    teethCount: (n) => `${n} diş`,
    paramVortexRadius: 'Girdap Çapı',

    combAuto: 'Serbest',
    combHorizontalPass: 'Yatay Geçiş',
    combVerticalPass: 'Dikey Geçiş',

    vortexCW: '↻ Saat Yönü',
    vortexCCW: '↺ Ters Yön',

    transferLaying: 'Kağıt kitre yüzeyine yatırılıyor...',
    transferAbsorbing: 'Pamuklu kağıt boyaları emiyor...',
    transferPeeling: 'Ebru kağıdı tekneden sıyrılıyor...',
    transferCaption: 'Ebru kağıda alındı (ayna yansımalı)',
    paperFlipXTip: 'Yatay Çevir (Ayna / Birebir)',
    paperFlipYTip: 'Dikey Çevir (Üst / Alt)',
    paperRotateTip: '90° Döndür',
    downloadPng: '2K PNG İndir',
    sharePng: 'Paylaş',
    returnTray: 'Tekneye Dön',
    exportPrefix: 'ebru-sanati',
    mobileSettingsTip: 'Alet Ayarları',
    installAppTip: 'Uygulamayı Yükle',
    fullscreenEnterTip: 'Tam Ekran (F)',
    fullscreenExitTip: 'Tam Ekrandan Çık (Esc)',
    zenToggleTip: 'Arayüzü Gizle / Göster (H)',
    zenExitLabel: 'Araçlar',
    toastUndone: 'Geri alındı',
    toastRedone: 'İleri alındı',

    palettes: {
      klasik: 'Klasik Osmanlı',
      iznik: 'İznik & Boğaz',
      toprak: 'Anadolu Toprağı',
    },

    pigments: {
      'gul-kurusu': { name: 'Gül Kurusu', subtitle: 'Aşı Kırmızısı' },
      'pembe-gul': { name: 'Pembe Gül', subtitle: 'Pastel Kökboya' },
      'lahor-cividi': { name: 'Lâhor Çividi', subtitle: 'Doğal Çivit' },
      'gok-mavisi': { name: 'Gök Mavisi', subtitle: 'Açık Kobalt' },
      'iznik-turkuaz': { name: 'İznik Turkuaz', subtitle: 'Bakır Oksit' },
      'oksit-sari': { name: 'Oksit Sarı', subtitle: 'Sarı Toprak' },
      'cam-yesili': { name: 'Çam Yeşili', subtitle: 'Yeşil Toprak' },
      'nane-yesili': { name: 'Nane Yeşili', subtitle: 'Açık Malakit' },
      'lavanta': { name: 'Mürdüm Lavanta', subtitle: 'Kök Mor' },
      'kiremit': { name: 'Kiremit Aşı', subtitle: 'Demir Oksit' },
      'ustubec': { name: 'Üstübeç Beyazı', subtitle: 'Sıcak Fildişi' },
      'is-siyahi': { name: 'İs Siyahı', subtitle: 'Karbon Siyah' },

      'derin-lacivert': { name: 'Gece Çividi', subtitle: 'Koyu Çivit' },
      'kobalt-iznik': { name: 'İznik Kobalt', subtitle: 'Kobalt Oksit' },
      'firuze': { name: 'Firuze', subtitle: 'Bakır Firuze' },
      'deniz-kopugu': { name: 'Deniz Köpüğü', subtitle: 'Pastel Su' },
      'mercan': { name: 'İznik Mercanı', subtitle: 'Kabarık Kırmızı' },
      'som-pembe': { name: 'Somon Pembe', subtitle: 'Yumuşak Mercan' },
      'altin-hardal': { name: 'Altın Hardal', subtitle: 'Safran Oksit' },
      'zeytin': { name: 'Zeytin Yeşili', subtitle: 'Doğal Zeytin' },
      'buz-mavisi': { name: 'Buz Mavisi', subtitle: 'Açık Çivit' },
      'kum-tasi': { name: 'Kum Taşı', subtitle: 'Ahar Krem' },
      'ustubec-i': { name: 'Üstübeç Beyazı', subtitle: 'Fildişi' },
      'kurşun': { name: 'Antrasit', subtitle: 'İs Karbon' },

      'nar-cicegi': { name: 'Nar Çiçeği', subtitle: 'Kökboya Kızılı' },
      'tarcin': { name: 'Tarçın Toprak', subtitle: 'Yanık Siyena' },
      'safran': { name: 'Safran Sarısı', subtitle: 'Doğal Safran' },
      'kayisi': { name: 'Kayısı Pastel', subtitle: 'Sıcak Aşı' },
      'ceviz': { name: 'Ceviz Kabuğu', subtitle: 'Koyu Umbra' },
      'yosun': { name: 'Yosun Yeşili', subtitle: 'Toprak Yeşil' },
      'adacayi': { name: 'Adaçayı', subtitle: 'Pastel Yeşil' },
      'petrol': { name: 'Derin Petrol', subtitle: 'Çivit Yeşil' },
      'murver': { name: 'Mürver Moru', subtitle: 'Koyu Kökboya' },
      'krem-bej': { name: 'Sıcak Ahar', subtitle: 'Krem Toprak' },
      'fildisi-t': { name: 'Fildişi Beyaz', subtitle: 'Üstübeç' },
      'komur': { name: 'Kömür Siyahı', subtitle: 'İs Mürekkebi' },
    },
  },

  en: {
    pageTitle: 'Ebru Studio — Physics-Based Traditional Paper Marbling',
    brandTitle: 'Ebru Studio',
    dropCount: (n) => `${n} ${n === 1 ? 'drop' : 'drops'}`,

    presetsNavAria: 'Traditional Ebru Patterns',
    presetsLabel: 'Patterns',
    presetBattal: 'Battal',
    presetBattalTip: 'Traditional Battal Stone Base (Live Physics)',
    presetTarakli: 'Combed',
    presetTarakliTip: 'Gelgit & Nonpareil Combed Marbling (Live Physics)',
    presetBulbul: "Nightingale's Nest",
    presetBulbulTip: 'Bülbül Yuvası Spirals (Live Physics)',
    presetLale: 'Tulip',
    presetLaleTip: 'Traditional Ottoman Tulip (Live Physics)',

    undoTip: 'Undo (Cmd/Ctrl + Z)',
    redoTip: 'Redo (Cmd/Ctrl + Shift + Z)',
    clear: 'Clear',
    clearTip: 'Clear the Marbling Tray',
    clearConfirmTitle: 'Are you sure you want to clear the tray?',
    clearConfirmDesc: 'Your current artwork will be cleared. You can still restore it with Undo.',
    clearConfirmCancel: 'Cancel',
    clearConfirmOk: 'Yes, Clear',
    transfer: 'To Paper',
    transferTip: 'Transfer Pattern onto 3D Cotton Paper',

    dockAria: 'Pigments and Tools',
    langAria: 'Language',
    paletteAria: 'Pigment Palette',
    customColorTip: 'Pick Custom Color',
    customPaintName: 'Custom Paint',
    toolsAria: 'Marbling Tools',

    toolDamla: 'Drop',
    toolDamlaTip: 'Single Drop (1)',
    toolSerpme: 'Sprinkle',
    toolSerpmeTip: 'Horsehair Brush Sprinkle (2)',
    toolInceBiz: 'Fine Stylus',
    toolInceBizTip: 'Fine Needle — Flowers & Detail (3)',
    toolKalinBiz: 'Broad Stylus',
    toolKalinBizTip: 'Broad Stylus — Gelgit & Shawl (4)',
    toolTarak: 'Comb',
    toolTarakTip: 'Marbling Comb — Nonpareil (5)',
    toolGirdap: 'Swirl',
    toolGirdapTip: "Vortex — Nightingale's Nest (6)",

    hints: {
      0: 'Click the tray to drop pigment; hold to expand the drop.',
      1: 'Click and sweep like a horsehair brush to sprinkle a Battal base.',
      2: 'Draw delicate strokes for tulips, carnations, hearts, and fine veins.',
      3: 'Sweep broad fluid curves for Gelgit and Shawl patterns. (Shift: Straight line)',
      4: 'Drag across the tray for Combed / Nonpareil feathers. (Shift: Straight line)',
      5: 'Press and hold to spin hypnotic spirals. (Alt/Shift: Reverse direction)',
    },

    paramDrop: 'Drop',
    paramOxGall: 'Ox-Gall',
    paramNeedleTip: 'Needle Tip',
    paramStylusWidth: 'Stylus Size',
    paramTeeth: 'Teeth',
    teethCount: (n) => `${n} teeth`,
    paramVortexRadius: 'Swirl Size',

    combAuto: 'Free',
    combHorizontalPass: 'Horizontal',
    combVerticalPass: 'Vertical',

    vortexCW: '↻ Clockwise',
    vortexCCW: '↺ Counter-CW',

    transferLaying: 'Laying cotton paper onto the size bath...',
    transferAbsorbing: 'Cotton fibers absorbing pigments...',
    transferPeeling: 'Lifting marbled print from the tray...',
    transferCaption: 'Transferred onto cotton paper (mirrored print)',
    paperFlipXTip: 'Flip Horizontal (Mirror / Original)',
    paperFlipYTip: 'Flip Vertical (Top / Bottom)',
    paperRotateTip: 'Rotate 90°',
    downloadPng: 'Download 2K PNG',
    sharePng: 'Share',
    returnTray: 'Back to Tray',
    exportPrefix: 'ebru-marbling',
    mobileSettingsTip: 'Tool Settings',
    installAppTip: 'Install App',
    fullscreenEnterTip: 'Fullscreen (F)',
    fullscreenExitTip: 'Exit Fullscreen (Esc)',
    zenToggleTip: 'Hide / Show Interface (H)',
    zenExitLabel: 'Tools',
    toastUndone: 'Undone',
    toastRedone: 'Redone',

    palettes: {
      klasik: 'Classic Ottoman',
      iznik: 'Iznik & Bosphorus',
      toprak: 'Anatolian Earth',
    },

    pigments: {
      'gul-kurusu': { name: 'Madder Rose', subtitle: 'Red Earth Oxide' },
      'pembe-gul': { name: 'Soft Rose', subtitle: 'Pastel Madder' },
      'lahor-cividi': { name: 'Lahore Indigo', subtitle: 'Natural Indigo' },
      'gok-mavisi': { name: 'Sky Cerulean', subtitle: 'Light Cobalt' },
      'iznik-turkuaz': { name: 'Iznik Turquoise', subtitle: 'Copper Oxide' },
      'oksit-sari': { name: 'Yellow Ochre', subtitle: 'Ochre Earth' },
      'cam-yesili': { name: 'Pine Green', subtitle: 'Green Earth' },
      'nane-yesili': { name: 'Mint Sage', subtitle: 'Light Malachite' },
      'lavanta': { name: 'Plum Lavender', subtitle: 'Root Violet' },
      'kiremit': { name: 'Terracotta', subtitle: 'Burnt Iron Oxide' },
      'ustubec': { name: 'Warm Ivory', subtitle: 'Traditional White' },
      'is-siyahi': { name: 'Lamp Black', subtitle: 'Carbon Soot' },

      'derin-lacivert': { name: 'Midnight Indigo', subtitle: 'Deep Indigo' },
      'kobalt-iznik': { name: 'Iznik Cobalt', subtitle: 'Cobalt Oxide' },
      'firuze': { name: 'Turquoise', subtitle: 'Copper Turquoise' },
      'deniz-kopugu': { name: 'Seafoam', subtitle: 'Pastel Aqua' },
      'mercan': { name: 'Iznik Coral', subtitle: 'Vermilion Red' },
      'som-pembe': { name: 'Salmon Pink', subtitle: 'Soft Coral' },
      'altin-hardal': { name: 'Golden Mustard', subtitle: 'Saffron Ochre' },
      'zeytin': { name: 'Olive Green', subtitle: 'Natural Olive' },
      'buz-mavisi': { name: 'Ice Blue', subtitle: 'Pale Indigo' },
      'kum-tasi': { name: 'Sandstone', subtitle: 'Warm Cream' },
      'ustubec-i': { name: 'Ivory White', subtitle: 'Mineral White' },
      'kurşun': { name: 'Anthracite', subtitle: 'Carbon Slate' },

      'nar-cicegi': { name: 'Pomegranate Red', subtitle: 'Madder Crimson' },
      'tarcin': { name: 'Cinnamon Earth', subtitle: 'Burnt Sienna' },
      'safran': { name: 'Saffron Yellow', subtitle: 'Natural Saffron' },
      'kayisi': { name: 'Apricot Pastel', subtitle: 'Warm Ochre' },
      'ceviz': { name: 'Walnut Bark', subtitle: 'Dark Umber' },
      'yosun': { name: 'Moss Green', subtitle: 'Forest Earth' },
      'adacayi': { name: 'Sage Leaf', subtitle: 'Pastel Green' },
      'petrol': { name: 'Deep Petrol', subtitle: 'Teal Indigo' },
      'murver': { name: 'Elderberry', subtitle: 'Deep Madder Plum' },
      'krem-bej': { name: 'Warm Parchment', subtitle: 'Cream Earth' },
      'fildisi-t': { name: 'Ivory White', subtitle: 'Mineral White' },
      'komur': { name: 'Charcoal Black', subtitle: 'Soot Ink' },
    },
  },

  nl: {
    pageTitle: 'Ebru Atelier — Fysica-gebaseerd Traditioneel Papiermarmeren',
    brandTitle: 'Ebru Atelier',
    dropCount: (n) => `${n} ${n === 1 ? 'druppel' : 'druppels'}`,

    presetsNavAria: 'Traditionele Ebru Patronen',
    presetsLabel: 'Patronen',
    presetBattal: 'Battal',
    presetBattalTip: 'Traditionele Battal Steenmarmer (Live Fysica)',
    presetTarakli: 'Gekamd',
    presetTarakliTip: 'Gelgit & Nonpareil Kammarmer (Live Fysica)',
    presetBulbul: 'Nachtegaalsnest',
    presetBulbulTip: 'Bülbül Yuvası Spiralen (Live Fysica)',
    presetLale: 'Tulp',
    presetLaleTip: 'Traditionele Ottomaanse Tulp (Live Fysica)',

    undoTip: 'Ongedaan maken (Cmd/Ctrl + Z)',
    redoTip: 'Opnieuw uitvoeren (Cmd/Ctrl + Shift + Z)',
    clear: 'Wissen',
    clearTip: 'Marmerbak leegmaken',
    clearConfirmTitle: 'Weet je zeker dat je de bak wilt leegmaken?',
    clearConfirmDesc: 'Je huidige marmerwerk wordt gewist. Je kunt het nog herstellen met Ongedaan maken.',
    clearConfirmCancel: 'Annuleren',
    clearConfirmOk: 'Ja, Wissen',
    transfer: 'Op Papier',
    transferTip: 'Patroon overbrengen op 3D katoenpapier',

    dockAria: 'Pigmenten en Gereedschap',
    langAria: 'Taal',
    paletteAria: 'Kleurenpalet',
    customColorTip: 'Eigen kleur kiezen',
    customPaintName: 'Eigen Kleur',
    toolsAria: 'Marmergereedschap',

    toolDamla: 'Druppel',
    toolDamlaTip: 'Enkele Druppel (1)',
    toolSerpme: 'Spetteren',
    toolSerpmeTip: 'Paardenhaar Kwast Spetteren (2)',
    toolInceBiz: 'Fijne Naald',
    toolInceBizTip: 'Fijne Naald — Bloemen & Detail (3)',
    toolKalinBiz: 'Brede Naald',
    toolKalinBizTip: 'Brede Naald — Gelgit & Sjaal (4)',
    toolTarak: 'Kam',
    toolTarakTip: 'Marmerkam — Nonpareil (5)',
    toolGirdap: 'Wervel',
    toolGirdapTip: 'Werveling — Nachtegaalsnest (6)',

    hints: {
      0: 'Klik op het bad om verf te druppelen; houd ingedrukt om te vergroten.',
      1: 'Klik en beweeg als een kwast om een Battal-basis te spetteren.',
      2: 'Trek fijne lijnen voor tulpen, anjers, harten en subtiele nerven.',
      3: 'Trek vloeiende brede golven voor Gelgit- en Sjaalpatronen. (Shift: Rechte lijn)',
      4: 'Sleep de kam over het water voor Gekamd / Nonpareil marmer. (Shift: Recht)',
      5: 'Houd ingedrukt om spiraalvormige wervelingen te draaien. (Alt/Shift: Omgekeerd)',
    },

    paramDrop: 'Druppel',
    paramOxGall: 'Ossengal',
    paramNeedleTip: 'Naaldpunt',
    paramStylusWidth: 'Naaldbreedte',
    paramTeeth: 'Tanden',
    teethCount: (n) => `${n} tanden`,
    paramVortexRadius: 'Wervelgrootte',

    combAuto: 'Vrij',
    combHorizontalPass: 'Horizontaal',
    combVerticalPass: 'Verticaal',

    vortexCW: '↻ Rechtsom',
    vortexCCW: '↺ Linksom',

    transferLaying: 'Katoenpapier op het waterbad leggen...',
    transferAbsorbing: 'Katoenvezels nemen de pigmenten op...',
    transferPeeling: 'Marmerafdruk van de bak optillen...',
    transferCaption: 'Overgebracht op katoenpapier (gespiegelde afdruk)',
    paperFlipXTip: 'Horizontaal spiegelen',
    paperFlipYTip: 'Verticaal spiegelen',
    paperRotateTip: '90° draaien',
    downloadPng: '2K PNG Downloaden',
    sharePng: 'Delen',
    returnTray: 'Terug naar Bak',
    exportPrefix: 'ebru-marmer',
    mobileSettingsTip: 'Gereedschapsinstellingen',
    installAppTip: 'App Installeren',
    fullscreenEnterTip: 'Volledig scherm (F)',
    fullscreenExitTip: 'Volledig scherm sluiten (Esc)',
    zenToggleTip: 'Interface verbergen / tonen (H)',
    zenExitLabel: 'Balken',
    toastUndone: 'Ongedaan gemaakt',
    toastRedone: 'Opnieuw uitgevoerd',

    palettes: {
      klasik: 'Klassiek Ottomaans',
      iznik: 'Iznik & Bosporus',
      toprak: 'Anatolische Aarde',
    },

    pigments: {
      'gul-kurusu': { name: 'Meekraprood', subtitle: 'Rode Aarde Oxide' },
      'pembe-gul': { name: 'Zachtroze', subtitle: 'Pastel Meekrap' },
      'lahor-cividi': { name: 'Lahore Indigo', subtitle: 'Natuurlijk Indigo' },
      'gok-mavisi': { name: 'Hemelsblauw', subtitle: 'Licht Kobalt' },
      'iznik-turkuaz': { name: 'Iznik Turkoois', subtitle: 'Koperoxide' },
      'oksit-sari': { name: 'Gele Oker', subtitle: 'Oker Aarde' },
      'cam-yesili': { name: 'Dennengroen', subtitle: 'Groene Aarde' },
      'nane-yesili': { name: 'Muntsalie', subtitle: 'Licht Malachiet' },
      'lavanta': { name: 'Pruim Lavendel', subtitle: 'Wortelpaars' },
      'kiremit': { name: 'Terracotta', subtitle: 'Gebrande IJzeroxide' },
      'ustubec': { name: 'Warm Ivoor', subtitle: 'Traditioneel Wit' },
      'is-siyahi': { name: 'Lampenzwart', subtitle: 'Roetkoolstof' },

      'derin-lacivert': { name: 'Nachtindigo', subtitle: 'Diep Indigo' },
      'kobalt-iznik': { name: 'Iznik Kobalt', subtitle: 'Kobaltoxide' },
      'firuze': { name: 'Turkoois', subtitle: 'Koper Turkoois' },
      'deniz-kopugu': { name: 'Zeeschuim', subtitle: 'Pastel Aqua' },
      'mercan': { name: 'Iznik Koraal', subtitle: 'Vermiljoenrood' },
      'som-pembe': { name: 'Zalmroze', subtitle: 'Zacht Koraal' },
      'altin-hardal': { name: 'Goudmosterd', subtitle: 'Saffraan Oker' },
      'zeytin': { name: 'Olijfgroen', subtitle: 'Natuurlijk Olijf' },
      'buz-mavisi': { name: 'IJsblauw', subtitle: 'Bleek Indigo' },
      'kum-tasi': { name: 'Zandsteen', subtitle: 'Warm Crème' },
      'ustubec-i': { name: 'Ivoorwit', subtitle: 'Mineraal Wit' },
      'kurşun': { name: 'Antraciet', subtitle: 'Koolstofleisteen' },

      'nar-cicegi': { name: 'Granaatappelrood', subtitle: 'Meekrap Karmozijn' },
      'tarcin': { name: 'Kaneelaarde', subtitle: 'Gebrande Sienna' },
      'safran': { name: 'Saffraangeel', subtitle: 'Natuurlijk Saffraan' },
      'kayisi': { name: 'Abrikoos Pastel', subtitle: 'Warme Oker' },
      'ceviz': { name: 'Walnootschors', subtitle: 'Donkere Omber' },
      'yosun': { name: 'Mosgroen', subtitle: 'Bosaarde' },
      'adacayi': { name: 'Salieblad', subtitle: 'Pastelgroen' },
      'petrol': { name: 'Diep Petrol', subtitle: 'Indigo Groen' },
      'murver': { name: 'Vlierbes', subtitle: 'Donkere Pruim' },
      'krem-bej': { name: 'Warm Perkament', subtitle: 'Crème Aarde' },
      'fildisi-t': { name: 'Ivoorwit', subtitle: 'Mineraal Wit' },
      'komur': { name: 'Houtskoolzwart', subtitle: 'Roetinkt' },
    },
  },
};

export function detectInitialLang() {
  try {
    const params = new URLSearchParams(window.location.search);
    const qLang = (params.get('lang') || '').toLowerCase().slice(0, 2);
    if (SUPPORTED_LANGS.includes(qLang)) return qLang;

    const saved = (localStorage.getItem('ebru-lang') || '').toLowerCase();
    if (SUPPORTED_LANGS.includes(saved)) return saved;

    const nav = (navigator.language || 'tr').toLowerCase();
    if (nav.startsWith('nl')) return 'nl';
    if (nav.startsWith('en')) return 'en';
    if (nav.startsWith('tr')) return 'tr';
  } catch {
    // ignore storage errors
  }
  return 'tr';
}

export function saveLang(lang) {
  try {
    localStorage.setItem('ebru-lang', lang);
  } catch {
    // ignore storage errors
  }
}

export function getPigmentText(lang, pigment) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.tr;
  if (pigment.id && pigment.id.startsWith('custom-')) {
    return { name: dict.customPaintName, subtitle: pigment.hex.toUpperCase() };
  }
  const entry = dict.pigments[pigment.id];
  if (entry) return entry;
  return { name: pigment.name, subtitle: pigment.subtitle || '' };
}
