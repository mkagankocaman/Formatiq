import type { ResolvedLanguage } from './languageDetection';

export interface UiTranslations {
  meta: {
    title: string;
    description: string;
  };
  navbar: {
    rulesOpenLabel: string;
    rulesCloseLabel: string;
    desktopRulesOpenTitle: string;
    desktopRulesButton: string;
  };
  language: {
    menuAriaLabel: string;
    menuTitle: string;
    menuHeader: string;
    autoOptionLabel: string;
    autoSubLabel: (detectedName: string) => string;
    trLabel: string;
    trSubLabel: string;
    enLabel: string;
    enSubLabel: string;
    langNameTr: string;
    langNameEn: string;
  };
  theme: {
    quickToggleAria: string;
    quickToggleTitle: (nextThemeLabel: string) => string;
    menuAria: string;
    menuTitle: string;
    menuHeader: string;
    lightShort: string;
    darkShort: string;
    lightLabel: string;
    lightSub: string;
    darkLabel: string;
    darkSub: string;
    autoLabel: string;
    autoSub: string;
  };
  footer: {
    tagline: string;
    kvkk: string;
    privacy: string;
    terms: string;
    disclaimer: string;
    localNotice: string;
  };
  legal: {
    modalTitle: string;
    closeTitle: string;
    closeAria: string;
    closeButton: string;
    footerBrand: string;
    lastUpdatedPrefix: string;
    tabTitles: {
      kvkk: string;
      privacy: string;
      terms: string;
      disclaimer: string;
    };
  };
  common: {
    closeAlertAria: string;
    close: string;
    apply: string;
    clear: string;
    cancel: string;
    loading: string;
    enabled: string;
    disabled: string;
    optional: string;
    unspecified: string;
    yes: string;
    no: string;
    mm: string;
    cm: string;
    pt: string;
    words: string;
  };
  categories: {
    margins: string;
    typography: string;
    headings: string;
    page_numbering: string;
    visuals: string;
    content: string;
  };
  rulesPanel: {
    title: string;
    activeCount: (count: number) => string;
    clearButton: string;
    clearTitle: string;
    collapseDesktopTitle: string;
    closeMobileTitle: string;
    presetsTitle: string;
    aiGuideTitle: string;
    emptyHint: string;
  };
  viewer: {
    prevPage: string;
    nextPage: string;
    pageInputAria: string;
    zoomOut: string;
    zoomIn: string;
    fullscreenEnter: string;
    fullscreenExit: string;
    downloadFixed: string;
    fitWidth: string;
    fitWidthShort: string;
    loadingEngine: string;
    convertingDoc: string;
    preparingLayout: string;
    estimatedPages: (count: number) => string;
    loadError: string;
    invalidFormat: string;
    conversionFailed: string;
    engineInitFailed: string;
    layoutFailed: string;
  };
}

