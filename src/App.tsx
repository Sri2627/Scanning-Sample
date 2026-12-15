import { useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import { scanPages } from "./scanner";

type DocumentPage = {
  id: number;
  file: File;
  previewUrl: string;
  kind: "image" | "pdf";
};

const supportedImageTypes = new Set(["image/jpeg", "image/png"]);

function App() {
  const [pages, setPages] = useState<DocumentPage[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const idRef = useRef(0);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  useEffect(
    () => () => {
      pagesRef.current.forEach((page) => URL.revokeObjectURL(page.previewUrl));
    },
    [],
  );

  function addFiles(files: FileList | File[]) {
    const accepted: DocumentPage[] = [];
    const rejected: string[] = [];

    Array.from(files).forEach((file) => {
      const extension = file.name.toLowerCase().split(".").pop();
      const isPdf = file.type === "application/pdf" || extension === "pdf";
      const isSupportedImage =
        supportedImageTypes.has(file.type) || extension === "jpg" || extension === "jpeg" || extension === "png";
      if (!isPdf && !isSupportedImage) {
        rejected.push(file.name);
        return;
      }

      accepted.push({
        id: idRef.current++,
        file,
        previewUrl: URL.createObjectURL(file),
        kind: isPdf ? "pdf" : "image",
      });
    });

    if (accepted.length > 0) {
      setPages((current) => [...current, ...accepted]);
      setMessage(`${accepted.length} file${accepted.length === 1 ? "" : "s"} added.`);
      setError("");
    }

    if (rejected.length > 0) {
      setError(`Unsupported file${rejected.length === 1 ? "" : "s"}: ${rejected.join(", ")}. Choose JPG, PNG, or PDF.`);
    }
  }

  async function handleScan() {
    setBusy(true);
    setError("");
    setMessage("Connecting to scanner…");

    try {
      const files = await scanPages();
      addFiles(files);
      setMessage(`${files.length} page${files.length === 1 ? "" : "s"} scanned.`);
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : "The scan could not be completed.");
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  function removePage(id: number) {
    setPages((current) => {
      const page = current.find((item) => item.id === id);
      if (page) {
        URL.revokeObjectURL(page.previewUrl);
      }
      return current.filter((item) => item.id !== id);
    });
  }

  async function downloadPdf() {
    if (pages.length === 0) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("Preparing your PDF…");

    try {
      const { PDFDocument } = await import("pdf-lib");
      const output = await PDFDocument.create();

      for (const page of pages) {
        if (page.kind === "pdf") {
          const source = await PDFDocument.load(await page.file.arrayBuffer());
          const copiedPages = await output.copyPages(source, source.getPageIndices());
          copiedPages.forEach((copiedPage) => output.addPage(copiedPage));
          continue;
        }

        const bytes = await page.file.arrayBuffer();
        const isPng = page.file.type === "image/png" || page.file.name.toLowerCase().endsWith(".png");
        const image = isPng ? await output.embedPng(bytes) : await output.embedJpg(bytes);
        const pageWidth = 595.28;
        const pageHeight = 841.89;
        const scale = Math.min(pageWidth / image.width, pageHeight / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        const pdfPage = output.addPage([pageWidth, pageHeight]);
        pdfPage.drawImage(image, {
          x: (pageWidth - width) / 2,
          y: (pageHeight - height) / 2,
          width,
          height,
        });
      }

      const bytes = await output.save();
      const buffer = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(buffer).set(bytes);
      const blob = new Blob([buffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "scanned-documents.pdf";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Your PDF is ready.");
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? `Could not create the PDF: ${exportError.message}`
          : "Could not create the PDF.",
      );
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    addFiles(event.dataTransfer.files);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href={import.meta.env.BASE_URL} aria-label="ScanDesk home">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>ScanDesk</span>
        </a>
        <span className="topbar-note">DOCUMENT SCANNER</span>
      </header>

      <section className="workspace">
        <div className="intro">
          <p className="eyebrow">YOUR DIGITAL WORKSPACE</p>
          <h1>Scan documents.<br /><span>Keep everything together.</span></h1>
          <p className="intro-copy">
            Scan from a connected device or add existing files. Preview your pages and save them in one PDF.
          </p>
        </div>

        <section className="action-card" aria-labelledby="scan-heading">
          <div className="action-icon" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <path d="M12 17V9h24v8M10 31H7V19h34v12h-3M12 27h24v12H12V27Z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
              <path d="M16 33h16M34 23h.02" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>
          <div className="action-copy">
            <h2 id="scan-heading">Ready to scan?</h2>
            <p>Connect your scanner and place a document in the feeder.</p>
          </div>
          <button className="button button-primary scan-button" onClick={handleScan} disabled={busy}>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M5 7V3h10v4M4 13H2V8h16v5h-2M5 11h10v6H5v-6Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            </svg>
            {busy ? "Please wait…" : "Scan"}
          </button>
        </section>

        <div className="or-divider"><span>OR</span></div>

        <section
          className="upload-card"
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
          aria-label="Upload files"
        >
          <div className="upload-icon" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M16 21V5m0 0-6 6m6-6 6 6M6 19v7h20v-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <h2>Add pages from your device</h2>
            <p>Drag files here, or <button className="text-button" onClick={() => inputRef.current?.click()} disabled={busy}>browse files</button></p>
            <span className="file-hint">JPG, PNG, or PDF</span>
          </div>
          <input
            ref={inputRef}
            className="visually-hidden"
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            multiple
            onChange={(event) => {
              if (event.currentTarget.files) {
                addFiles(event.currentTarget.files);
              }
              event.currentTarget.value = "";
            }}
          />
        </section>

        {(message || error) && (
          <p className={error ? "status status-error" : "status"} role={error ? "alert" : "status"}>
            {error || message}
          </p>
        )}

        {error.includes("Dynamsoft license") && (
          <p className="license-note">
            To scan with a physical device, add a trial or commercial key as <code>VITE_DWT_LICENSE</code> in
            your local <code>.env.local</code>. The scanner service must also be installed on the computer
            using the app.
          </p>
        )}

        {pages.length > 0 && (
          <section className="pages-section" aria-labelledby="pages-heading">
            <div className="pages-heading">
              <div>
                <p className="eyebrow">DOCUMENT</p>
                <h2 id="pages-heading">Your pages <span className="page-count">{pages.length}</span></h2>
              </div>
              <button className="button button-primary export-button" onClick={downloadPdf} disabled={busy}>
                Download PDF
              </button>
            </div>
            <div className="page-grid">
              {pages.map((page, index) => (
                <article className="page-card" key={page.id}>
                  <div className="page-preview">
                    {page.kind === "image" ? (
                      <img src={page.previewUrl} alt={`Preview of ${page.file.name}`} />
                    ) : (
                      <iframe src={page.previewUrl} title={`Preview of ${page.file.name}`} />
                    )}
                    <button className="remove-button" onClick={() => removePage(page.id)} aria-label={`Remove ${page.file.name}`}>
                      ×
                    </button>
                  </div>
                  <div className="page-meta">
                    <span>Page {index + 1}</span>
                    <span className="page-name" title={page.file.name}>{page.file.name}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <footer className="footer">
          <span>Files stay in your browser until you download them.</span>
          <span>ScanDesk</span>
        </footer>
      </section>
    </main>
  );
}

export default App;
