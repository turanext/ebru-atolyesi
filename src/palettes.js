// Authentic Traditional Turkish Ebru Pigment Palettes
// Each pigment models real earth/mineral color, opacity, spreading bias (öd), and micro-granulation.

export function hexToRgb01(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255,
  ];
}

export const KITRE_BG = {
  hex: '#F3EDE2',
  rgb: [0.953, 0.929, 0.886],
};

export const PALETTES = {
  klasik: {
    id: 'klasik',
    name: 'Klasik Osmanlı',
    colors: [
      { id: 'gul-kurusu', name: 'Gül Kurusu', subtitle: 'Aşı Kırmızısı', hex: '#C2525E', opacity: 0.96, oxGall: 1.0, grain: 0.025 },
      { id: 'pembe-gul', name: 'Pembe Gül', subtitle: 'Pastel Kökboya', hex: '#E1939E', opacity: 0.94, oxGall: 1.05, grain: 0.020 },
      { id: 'lahor-cividi', name: 'Lâhor Çividi', subtitle: 'Doğal Çivit', hex: '#2B5485', opacity: 0.97, oxGall: 1.08, grain: 0.028 },
      { id: 'gok-mavisi', name: 'Gök Mavisi', subtitle: 'Açık Kobalt', hex: '#639AC2', opacity: 0.94, oxGall: 1.05, grain: 0.020 },
      { id: 'iznik-turkuaz', name: 'İznik Turkuaz', subtitle: 'Bakır Oksit', hex: '#4B9B9E', opacity: 0.95, oxGall: 1.05, grain: 0.022 },
      { id: 'oksit-sari', name: 'Oksit Sarı', subtitle: 'Sarı Toprak', hex: '#E0B252', opacity: 0.94, oxGall: 1.0, grain: 0.024 },
      { id: 'cam-yesili', name: 'Çam Yeşili', subtitle: 'Yeşil Toprak', hex: '#4C8263', opacity: 0.96, oxGall: 0.98, grain: 0.026 },
      { id: 'nane-yesili', name: 'Nane Yeşili', subtitle: 'Açık Malakit', hex: '#8EB8A0', opacity: 0.93, oxGall: 1.02, grain: 0.018 },
      { id: 'lavanta', name: 'Mürdüm Lavanta', subtitle: 'Kök Mor', hex: '#86659B', opacity: 0.95, oxGall: 1.0, grain: 0.022 },
      { id: 'kiremit', name: 'Kiremit Aşı', subtitle: 'Demir Oksit', hex: '#C06B43', opacity: 0.96, oxGall: 1.02, grain: 0.028 },
      { id: 'ustubec', name: 'Üstübeç Beyazı', subtitle: 'Sıcak Fildişi', hex: '#F1ECE2', opacity: 0.97, oxGall: 0.92, grain: 0.015 },
      { id: 'is-siyahi', name: 'İs Siyahı', subtitle: 'Karbon Siyah', hex: '#232730', opacity: 0.98, oxGall: 0.90, grain: 0.024 },
    ],
  },
  iznik: {
    id: 'iznik',
    name: 'İznik & Boğaz',
    colors: [
      { id: 'derin-lacivert', name: 'Gece Çividi', subtitle: 'Koyu Çivit', hex: '#1E3A5F', opacity: 0.98, oxGall: 1.06, grain: 0.028 },
      { id: 'kobalt-iznik', name: 'İznik Kobalt', subtitle: 'Kobalt Oksit', hex: '#2F68A6', opacity: 0.96, oxGall: 1.05, grain: 0.025 },
      { id: 'firuze', name: 'Firuze', subtitle: 'Bakır Firuze', hex: '#3D999B', opacity: 0.95, oxGall: 1.08, grain: 0.022 },
      { id: 'deniz-kopugu', name: 'Deniz Köpüğü', subtitle: 'Pastel Su', hex: '#88C4BE', opacity: 0.93, oxGall: 1.04, grain: 0.018 },
      { id: 'mercan', name: 'İznik Mercanı', subtitle: 'Kabarık Kırmızı', hex: '#C94A3E', opacity: 0.97, oxGall: 1.02, grain: 0.026 },
      { id: 'som-pembe', name: 'Somon Pembe', subtitle: 'Yumuşak Mercan', hex: '#E3978A', opacity: 0.94, oxGall: 1.04, grain: 0.020 },
      { id: 'altin-hardal', name: 'Altın Hardal', subtitle: 'Safran Oksit', hex: '#D9A74A', opacity: 0.95, oxGall: 1.0, grain: 0.024 },
      { id: 'zeytin', name: 'Zeytin Yeşili', subtitle: 'Doğal Zeytin', hex: '#63845A', opacity: 0.96, oxGall: 0.98, grain: 0.024 },
      { id: 'buz-mavisi', name: 'Buz Mavisi', subtitle: 'Açık Çivit', hex: '#A9C7DC', opacity: 0.93, oxGall: 1.05, grain: 0.016 },
      { id: 'kum-tasi', name: 'Kum Taşı', subtitle: 'Ahar Krem', hex: '#DFD2BD', opacity: 0.96, oxGall: 0.96, grain: 0.018 },
      { id: 'ustubec-i', name: 'Üstübeç Beyazı', subtitle: 'Fildişi', hex: '#F3EFE6', opacity: 0.97, oxGall: 0.92, grain: 0.014 },
      { id: 'kurşun', name: 'Antrasit', subtitle: 'İs Karbon', hex: '#28303B', opacity: 0.98, oxGall: 0.90, grain: 0.024 },
    ],
  },
  toprak: {
    id: 'toprak',
    name: 'Anadolu Toprağı',
    colors: [
      { id: 'nar-cicegi', name: 'Nar Çiçeği', subtitle: 'Kökboya Kızılı', hex: '#B8443F', opacity: 0.97, oxGall: 1.02, grain: 0.028 },
      { id: 'tarcin', name: 'Tarçın Toprak', subtitle: 'Yanık Siyena', hex: '#B5633B', opacity: 0.96, oxGall: 1.04, grain: 0.030 },
      { id: 'safran', name: 'Safran Sarısı', subtitle: 'Doğal Safran', hex: '#DDA448', opacity: 0.95, oxGall: 1.02, grain: 0.024 },
      { id: 'kayisi', name: 'Kayısı Pastel', subtitle: 'Sıcak Aşı', hex: '#E5AE88', opacity: 0.94, oxGall: 1.05, grain: 0.020 },
      { id: 'ceviz', name: 'Ceviz Kabuğu', subtitle: 'Koyu Umbra', hex: '#5D4033', opacity: 0.98, oxGall: 0.95, grain: 0.030 },
      { id: 'yosun', name: 'Yosun Yeşili', subtitle: 'Toprak Yeşil', hex: '#567554', opacity: 0.96, oxGall: 1.0, grain: 0.026 },
      { id: 'adacayi', name: 'Adaçayı', subtitle: 'Pastel Yeşil', hex: '#98AD8F', opacity: 0.94, oxGall: 1.02, grain: 0.020 },
      { id: 'petrol', name: 'Derin Petrol', subtitle: 'Çivit Yeşil', hex: '#2F5C66', opacity: 0.97, oxGall: 1.05, grain: 0.026 },
      { id: 'murver', name: 'Mürver Moru', subtitle: 'Koyu Kökboya', hex: '#6D4963', opacity: 0.96, oxGall: 1.0, grain: 0.025 },
      { id: 'krem-bej', name: 'Sıcak Ahar', subtitle: 'Krem Toprak', hex: '#E4D7C3', opacity: 0.96, oxGall: 0.95, grain: 0.018 },
      { id: 'fildisi-t', name: 'Fildişi Beyaz', subtitle: 'Üstübeç', hex: '#F4EFE4', opacity: 0.97, oxGall: 0.92, grain: 0.014 },
      { id: 'komur', name: 'Kömür Siyahı', subtitle: 'İs Mürekkebi', hex: '#221E1C', opacity: 0.98, oxGall: 0.90, grain: 0.026 },
    ],
  },
};

// Precompute rgb tuples
for (const key of Object.keys(PALETTES)) {
  for (const c of PALETTES[key].colors) {
    c.rgb = hexToRgb01(c.hex);
  }
}

export function createCustomPigment(hex) {
  return {
    id: `custom-${hex}`,
    name: 'Özel Boya',
    subtitle: hex.toUpperCase(),
    hex,
    rgb: hexToRgb01(hex),
    opacity: 0.96,
    oxGall: 1.0,
    grain: 0.022,
  };
}
