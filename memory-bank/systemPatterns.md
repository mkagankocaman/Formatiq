# System Patterns: Formatiq

## Mimari Genel Bakış
Formatiq; istemci tarafında Web Worker destekli OpenXML ayrıştırma motoru, Zustand durum yönetimi, modüler denetim/onarım katmanları ve çift ortamda (Express.js / Vercel Serverless) çalışan arka uç servislerinden oluşan hibrit bir mimariye sahiptir.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   React 19 Frontend                                    │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐  │
│  │  Audit View  │ │ Library/Rules│ │ Docx Viewer  │ │  Simulator   │ │Contributions │  │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └──────┬───────┘  │
│         │                │                │                │                │          │
│  ┌──────▼────────────────▼────────────────▼────────────────▼────────────────▼───────┐  │
│  │                   Zustand Store (useThesisStore) + ThemeContext                  │  │
│  └──────────────────────────────────────┬───────────────────────────────────────────┘  │
│                                         │                                              │
│  ┌──────────────────────────────────────▼───────────────────────────────────────────┐  │
│  │                    Web Worker Katmanı (docxWorkerService / Comlink)              │  │
│  │  ┌────────────────────────────────────────────────────────────────────────────┐  │  │
│  │  │ docx.worker.ts (Arka Plan İş Parçacığı - Zero-Copy ArrayBuffer Transfer)   │  │  │
│  │  │  ┌─────────────────────────┐         ┌──────────────────────────────────┐  │  │  │
│  │  │  │   OpenXML Parser AST    │         │    docxAutoFixer (XML Rewriter)  │  │  │  │
│  │  │  └─────────────────────────┘         └──────────────────────────────────┘  │  │  │
│  │  └────────────────────────────────────────────────────────────────────────────┘  │  │
│  │  *(Worker desteklenmediğinde Main-Thread Fallback otomatik devreye girer)*        │  │
│  └──────────────────────────────────────┬───────────────────────────────────────────┘  │
│                                         │                                              │
│  ┌──────────────────────────────────────▼───────────────────────────────────────────┐  │
│  │                 Auditor Motoru (Saf Fonksiyonlar / Pure Engine)                   │  │
│  │  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────────┐  │  │
│  │  │ Margins    │ │ Typography │ │ Headings   │ │ Content    │ │ Visuals/Tables │  │  │
│  │  ├────────────┼────────────┼────────────┼────────────┼────────────────┤  │  │
│  │  │ Numbering  │ │ Biblio     │ │ Score Calc │ │ Exporters  │ │ (PDF/MD/DOCX)  │  │  │
│  │  └────────────┴────────────┴────────────┴────────────┴────────────────┘  │  │
│  └──────────────────────────────────────┬───────────────────────────────────────────┘  │
└─────────────────────────────────────────┼──────────────────────────────────────────────┘
                                          │ HTTP / API (JSON & Stream)
┌─────────────────────────────────────────▼──────────────────────────────────────────────┐
│                    Çift Arka Uç Dağıtımı (Dual Backend Deployment)                     │
│  ┌─────────────────────────────────────────┐  ┌─────────────────────────────────────┐  │
│  │      Express.js Sunucusu (server/)      │  │     Vercel Serverless (api/)        │  │
│  │  - Vite HMR Middleware (Geliştirme)     │  │  - /api/gemini/audit-thesis.ts      │  │
│  │  - Static Dist Servisi (Üretim)         │  │  - /api/contributions/submit.ts     │  │
│  │  - Gemini & Fallback & Mail Servisleri  │  │  - /api/health.ts                   │  │
│  └─────────────────────────────────────────┘  └─────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Çekirdek Motor (Core Engine) Mimarisi (`src/core/`)

Core katmanı sıfır React bağımlılığına sahip, tamamen saf TypeScript iş mantığından oluşur:

