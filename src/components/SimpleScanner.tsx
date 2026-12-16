import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import Dynamsoft from 'dwt';
import type { Device } from 'dwt/dist/types/WebTwain.Acquire';
import type { WebTwain } from 'dwt/dist/types/WebTwain';
import { environment } from '../environments/environment';
import styles from './SimpleScanner.module.css';

type BusyAction = 'initializing' | 'refreshing' | 'scanning' | null;
type ColorMode = 'bw' | 'gray' | 'color';
type DocumentKind = 'image' | 'pdf' | 'scan';

type PreviewPage = {
  pageNumber: number;
  url: string;
  blob: Blob;
};

type DocumentItem = {
  id: string;
  name: string;
  size: number;
  kind: DocumentKind;
  pages: PreviewPage[];
  fileUrl?: string;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function convertPageToJpeg(dwt: WebTwain, pageIndex: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    dwt.ConvertToBlob(
      [pageIndex],
      Dynamsoft.DWT.EnumDWT_ImageType.IT_JPG,
      (blob) => resolve(blob),
      (errorCode, errorString) =>
        reject(new Error(`DWT ${errorCode}: ${errorString}`)),
    );
  });
}

export default function SimpleScanner() {
  const dwtRef = useRef<WebTwain | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [previewPages, setPreviewPages] = useState<PreviewPage[]>([]);
  const [selectedDevice, setSelectedDevice] = useState('');
  const [selectedPreviewIndex, setSelectedPreviewIndex] = useState(0);
  const [selectedDocumentId, setSelectedDocumentId] = useState('');
  const [documentPageIndex, setDocumentPageIndex] = useState(0);
  const [isScanOpen, setIsScanOpen] = useState(false);
  const [useAdf, setUseAdf] = useState(false);
  const [duplex, setDuplex] = useState(false);
  const [colorMode, setColorMode] = useState<ColorMode>('color');
  const [resolution, setResolution] = useState(300);
  const [paperSize, setPaperSize] = useState('auto');
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState<BusyAction>('initializing');
  const [status, setStatus] = useState('Initializing scanner…');

  const createObjectUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    objectUrlsRef.current.push(url);
    return url;
  };

  useEffect(
    () => () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );

  const refreshScanners = useCallback(async (instance?: WebTwain) => {
    const dwt = instance ?? dwtRef.current;
    if (!dwt) return;

    setBusy('refreshing');
    setStatus('Searching for scanners…');
    try {
      const foundDevices = await dwt.GetDevicesAsync(undefined, true);
      setDevices(foundDevices);
      setSelectedDevice(foundDevices.length ? '0' : '');
      setStatus(
        foundDevices.length
          ? `${foundDevices.length} scanner${foundDevices.length === 1 ? '' : 's'} found.`
          : 'No scanners found. Check the scanner service and device connection, then refresh.',
      );
    } catch (error) {
      setDevices([]);
      setSelectedDevice('');
      setStatus(`Could not find scanners: ${getErrorMessage(error)}`);
    } finally {
      setBusy(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const appPath =
      window.location.pathname
        .replace(/\/index\.html?$/i, '')
        .replace(/\/+$/, '') + '/';
    const resourceUrl = new URL(
      `${environment.Dynamsoft.resourcesPath.replace(/\/+$/, '')}/`,
      `${window.location.origin}${appPath}`,
    ).toString();

    Dynamsoft.DWT.ResourcesPath = resourceUrl;
    Dynamsoft.DWT.ProductKey =
      process.env.NEXT_PUBLIC_DWT_PRODUCT_KEY ||
      environment.Dynamsoft.dwtProductKey;
    Dynamsoft.DWT.ServiceInstallerLocation =
      environment.Dynamsoft.serviceInstallerLocation;

    Dynamsoft.DWT.CreateDWTObjectEx(
      { WebTwainId: 'dwt-hidden-host' },
      (instance) => {
        if (!mounted) {
          instance.dispose();
          return;
        }
        dwtRef.current = instance;
        void refreshScanners(instance);
      },
      (error) => {
        if (mounted) {
          setBusy(null);
          setStatus(`Scanner initialization failed: ${error.message}`);
        }
      },
    );

    return () => {
      mounted = false;
      dwtRef.current?.dispose();
      dwtRef.current = null;
    };
  }, [refreshScanners]);

  const scan = async () => {
    const dwt = dwtRef.current;
    const device = devices[Number(selectedDevice)];
    if (!dwt || !device) {
      setStatus('Select a scanner before scanning.');
      return;
    }

    setBusy('scanning');
    setStatus('Scanning…');
    let sourceSelected = false;
    let resultMessage = 'Scan complete.';
    try {
      await dwt.SelectDeviceAsync(device);
      sourceSelected = true;

      const pixelType = {
        bw: Dynamsoft.DWT.EnumDWT_PixelType.TWPT_BW,
        gray: Dynamsoft.DWT.EnumDWT_PixelType.TWPT_GRAY,
        color: Dynamsoft.DWT.EnumDWT_PixelType.TWPT_RGB,
      }[colorMode];
      const pageSize =
        paperSize === 'a4'
          ? Dynamsoft.DWT.EnumDWT_CapSupportedSizes.TWSS_A4
          : paperSize === 'letter'
            ? Dynamsoft.DWT.EnumDWT_CapSupportedSizes.TWSS_USLETTER
            : paperSize === 'legal'
              ? Dynamsoft.DWT.EnumDWT_CapSupportedSizes.TWSS_USLEGAL
              : undefined;

      await dwt.AcquireImageAsync({
        IfShowUI: false,
        IfFeederEnabled: useAdf,
        IfDuplexEnabled: duplex,
        PixelType: pixelType,
        Resolution: resolution,
        PageSize: pageSize,
      });

      const pageCount = dwt.HowManyImagesInBuffer;
      if (pageCount === 0) {
        setPreviewPages([]);
        setSelectedPreviewIndex(0);
        resultMessage = 'The scanner completed, but returned no pages.';
      } else {
        const nextPreviews: PreviewPage[] = [];
        try {
          for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
            const blob = await convertPageToJpeg(dwt, pageIndex);
            nextPreviews.push({
              pageNumber: pageIndex + 1,
              url: createObjectUrl(blob),
              blob,
            });
          }
        } catch (error) {
          nextPreviews.forEach((page) => URL.revokeObjectURL(page.url));
          throw new Error(
            `Scanned ${pageCount} page${pageCount === 1 ? '' : 's'}, but preview conversion failed: ${getErrorMessage(error)}`,
          );
        }
        setPreviewPages(nextPreviews);
        setSelectedPreviewIndex(pageCount - 1);
        setRotation(0);
        setZoom(1);
        resultMessage = `${pageCount} page${pageCount === 1 ? '' : 's'} scanned.`;
      }
    } catch (error) {
      resultMessage = `Scan failed: ${getErrorMessage(error)}`;
    } finally {
      if (sourceSelected) {
        try {
          await dwt.CloseSourceAsync();
          dwt.CloseWorkingProcess();
        } catch (error) {
          resultMessage = `Could not close the scanner: ${getErrorMessage(error)}`;
        }
      }
      setStatus(resultMessage);
      setBusy(null);
    }
  };

  const handleUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    const newDocuments: DocumentItem[] = [];

    files.forEach((file) => {
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (isPdf) {
        newDocuments.push({
          id: `${Date.now()}-${Math.random()}`,
          name: file.name,
          size: file.size,
          kind: 'pdf',
          pages: [],
          fileUrl: createObjectUrl(file),
        });
      } else if (file.type.startsWith('image/')) {
        const url = createObjectUrl(file);
        newDocuments.push({
          id: `${Date.now()}-${Math.random()}`,
          name: file.name,
          size: file.size,
          kind: 'image',
          pages: [{ pageNumber: 1, url, blob: file }],
        });
      }
    });

    if (newDocuments.length) {
      const nextDocuments = [...documents, ...newDocuments];
      setDocuments(nextDocuments);
      setSelectedDocumentId(newDocuments[newDocuments.length - 1].id);
      setDocumentPageIndex(0);
      setStatus(`${newDocuments.length} file${newDocuments.length === 1 ? '' : 's'} added.`);
    } else {
      setStatus('Choose an image or PDF file to upload.');
    }
    event.currentTarget.value = '';
  };

  const attachScannedPages = () => {
    if (!previewPages.length) return;
    const document: DocumentItem = {
      id: `${Date.now()}-${Math.random()}`,
      name: `Scanned document ${documents.length + 1}`,
      size: previewPages.reduce((total, page) => total + page.blob.size, 0),
      kind: 'scan',
      pages: previewPages,
    };
    setDocuments([...documents, document]);
    setSelectedDocumentId(document.id);
    setDocumentPageIndex(0);
    dwtRef.current?.RemoveAllImages();
    setPreviewPages([]);
    setSelectedPreviewIndex(0);
    setIsScanOpen(false);
    setStatus('Scanned pages attached.');
  };

  const deletePreviewPage = () => {
    const dwt = dwtRef.current;
    if (!dwt || !previewPages.length) return;
    if (!dwt.RemoveImage(selectedPreviewIndex)) {
      setStatus('Could not remove the selected page.');
      return;
    }
    const remaining = previewPages
      .filter((_, index) => index !== selectedPreviewIndex)
      .map((page, index) => ({ ...page, pageNumber: index + 1 }));
    setPreviewPages(remaining);
    setSelectedPreviewIndex(Math.max(0, Math.min(selectedPreviewIndex, remaining.length - 1)));
    setRotation(0);
    setStatus('Page removed.');
  };

  const activeDocument = documents.find(
    (document) => document.id === selectedDocumentId,
  );
  const activeDocumentPage = activeDocument?.pages[documentPageIndex];
  const selectedPreview = previewPages[selectedPreviewIndex];

  return (
    <div className={styles.app}>
      <header className={styles.appHeader}>
        <div className={styles.appTitle}>Documents</div>
        <div className={styles.stepChoice} aria-label="Workflow mode">
          <label>
            <input type="radio" name="workflow" value="one-step" defaultChecked />
            1-Step
          </label>
          <label>
            <input type="radio" name="workflow" value="two-step" />
            2-Step
          </label>
        </div>
        <span className={styles.headerStatus}>{status}</span>
      </header>

      <main className={styles.workspace}>
        <aside className={styles.documentList}>
          <div className={styles.documentListHeader}>
            <h1>
              Documents <span>{documents.length}</span>
            </h1>
            <label className={styles.textAction}>
              Upload
              <input
                type="file"
                accept="image/*,application/pdf"
                multiple
                onChange={handleUpload}
              />
            </label>
            <button
              className={styles.textAction}
              type="button"
              onClick={() => setIsScanOpen(true)}
            >
              Scan
            </button>
          </div>
          <div className={styles.documentRows}>
            {documents.map((document) => (
              <button
                className={`${styles.documentRow} ${document.id === selectedDocumentId ? styles.documentRowSelected : ''}`}
                key={document.id}
                onClick={() => {
                  setSelectedDocumentId(document.id);
                  setDocumentPageIndex(0);
                }}
                type="button"
              >
                <span className={styles.documentCheck} />
                <span className={styles.documentIcon} aria-hidden="true">
                  {document.kind === 'pdf' ? 'PDF' : '▧'}
                </span>
                <span className={styles.documentRowText}>
                  <strong>{document.name}</strong>
                  <small>{formatFileSize(document.size)}</small>
                  {document.kind === 'scan' && <em>Attached</em>}
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className={styles.documentViewer} aria-label="Document preview">
          <div className={styles.documentName}>
            {activeDocument?.name ?? 'Select a document to preview'}
          </div>
          {activeDocument?.kind === 'pdf' && activeDocument.fileUrl ? (
            <iframe
              className={styles.pdfFrame}
              src={activeDocument.fileUrl}
              title={activeDocument.name}
            />
          ) : (
            <>
              <div className={styles.documentToolbar}>
                <button
                  type="button"
                  disabled={!activeDocumentPage || documentPageIndex === 0}
                  onClick={() => setDocumentPageIndex((index) => index - 1)}
                  aria-label="Previous page"
                >
                  ‹
                </button>
                <span>
                  {activeDocumentPage
                    ? `Page ${documentPageIndex + 1} of ${activeDocument?.pages.length}`
                    : 'No pages'}
                </span>
                <button
                  type="button"
                  disabled={
                    !activeDocument ||
                    documentPageIndex >= activeDocument.pages.length - 1
                  }
                  onClick={() => setDocumentPageIndex((index) => index + 1)}
                  aria-label="Next page"
                >
                  ›
                </button>
              </div>
              <div className={styles.documentCanvas}>
                {activeDocumentPage ? (
                  <img src={activeDocumentPage.url} alt={activeDocument?.name} />
                ) : (
                  <p>Scan or upload a document to see it here.</p>
                )}
              </div>
              <div className={styles.documentDetails}>
                <h2>Document Details</h2>
                <p>
                  File Name: <strong>{activeDocument?.name ?? '—'}</strong>
                </p>
                <p>
                  File Size:{' '}
                  <strong>
                    {activeDocument ? formatFileSize(activeDocument.size) : '—'}
                  </strong>
                </p>
              </div>
            </>
          )}
        </section>
      </main>

      {isScanOpen && (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsScanOpen(false);
          }}
        >
          <section
            className={styles.scanDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="scan-dialog-title"
          >
            <header className={styles.dialogHeader}>
              <h2 id="scan-dialog-title">Scan Documents</h2>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setIsScanOpen(false)}
                aria-label="Close scan dialog"
              >
                ×
              </button>
            </header>

            <div className={styles.dialogBody}>
              <aside className={styles.scanSettings}>
                <label className={styles.fieldLabel} htmlFor="scanner-source">
                  Scanner
                </label>
                <div className={styles.sourceField}>
                  <select
                    id="scanner-source"
                    value={selectedDevice}
                    onChange={(event) => setSelectedDevice(event.target.value)}
                    disabled={!devices.length || busy !== null}
                  >
                    {devices.length === 0 && (
                      <option value="">No scanners found</option>
                    )}
                    {devices.map((device, index) => (
                      <option key={`${device.name}-${index}`} value={String(index)}>
                        {device.displayName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void refreshScanners()}
                    disabled={busy !== null}
                    aria-label="Refresh scanners"
                  >
                    ↻
                  </button>
                </div>

                <h3>Scan Settings</h3>
                <label className={styles.selectField}>
                  <span>Color Mode</span>
                  <select
                    value={colorMode}
                    onChange={(event) =>
                      setColorMode(event.target.value as ColorMode)
                    }
                    disabled={busy !== null}
                  >
                    <option value="color">Color</option>
                    <option value="gray">Grayscale</option>
                    <option value="bw">Black &amp; White</option>
                  </select>
                </label>
                <label className={styles.selectField}>
                  <span>Resolution (DPI)</span>
                  <select
                    value={resolution}
                    onChange={(event) => setResolution(Number(event.target.value))}
                    disabled={busy !== null}
                  >
                    <option value={100}>100 DPI</option>
                    <option value={150}>150 DPI</option>
                    <option value={200}>200 DPI</option>
                    <option value={300}>300 DPI</option>
                  </select>
                </label>
                <label className={styles.selectField}>
                  <span>Paper Size</span>
                  <select
                    value={paperSize}
                    onChange={(event) => setPaperSize(event.target.value)}
                    disabled={busy !== null}
                  >
                    <option value="auto">Auto Detect</option>
                    <option value="a4">A4</option>
                    <option value="letter">US Letter</option>
                    <option value="legal">US Legal</option>
                  </select>
                </label>
                <label className={styles.checkField}>
                  <input
                    type="checkbox"
                    checked={useAdf}
                    onChange={(event) => setUseAdf(event.target.checked)}
                    disabled={busy !== null}
                  />
                  Use document feeder
                </label>
                <label className={styles.checkField}>
                  <input
                    type="checkbox"
                    checked={duplex}
                    onChange={(event) => setDuplex(event.target.checked)}
                    disabled={busy !== null || !useAdf}
                  />
                  Duplex (scan both sides)
                </label>
                <button
                  className={styles.primaryButton}
                  type="button"
                  onClick={() => void scan()}
                  disabled={!devices.length || busy !== null}
                >
                  ▣ &nbsp;{busy === 'scanning' ? 'Scanning…' : 'Scan'}
                </button>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={() => void scan()}
                  disabled={!previewPages.length || busy !== null}
                >
                  + &nbsp;Scan More Pages
                </button>
              </aside>

              <aside className={styles.pageSidebar}>
                <h3>Pages ({previewPages.length})</h3>
                {previewPages.length === 0 ? (
                  <p className={styles.noPages}>No pages scanned yet</p>
                ) : (
                  <div className={styles.pageThumbnails}>
                    {previewPages.map((page, index) => (
                      <button
                        key={`${page.pageNumber}-${index}`}
                        className={`${styles.pageThumbnail} ${selectedPreviewIndex === index ? styles.pageThumbnailSelected : ''}`}
                        type="button"
                        onClick={() => {
                          setSelectedPreviewIndex(index);
                          setRotation(0);
                          setZoom(1);
                        }}
                      >
                        <img src={page.url} alt="" />
                        <span>Page {page.pageNumber}</span>
                      </button>
                    ))}
                  </div>
                )}
              </aside>

              <section className={styles.scanPreview} aria-label="Scan preview">
                <div className={styles.previewToolbar}>
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={!previewPages.length || selectedPreviewIndex === 0}
                    onClick={() => {
                      setSelectedPreviewIndex((index) => Math.max(0, index - 1));
                      setRotation(0);
                    }}
                  >
                    ‹
                  </button>
                  <span>
                    {selectedPreview
                      ? `Page ${selectedPreviewIndex + 1} of ${previewPages.length}`
                      : 'No pages'}
                  </span>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={
                      !previewPages.length ||
                      selectedPreviewIndex >= previewPages.length - 1
                    }
                    onClick={() => {
                      setSelectedPreviewIndex((index) =>
                        Math.min(previewPages.length - 1, index + 1),
                      );
                      setRotation(0);
                    }}
                  >
                    ›
                  </button>
                  <span className={styles.toolbarSpacer} />
                  <button
                    type="button"
                    disabled={!selectedPreview || busy !== null}
                    onClick={() => setRotation((angle) => (angle + 90) % 360)}
                  >
                    ↻ Rotate
                  </button>
                  <button
                    type="button"
                    disabled={!selectedPreview || busy !== null}
                    onClick={deletePreviewPage}
                  >
                    ▣ Delete
                  </button>
                  <button
                    type="button"
                    disabled={!selectedPreview}
                    onClick={() => setZoom(1)}
                  >
                    ⛶ Fit to Page
                  </button>
                </div>
                <div className={styles.previewCanvas}>
                  {selectedPreview ? (
                    <img
                      src={selectedPreview.url}
                      alt={`Scanned page ${selectedPreview.pageNumber}`}
                      style={{
                        transform: `rotate(${rotation}deg) scale(${zoom})`,
                      }}
                    />
                  ) : (
                    <p>Scan or upload a document to see it here.</p>
                  )}
                </div>
              </section>
            </div>

            <footer className={styles.dialogFooter}>
              <p role="status" aria-live="polite">
                {previewPages.length
                  ? `${previewPages.length} page${previewPages.length === 1 ? '' : 's'} scanned`
                  : status}
              </p>
              <div>
                <button
                  className={styles.cancelButton}
                  type="button"
                  onClick={() => setIsScanOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className={styles.attachButton}
                  type="button"
                  onClick={attachScannedPages}
                  disabled={!previewPages.length || busy !== null}
                >
                  Attach Documents
                </button>
              </div>
            </footer>
          </section>
        </div>
      )}

      <div id="dwt-hidden-host" className={styles.dwtHost} aria-hidden="true" />
    </div>
  );
}