const tr = {
  meta: {
    title: 'Formatiq — Word (.docx) Biçim Denetleme ve Düzeltme',
    description:
      'Tanımladığınız biçimlendirme kurallarına göre Word (.docx) belgelerini tarayıcınızda yerel olarak denetleyin ve otomatik düzeltin.',
  },
  navbar: {
    rulesOpenLabel: 'Kuralları Yapılandır',
    rulesCloseLabel: 'Belge Görünümüne Dön',
    desktopRulesOpenTitle: 'Kural Panelini Aç',
    desktopRulesButton: 'Kurallar',
  },
  language: {
    menuAriaLabel: 'Dil Seçenekleri Menüsü',
    menuTitle: 'Dil Seçenekleri',
    menuHeader: 'Dil',
    autoOptionLabel: 'Algılanan Dil',
    autoSubLabel: (detectedName: string) => `Tarayıcı dili · ${detectedName}`,
    trLabel: 'Türkçe (TR)',
    trSubLabel: 'Arayüz ve raporlar Türkçe',
    enLabel: 'English (EN)',
    enSubLabel: 'Arayüz ve raporlar İngilizce',
    langNameTr: 'Türkçe',
    langNameEn: 'İngilizce',
  },
  theme: {
    quickToggleAria: 'Hızlı Tema Değiştir',
    quickToggleTitle: (nextThemeLabel: string) => `Temayı Değiştir (${nextThemeLabel})`,
    menuAria: 'Tema Seçenekleri Menüsü',
    menuTitle: 'Görünüm Seçenekleri',
    menuHeader: 'Görünüm',
    lightShort: 'Açık',
    darkShort: 'Koyu',
    lightLabel: 'Açık Tema',
    lightSub: 'Aydınlık çalışma yüzeyi',
    darkLabel: 'Koyu Tema',
    darkSub: 'Düşük ışıklı ortam modu',
    autoLabel: 'Sistem Teması',
    autoSub: 'Cihaz tercihini izler',
  },
  footer: {
    tagline: 'Word (.docx) Biçim Denetimi',
    kvkk: 'KVKK Aydınlatma Metni',
    privacy: 'Gizlilik Politikası',
    terms: 'Kullanım Koşulları',
    disclaimer: 'Yasal Uyarı',
    localNotice: 'Belgeler yalnızca tarayıcınızın yerel belleğinde işlenir, sunucuya yüklenmez.',
  },
  legal: {
    modalTitle: 'Gizlilik ve Yasal Bilgilendirme',
    closeTitle: 'Kapat (ESC)',
    closeAria: 'Kapat',
    closeButton: 'Kapat',
    footerBrand: 'Formatiq · Yerel Word Denetim Aracı',
    lastUpdatedPrefix: 'Güncelleme:',
    tabTitles: {
      kvkk: 'KVKK Metni',
      privacy: 'Gizlilik Politikası',
      terms: 'Kullanım Şartları',
      disclaimer: 'Sorumluluk Reddi',
    },
  },
  common: {
    closeAlertAria: 'Uyarıyı kapat',
    close: 'Kapat',
    apply: 'Uygula',
    clear: 'Temizle',
    cancel: 'İptal',
    loading: 'Yükleniyor...',
    enabled: 'Etkin',
    disabled: 'Devre dışı',
    optional: 'İsteğe bağlı',
    unspecified: 'Belirtilmedi',
    yes: 'Evet',
    no: 'Hayır',
    mm: 'mm',
    cm: 'cm',
    pt: 'pt',
    words: 'kelime',
  },
  categories: {
    margins: '01 · Sayfa Yapısı ve Marjlar',
    typography: '02 · Gövde Tipografisi',
    headings: '03 · Başlık Biçimleri',
    page_numbering: '04 · Sayfa Numaralandırma',
    visuals: '05 · Tablo, Şekil ve Dipnot',
    content: '06 · Kelime Sayısı Sınırları',
  },
  rulesPanel: {
    title: 'Kurallar',
    activeCount: (count: number) => `${count} aktif`,
    clearButton: 'Temizle',
    clearTitle: 'Tüm kuralları temizle',
    collapseDesktopTitle: 'Kural Panelini Gizle',
    closeMobileTitle: 'Kural Panelini Kapat',
    presetsTitle: 'Hazır Akademik Şablonlar',
    aiGuideTitle: 'Kılavuzdan Otomatik Doldur (AI)',
    emptyHint: 'Boş bırakılan alanlar denetlenmez ve değiştirilmez.',
  },
  viewer: {
    prevPage: 'Önceki Sayfa',
    nextPage: 'Sonraki Sayfa',
    pageInputAria: 'Sayfa numarası',
    zoomOut: 'Uzaklaştır',
    zoomIn: 'Yakınlaştır',
    fullscreenEnter: 'Tam Ekran',
    fullscreenExit: 'Tam Ekrandan Çık',
    downloadFixed: 'Düzeltilmiş Belgeyi İndir',
    fitWidth: 'Genişliğe Sığdır',
    fitWidthShort: 'Sığdır',
    loadingEngine: 'Önizleme motoru başlatılıyor...',
    convertingDoc: 'Belge sayfalara dönüştürülüyor...',
    preparingLayout: 'Sayfa düzeni hazırlanıyor...',
    estimatedPages: (count: number) => `Tahmini ~${count} sayfa`,
    loadError: 'Belge önizlemesi yüklenemedi.',
    invalidFormat: 'Geçersiz veya bozuk .docx dosya biçimi.',
    conversionFailed: 'Belge önizleme için dönüştürülemedi.',
    engineInitFailed: 'Önizleme motoru başlatılamadı.',
    layoutFailed: 'Sayfa düzeni oluşturulamadı.',
  },
} satisfies UiTranslations;