### A. Parser Katmanı (`src/core/parser/`)
* **`openXmlParser.ts`**: Word (.docx) dosyasını açar; `word/document.xml`, `word/styles.xml`, `word/numbering.xml` ve `word/settings.xml` dosyalarını AST ağacına dönüştürür.
* **`DocxZip.ts`**: JSZip ve fflate sarmalayıcısı; dosya sıkıştırma ve arşiv okuma işlemlerini yönetir.
* **`styleResolver.ts`**: Word belgelerindeki stil hiyerarşisini ve kalıtımını (`w:basedOn`) çözümler; doğrudan formatlama ile stil formatlamasını birleştirir.
* **`sectionTokenizer.ts`**: Belgeyi kapak, ön sayfalar (önsöz, özet, içindekiler), ana bölümler ve kaynakça olarak mantıksal bölümlere ayırır.
* **`units.ts`**: OpenXML birimleri (twips, dxa, pt, eighths of pt, mm, cm) arasında çift yönlü kesin dönüşüm sağlar.
* **`xmlParserShim.ts`**: Web Worker ortamında yerleşik `DOMParser` bulunmadığı durumlarda `@xmldom/xmldom` üzerinden uyumluluk sağlar.

### B. Auditor Katmanı (`src/core/auditor/`)
Her denetim kuralı saf (pure) bir fonksiyon olarak tasarlanmış olup `AuditIssue[]` listesi döner:
* **`marginChecker.ts`**: Sayfa kenar boşlukları (sol, sağ, üst, alt, cilt payı, üstbilgi/altbilgi).
* **`typographyChecker.ts`**: Yazı tipi ailesi, punto boyutu, satır aralığı katsayısı, önce/sonra boşlukları ve girintiler.
* **`headingChecker.ts`**: Başlık seviyeleri (1-4), büyük/küçük harf durumu, sayfa başı kesmeleri (`pageBreakBefore`).
* **`contentChecker.ts`**: Tez kelime sınırları, Türkçe/İngilizce özet kelime sayıları ve anahtar kelime adet kısıtlamaları.
* **`numberingChecker.ts`**: Ön sayfalar (Romen rakamı) ve ana metin (Arap rakamı) sayfa numarası yerleşimi ve başlangıç kontrolü.
* **`visualsChecker.ts`**: Tablo ve şekil başlık konumları (tablo üstte, şekil altta), yazı boyutları ve kenarlıklar.
* **`bibliographyChecker.ts`**: Kaynakça asılı girinti (hanging indent) ve aralık denetimleri.
* **`scoreCalculator.ts`**: Ciddiyet derecesine (critical, warning, info) göre 100 üzerinden ağırlıklı genel sağlık skoru hesaplar.

### C. Auto-Fixer Katmanı (`src/core/autofixer/`)
* **`docxAutoFixer.ts`**: Belgeyi sıfırdan oluşturmak yerine orijinal `.docx` zip arşivindeki XML düğümlerini (`w:pPr`, `w:rPr`, `w:sectPr`, `w:pgMar` vb.) güvenli bir şekilde günceller ve XMLSerializer ile yeniden paketler. Orijinal metin, tablo ve grafik bütünlüğünü korur.
* **`xmlHelpers.ts`**: XML düğüm sorgulama, öznitelik güncelleme ve düğüm oluşturma yardımcı fonksiyonları.

### D. Exporter Katmanı (`src/core/exporter/`)
* **`pdfReportExporter.ts`**: `jspdf` ve `jspdf-autotable` kullanarak profesyonel PDF denetim raporu çıktısı üretir.
* **`markdownReportExporter.ts`**: Raporu Markdown formatında dışa aktarır.
* **`docxSampleExporter.ts`**: Enstitü kurallarına tam uyumlu boş/örnek şablon `.docx` dosyaları üretir.

---

## 2. Web Worker ve Eşzamanlı Olmayan İşleme Mimarisi
* **`src/workers/docx.worker.ts`**: Comlink kütüphanesi aracılığıyla `parseDocx` ve `autoFixDocx` metotlarını dışa aktarır.
* **`src/services/docxWorkerService.ts`**: Singleton servis deseni. Tarayıcının Worker desteğini kontrol eder:
  - Destek varsa: `Comlink.transfer()` ile sıfır kopya `ArrayBuffer` transferi yaparak arka planda çalıştırır (UI asla donmaz).
  - Destek yoksa veya Worker hatası alınırsa: Şeffaf biçimde ana iş parçacığı (main thread) motoruna geri düşer (graceful fallback).

---

