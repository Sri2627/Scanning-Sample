import { useCallback, useEffect, useRef, useState } from 'react';
import Dynamsoft from 'dwt';
import type { Device } from 'dwt/dist/types/WebTwain.Acquire';
import type { WebTwain } from 'dwt/dist/types/WebTwain';
import { environment } from '../environments/environment';
import styles from './SimpleScanner.module.css';

type BusyAction = 'initializing' | 'refreshing' | 'scanning' | null;

type PreviewPage = {
  pageNumber: number;
  url: string;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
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
  const [devices, setDevices] = useState<Device[]>([]);
  const [previewPages, setPreviewPages] = useState<PreviewPage[]>([]);
  const [selectedDevice, setSelectedDevice] = useState('');
  const [useAdf, setUseAdf] = useState(false);
  const [duplex, setDuplex] = useState(false);
  const [busy, setBusy] = useState<BusyAction>('initializing');
  const [status, setStatus] = useState('Initializing scanner…');

  useEffect(
    () => () => {
      previewPages.forEach((page) => URL.revokeObjectURL(page.url));
    },
    [previewPages],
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
      await dwt.AcquireImageAsync({
        IfShowUI: false,
        IfFeederEnabled: useAdf,
        IfDuplexEnabled: duplex,
        PixelType: Dynamsoft.DWT.EnumDWT_PixelType.TWPT_GRAY,
        Resolution: 200,
      });
      const pageCount = dwt.HowManyImagesInBuffer;
      if (pageCount === 0) {
        setPreviewPages([]);
        resultMessage = 'The scanner completed, but returned no pages.';
      } else {
        const nextPreviews: PreviewPage[] = [];
        try {
          for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
            const blob = await convertPageToJpeg(dwt, pageIndex);
            nextPreviews.push({
              pageNumber: pageIndex + 1,
              url: URL.createObjectURL(blob),
            });
          }
        } catch (error) {
          nextPreviews.forEach((page) => URL.revokeObjectURL(page.url));
          throw new Error(
            `Scanned ${pageCount} page${pageCount === 1 ? '' : 's'}, but preview conversion failed: ${getErrorMessage(error)}`,
          );
        }
        setPreviewPages(nextPreviews);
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

  return (
    <main className={styles.simpleScanner}>
      <h1>Document Scanner</h1>
      <p className={styles.scannerHelp}>
        Connect a scanner, choose it below, and scan directly in your browser.
      </p>

      <section className={styles.scannerControls} aria-label="Scanner controls">
        <label htmlFor="scanner-source">Scanner</label>
        <select
          id="scanner-source"
          value={selectedDevice}
          onChange={(event) => setSelectedDevice(event.target.value)}
          disabled={!devices.length || busy !== null}
        >
          {devices.length === 0 && <option value="">No scanners found</option>}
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
        >
          Refresh scanners
        </button>
      </section>

      <section className={styles.scannerOptions} aria-label="Scan options">
        <label>
          <input
            type="checkbox"
            checked={useAdf}
            onChange={(event) => setUseAdf(event.target.checked)}
            disabled={busy !== null}
          />
          Use document feeder
        </label>
        <label>
          <input
            type="checkbox"
            checked={duplex}
            onChange={(event) => setDuplex(event.target.checked)}
            disabled={busy !== null || !useAdf}
          />
          Scan both sides
        </label>
        <button
          className={styles.scanButton}
          type="button"
          onClick={() => void scan()}
          disabled={!devices.length || busy !== null}
        >
          {busy === 'scanning' ? 'Scanning…' : 'Scan'}
        </button>
      </section>

      <p className={styles.scannerStatus} role="status" aria-live="polite">
        {status}
      </p>

      <section className={styles.preview} aria-label="Scanned pages">
        <h2>Preview</h2>
        {previewPages.length === 0 ? (
          <p className={styles.previewEmpty}>Scanned pages will appear here.</p>
        ) : (
          <div className={styles.previewPages}>
            {previewPages.map((page) => (
              <figure className={styles.previewPage} key={page.pageNumber}>
                <img
                  className={styles.previewImage}
                  src={page.url}
                  alt={`Scanned page ${page.pageNumber}`}
                />
                <figcaption>Page {page.pageNumber}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      <div id="dwt-hidden-host" className={styles.dwtHost} aria-hidden="true" />

      <p className={styles.scannerNote}>
        Scanning requires the Dynamsoft local scanner service and a connected
        scanner. This page does not upload documents to a server.
      </p>
    </main>
  );
}