const en = {
  meta: {
    title: 'Formatiq — Client-Side Word (.docx) Format Auditor & Auto-Fixer',
    description:
      'Audit and losslessly auto-fix Word (.docx) documents against your formatting rules 100% locally in your browser.',
  },
  navbar: {
    rulesOpenLabel: 'Configure Rules',
    rulesCloseLabel: 'Back to Document View',
    desktopRulesOpenTitle: 'Open Rules Panel',
    desktopRulesButton: 'Rules',
  },
  language: {
    menuAriaLabel: 'Language Options Menu',
    menuTitle: 'Language Options',
    menuHeader: 'Language',
    autoOptionLabel: 'Auto-detected Language',
    autoSubLabel: (detectedName: string) => `Browser language · ${detectedName}`,
    trLabel: 'Türkçe (TR)',
    trSubLabel: 'Turkish interface & reports',
    enLabel: 'English (EN)',
    enSubLabel: 'English interface & reports',
    langNameTr: 'Turkish',
    langNameEn: 'English',
  },
  theme: {
    quickToggleAria: 'Quick Toggle Theme',
    quickToggleTitle: (nextThemeLabel: string) => `Switch Theme (${nextThemeLabel})`,
    menuAria: 'Theme Options Menu',
    menuTitle: 'Appearance Options',
    menuHeader: 'Appearance',
    lightShort: 'Light',
    darkShort: 'Dark',
    lightLabel: 'Light Theme',
    lightSub: 'Bright workspace surface',
    darkLabel: 'Dark Theme',
    darkSub: 'Low-light workspace mode',
    autoLabel: 'System Theme',
    autoSub: 'Follows device preference',
  },
  footer: {
    tagline: 'Word (.docx) Format Auditing',
    kvkk: 'Data Protection (GDPR / KVKK)',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    disclaimer: 'Legal Disclaimer',
    localNotice:
      'Documents are processed strictly in your browser memory and never uploaded to any server.',
  },
  legal: {
    modalTitle: 'Privacy & Legal Information',
    closeTitle: 'Close (ESC)',
    closeAria: 'Close',
    closeButton: 'Close',
    footerBrand: 'Formatiq · Local Word Audit Studio',
    lastUpdatedPrefix: 'Updated:',
    tabTitles: {
      kvkk: 'Data Protection (GDPR / KVKK)',
      privacy: 'Privacy & IP Policy',
      terms: 'Terms of Service',
      disclaimer: 'Disclaimer',
    },
  },
  common: {
    closeAlertAria: 'Close alert',
    close: 'Close',
    apply: 'Apply',
    clear: 'Clear',
    cancel: 'Cancel',
    loading: 'Loading...',
    enabled: 'Enabled',
    disabled: 'Disabled',
    optional: 'Optional',
    unspecified: 'Not specified',
    yes: 'Yes',
    no: 'No',
    mm: 'mm',
    cm: 'cm',
    pt: 'pt',
    words: 'words',
  },
  categories: {
    margins: '01 · Page Setup & Margins',
    typography: '02 · Body Typography',
    headings: '03 · Heading Styles',
    page_numbering: '04 · Page Numbering',
    visuals: '05 · Tables, Figures & Footnotes',
    content: '06 · Word Count Limits',
  },
  rulesPanel: {
    title: 'Rules',
    activeCount: (count: number) => `${count} active`,
    clearButton: 'Clear',
    clearTitle: 'Clear all rules',
    collapseDesktopTitle: 'Collapse Rules Panel',
    closeMobileTitle: 'Close Rules Panel',
    presetsTitle: 'Academic Presets',
    aiGuideTitle: 'Auto-Fill from Guide (AI)',
    emptyHint: 'Empty fields are neither audited nor modified.',
  },
  viewer: {
    prevPage: 'Previous Page',
    nextPage: 'Next Page',
    pageInputAria: 'Page number',
    zoomOut: 'Zoom Out',
    zoomIn: 'Zoom In',
    fullscreenEnter: 'Enter Fullscreen',
    fullscreenExit: 'Exit Fullscreen',
    downloadFixed: 'Download Fixed Document',
    fitWidth: 'Fit to Width',
    fitWidthShort: 'Fit',
    loadingEngine: 'Starting preview engine...',
    convertingDoc: 'Converting document to pages...',
    preparingLayout: 'Preparing page layout...',
    estimatedPages: (count: number) => `Estimated ~${count} pages`,
    loadError: 'Failed to load document preview.',
    invalidFormat: 'Invalid or corrupted .docx file format.',
    conversionFailed: 'Failed to convert document for preview.',
    engineInitFailed: 'Failed to initialize preview engine.',
    layoutFailed: 'Failed to prepare page layout.',
  },
} satisfies UiTranslations;

export const UI_TRANSLATIONS: Record<ResolvedLanguage, UiTranslations> = {
  tr,
  en,
};
