import React, { useEffect, useRef, useState } from 'react';
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Download, Loader2, Sparkles, ZoomIn, ZoomOut, RotateCcw, AlertTriangle, FileText } from 'lucide-react';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasViewerProps {
  dataUrl: string;
  fileName?: string;
  isDark: boolean;
  t: (sq: string, en: string, el?: string) => string;
  onDownload?: () => void;
  onAnalyzeWithAi?: () => void;
}

function decodePdfSourceToBytes(src: string): Uint8Array | null {
  if (!src || typeof src !== 'string') return null;
  if (!src.startsWith('data:')) return null;
  const commaIdx = src.indexOf(',');
  if (commaIdx === -1) return null;
  const header = src.slice(0, commaIdx);
  const body = src.slice(commaIdx + 1).trim();
  if (/;base64/i.test(header)) {
    const cleanB64 = body.replace(/\s+/g, '');
    const binStr = atob(cleanB64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes;
  }
  const decoded = decodeURIComponent(body);
  const bytes = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i++) {
    bytes[i] = decoded.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export const PdfCanvasViewer: React.FC<PdfCanvasViewerProps> = ({
  dataUrl,
  fileName,
  isDark,
  t,
  onDownload,
  onAnalyzeWithAi,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [containerWidth, setContainerWidth] = useState<number>(720);

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        const w = containerRef.current.clientWidth;
        if (w > 120) setContainerWidth(w);
      }
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let activeTask: ReturnType<typeof getDocument> | null = null;
    let loadedDoc: PDFDocumentProxy | null = null;

    const load = async () => {
      setIsLoading(true);
      setErrorMsg('');
      setNumPages(0);
      setPdfDoc(null);

      try {
        let docSource: { data: Uint8Array } | { url: string };
        const bytes = decodePdfSourceToBytes(dataUrl);
        if (bytes) {
          docSource = { data: bytes };
        } else if (dataUrl.startsWith('blob:') || dataUrl.startsWith('http://') || dataUrl.startsWith('https://')) {
          const resp = await fetch(dataUrl);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const buf = await resp.arrayBuffer();
          docSource = { data: new Uint8Array(buf) };
        } else {
          throw new Error('Unsupported PDF source');
        }

        activeTask = getDocument(docSource);
        const doc = await activeTask.promise;
        const destroyDoc = async (target: PDFDocumentProxy | null) => {
          if (!target) return;
          const d = target as unknown as { destroy?: () => Promise<void>; cleanup?: () => Promise<void> };
          try {
            if (typeof d.destroy === 'function') await d.destroy();
            else if (typeof d.cleanup === 'function') await d.cleanup();
          } catch {}
        };
        if (cancelled) {
          await destroyDoc(doc);
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages || 1);
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(err?.message || t('Nuk u arrit të hapet arkiva PDF.', 'Could not render PDF document.', 'Αδυναμία εμφάνισης PDF.'));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
      try {
        activeTask?.destroy();
      } catch {}
      if (loadedDoc) {
        const d = loadedDoc as unknown as { destroy?: () => Promise<void>; cleanup?: () => Promise<void> };
        if (typeof d.destroy === 'function') void d.destroy().catch(() => {});
        else if (typeof d.cleanup === 'function') void d.cleanup().catch(() => {});
      }
    };
  }, [dataUrl]);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Sub-toolbar for Zoom, Page Count & AI Analysis */}
      <div
        className={`px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 ${
          isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-200' : 'bg-zinc-100 border-zinc-200 text-zinc-800'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-bold">
          <FileText className="w-3.5 h-3.5 text-rose-500 shrink-0" />
          <span>
            {numPages > 0
              ? `${t('Faqe', 'Pages', 'Σελίδες')}: ${numPages}`
              : isLoading
                ? t('Po hapet PDF...', 'Opening PDF...', 'Άνοιγμα PDF...')
                : t('Pamje PDF', 'PDF Preview')}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onAnalyzeWithAi && (
            <button
              type="button"
              onClick={onAnalyzeWithAi}
              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm transition-colors"
              title={t('Skano dhe analizo këtë PDF me AI Assistant', 'Scan & analyze this PDF with AI Assistant')}
            >
              <Sparkles className="w-3 h-3" />
              <span>{t('Analizo me AI', 'Analyze with AI')}</span>
            </button>
          )}
          <div className={`flex items-center rounded-lg border overflow-hidden ${isDark ? 'border-zinc-700 bg-zinc-950' : 'border-zinc-300 bg-white'}`}>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
              className={`px-2 py-1 text-xs font-bold transition-colors ${isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'}`}
              title={t('Zvogëlo', 'Zoom Out')}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono font-bold select-none">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
              className={`px-2 py-1 text-xs font-bold transition-colors ${isDark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'}`}
              title={t('Zmadho', 'Zoom In')}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            {zoom !== 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                className={`px-2 py-1 text-xs font-bold border-l transition-colors ${isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-zinc-300 hover:bg-zinc-100'}`}
                title={t('Rivendos 100%', 'Reset 100%')}
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Canvas Pages Area */}
      <div
        ref={containerRef}
        className={`flex-1 overflow-auto p-3 sm:p-5 flex flex-col items-center gap-4 ${
          isDark ? 'bg-zinc-950/90' : 'bg-zinc-200/80'
        }`}
      >
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-zinc-400">
            <Loader2 className="w-8 h-8 animate-spin text-rose-500" />
            <span className="text-xs font-semibold">
              {t(`Po ngarkohet "${fileName || 'dokument.pdf'}"...`, `Rendering "${fileName || 'document.pdf'}"...`)}
            </span>
          </div>
        )}

        {!isLoading && errorMsg && (
          <div className={`max-w-md w-full my-auto p-5 rounded-2xl border text-center flex flex-col items-center gap-3 ${isDark ? 'bg-zinc-900 border-zinc-700 text-zinc-200' : 'bg-white border-zinc-300 text-zinc-800'}`}>
            <AlertTriangle className="w-8 h-8 text-amber-500" />
            <div className="text-sm font-bold">{t('Parapamja direkte e PDF-së hasi një problem', 'Direct PDF preview encountered an issue')}</div>
            <p className="text-xs opacity-75 break-words">{errorMsg}</p>
            {onDownload && (
              <button
                type="button"
                onClick={onDownload}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> {t('Shkarko PDF-në', 'Download PDF')}
              </button>
            )}
          </div>
        )}

        {!isLoading && !errorMsg && pdfDoc &&
          Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
            <PdfPageCanvas
              key={`${pageNum}-${zoom}-${containerWidth}`}
              pdfDoc={pdfDoc}
              pageNumber={pageNum}
              totalPages={numPages}
              targetWidth={Math.max(240, (containerWidth - 36) * zoom)}
              isDark={isDark}
              t={t}
            />
          ))}
      </div>
    </div>
  );
};

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  totalPages: number;
  targetWidth: number;
  isDark: boolean;
  t: (sq: string, en: string, el?: string) => string;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  totalPages,
  targetWidth,
  isDark,
  t,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let renderTask: any = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.max(0.4, Math.min(3.5, targetWidth / (baseViewport.width || 600)));
        const viewport = page.getViewport({ scale });
        const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
        if (!cancelled) setRendered(true);
      } catch {
        // Ignore cancelled render errors during rapid zoom/unmount
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {}
    };
  }, [pdfDoc, pageNumber, targetWidth]);

  return (
    <div className="flex flex-col items-center gap-1.5 shrink-0">
      <div className={`rounded-xl overflow-hidden shadow-lg border bg-white ${isDark ? 'border-zinc-700' : 'border-zinc-300'}`}>
        <canvas ref={canvasRef} className="block max-w-none" />
      </div>
      {totalPages > 1 && (
        <span className={`text-[10px] font-mono ${rendered ? 'opacity-70' : 'opacity-40'}`}>
          {t('Faqja', 'Page', 'Σελίδα')} {pageNumber} / {totalPages}
        </span>
      )}
    </div>
  );
};
