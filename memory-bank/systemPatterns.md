# System Patterns: Formatiq

## Mimari Genel Bakış
Formatiq, modern bir SPA (Single Page Application) frontend'i ile hafif ve güçlü bir Express.js backend'inden oluşur.

```
┌─────────────────────────────────────────────────────────────┐
│                       React 19 Frontend                     │
│  ┌─────────────────┐  ┌──────────────────┐  ┌────────────┐  │
│  │   Audit View    │  │  Library / Rules │  │   Viewer   │  │
│  └────────┬────────┘  └────────┬─────────┘  └─────┬──────┘  │
│           │                    │                  │         │
│  ┌────────▼────────────────────▼──────────────────▼──────┐  │
│  │                Zustand Store (useThesisStore)         │  │
│  └─────────────────────────────┬─────────────────────────┘  │
│                                │                            │
│  ┌─────────────────────────────▼─────────────────────────┐  │
│  │                     Core Engine                       │  │
│  │  ┌────────────┐ ┌─────────────┐ ┌──────────────────┐  │  │
│  │  │ OpenXML    │ │ Modular     │ │ docxAutoFixer    │  │  │
│  │  │ Parser     │ │ Auditor     │ │ (XML Rewriter)   │  │  │
│  │  └────────────┘ └─────────────┘ └──────────────────┘  │  │
│  └─────────────────────────────┬─────────────────────────┘  │
└────────────────────────────────┼────────────────────────────┘
                                 │ HTTP / API
┌────────────────────────────────▼────────────────────────────┐
│                    Express.js Backend                       │
│  ┌─────────────────┐ ┌─────────────────┐ ┌───────────────┐  │
│  │ Gemini AI Svc   │ │ Fallback Audit  │ │ Mail Svc      │  │
│  │ (@google/genai) │ │ (Heuristic API) │ │ (Nodemailer)  │  │
│  └─────────────────┘ └─────────────────┘ └───────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## 1. Çekirdek Motor (Core Engine) Mimarisi

### A. Parser Katmanı (`src/core/parser/`)
* **`openXmlParser.ts`**: Word (.docx) dosyasını JSZip ile açar, `word/document.xml`, `word/styles.xml`, `word/numbering.xml` ve `word/settings.xml` dosyalarını DOMParser ile AST ağacına dönüştürür.
* **`styleResolver.ts`**: Word belgelerindeki stil kalıtımını (`w:basedOn`) çözümler; doğrudan formatlama (direct formatting) ile stil bazlı formatlamayı hiyerarşik olarak birleştirir.
* **`sectionTokenizer.ts`**: Belgeyi kapak, önsöz/içindekiler (preliminary pages), ana bölümler ve kaynakça olarak token'lara ayırır.
* **`units.ts`**: OpenXML birimleri (twips, dxa, pt, eighths of pt, mm, cm) arasında çift yönlü kesin dönüşümler sağlar.

### B. Auditor Katmanı (`src/core/auditor/`)
Her denetim kuralı bağımsız ve saf (pure) bir fonksiyon olarak tasarlanmıştır:
* **`marginChecker.ts`**: Sayfa kenar boşlukları (sol, sağ, üst, alt, cilt payı, üstbilgi/altbilgi mesafesi).
* **`typographyChecker.ts`**: Yazı tipi ailesi, punto boyutu, satır aralığı katsayısı, önce/sonra boşlukları ve paragraf hizalama/girinti kontrolleri.
* **`headingChecker.ts`**: Başlık seviyeleri (1-4), büyük/küçük harf durumu (uppercase, title_case), sayfa başı kesmeleri (`pageBreakBefore`).
* **`numberingChecker.ts`**: Ön sayfalar (Romen rakamı) ve ana metin (Arap rakamı) sayfa numarası yerleşimi ve başlangıç kontrolü.
* **`visualsChecker.ts`**: Tablo ve şekil başlık konumları (tablo üstte, şekil altta vb.), yazı boyutları ve kenarlıklar.
* **`bibliographyChecker.ts`**: Kaynakça asılı girinti (hanging indent) ve aralık denetimleri.
* **`scoreCalculator.ts`**: Hataların ciddiyet derecesine (critical, warning, info) göre 100 üzerinden ağırlıklı genel sağlık skoru hesaplar.

### C. Auto-Fixer Katmanı (`src/core/autofixer/`)
* **`docxAutoFixer.ts`**: Düzeltilmiş yeni bir Word belgesi üretmek için mevcut `.docx` zip arşivini açar; XML düğümlerini (`w:pPr`, `w:rPr`, `w:sectPr`, `w:pgMar`, vb.) hedeflenen enstitü kural parametrelerine göre güvenli bir şekilde günceller ve XMLSerializer ile yeniden paketler. Orijinal metin ve görsellere asla zarar vermez.

### D. Exporter Katmanı (`src/core/exporter/`)
* **`pdfReportExporter.ts`**: `jspdf` ve `jspdf-autotable` kullanarak profesyonel PDF denetim raporu çıktısı üretir.
* **`markdownReportExporter.ts`**: Raporu Markdown/HTML olarak dışa aktarır.
* **`docxSampleExporter.ts`**: Enstitü kurallarına tam uyumlu boş/örnek şablon `.docx` dosyaları üretir.

---

## 2. Durum Yönetimi (State Management)
* **Zustand (`src/store/useThesisStore.ts`)**:
  - `selectedInstitute`: Seçili enstitü kural nesnesi.
  - `analysisState`: Ayrıştırılan dosya bilgisi, algılanan parametreler ve metin içeriği.
  - `auditReport`: Denetim sonucunda üretilen skor ve kategorize edilmiş hatalar listesi.
  - `fixedDocxBlob`: Auto-fixer tarafından üretilen onarılmış belge blobu.
  - `activeStep`: Kullanıcı arayüzü akış adımı (upload -> analyzing -> report -> fix).

---

## 3. Backend ve Servis Tasarımı (`server/`)
* **`server/index.ts`**: Express sunucusu. Geliştirme ortamında Vite middleware mode ile tam SPA entegrasyonu; prodüksiyonda derlenmiş `dist` dosyalarını sunar.
* **`server/services/geminiService.ts`**: `@google/genai` resmi SDK'sı üzerinden Gemini modelini çağırarak tezin akademik üslup, özet kelime sayısı ve kaynakça tutarlılığını inceler.
* **`server/services/mailService.ts`**: Nodemailer ile denetim raporlarının öğrenci e-postasına gönderilmesini veya yeni enstitü kılavuzlarının sisteme katkı olarak iletilmesini sağlar.