## 3. Özellik Tabanlı Modüler Mimari (`src/features/`)
Her özellik kendi görünümünü, alt bileşenlerini ve dışa aktarım noktasını (`index.ts`) barındırır:
* **`audit/`**: Denetim ana görünümü (`ThesisAuditView`), puan kartı (`AuditHeroBanner`), sorun listesi (`AuditIssuesList`), filtreleme, manuel ezme formu (`ParameterOverrides`), metrik karşılaştırma paneli (`MetricsComparison`).
* **`library/`**: Üniversite/enstitü kuralları kataloğu (`InstituteGuideLibrary`), seçim modalı (`InstituteSelectorModal`), detaylı teknik özellik paneli (`InstituteSpecsPanel`).
* **`viewer/`**: Word belgesini tarayıcıda sayfa sayfa görüntüleyen `DocxDocumentViewer` (`docx-preview` entegrasyonu). Orijinal ve düzeltilmiş sürümler arasında anlık geçiş imkanı sunar.
* **`simulator/`**: Sayfa kenar boşluklarını kağıt üzerinde interaktif gösteren `PageLayoutSimulator` ve `SimulatedPaper`.
* **`samples/`**: Sistemin denenmesini sağlayan hazır yüksek lisans/doktora şablon galerisi (`SampleThesesView`).
* **`contributions/`**: Kullanıcıların eksik üniversite kılavuzlarını önerebilmesini sağlayan `CommunityContributionModal` ve form yönetimi.
* **`legal/`**: KVKK, Gizlilik, Kullanım Şartları ve Sorumluluk Reddi belgelerini gösteren modal (`LegalModal`).

---

## 4. Durum ve Tema Yönetimi (State & Context)
* **Zustand (`src/store/useThesisStore.ts`)**:
  - Dosya ve yükleme durumu (`docxSource`, `fileName`, `fileDetails`, `isUploading`).
  - Ayrıştırma ve analiz sonuçları (`analysisState`, `auditReport`).
  - Manuel parametre ezme durumları (`fontFamily`, `fontSizePt`, `lineSpacing`, marjlar).
  - Otomatik onarım durumu (`isFixing`, `fixedDocxBlob`, `appliedFixes`).
  - Gemini AI analiz durumu (`aiLoading`, `aiResult`, `aiError`).
* **Tema (`src/context/ThemeContext.tsx`)**:
  - `light`, `dark` ve `system` tema seçenekleri.
  - Modern tarayıcılarda `document.startViewTransition` ile dairesel/akıcı tema geçiş animasyonu.
  - `localStorage` ve `prefers-color-scheme` senkronizasyonu.

---

## 5. Çift Arka Uç ve Dağıtım Tasarımı
* **Express Sunucusu (`server/`)**:
  - `server/index.ts`: Dev ortamında Vite HMR middleware; prodüksiyonda derlenmiş `dist` dosyalarını sunar.
  - JSON gövde sınırı: 50MB (`express.json({ limit: '50mb' })`).
  - `geminiService.ts`: `@google/genai` resmi SDK'sı üzerinden Gemini API çağrısı.
  - `fallbackAuditService.ts`: Yapay zeka servisinin erişilemediği durumlarda deterministik heuristik analiz sağlayan yedek katman.
  - `mailService.ts`: Nodemailer ile topluluk katkılarını ve denetim raporlarını e-posta ile iletir.
* **Vercel Serverless Katmanı (`api/`)**:
  - Vercel üzerinde sunucusuz (serverless) dağıtımı desteklemek için Express uç noktalarının fonksiyonel eşdeğerleri (`/api/gemini/audit-thesis`, `/api/contributions/submit`, `/api/health`).

---

## 6. Kural Kütüphanesi ve Hata Toleranslı Ayrıştırma (`src/data/rules/`)
* Üniversite kılavuzları JSON formatında saklanır (`gazi_ebe.json`, `selcuk_sbe.json`, `istanbul_sbe.json`, `marmara_sbe.json`, `ankara_sbe.json`).
* Vite'ın `?raw` import özelliğiyle metin olarak yüklenir ve `jsonRepair.ts` (`parseResilientJson`) ile güvenle ayrıştırılır; JSON format bozuklukları derleme ve çalışma zamanı çökmelerine yol açmaz.
