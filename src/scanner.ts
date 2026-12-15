const baseUrl = import.meta.env.BASE_URL;
const scannerId = "scanning-sample";

let scannerInstance: Promise<DynamsoftWebTwain> | undefined;

function loadDynamsoftScript(): Promise<void> {
  if (window.Dynamsoft?.DWT) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${baseUrl}Resources/dynamsoft.webtwain.min.js`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load the scanner library."));
    document.head.appendChild(script);
  });
}

export async function getScanner(): Promise<DynamsoftWebTwain> {
  const license = import.meta.env.VITE_DWT_LICENSE;
  if (!license) {
    throw new Error(
      "A Dynamsoft license is needed for scanner access. Set VITE_DWT_LICENSE in your local .env.local file, then rebuild and deploy.",
    );
  }

  if (!scannerInstance) {
    scannerInstance = (async () => {
      await loadDynamsoftScript();

      const dwt = window.Dynamsoft?.DWT;
      if (!dwt) {
        throw new Error("The scanner library loaded but could not be initialized.");
      }

      dwt.ResourcesPath = `${baseUrl}Resources`;
      dwt.ServiceInstallerLocation = `${baseUrl}Resources/dist/`;
      dwt.ProductKey = license;

      return new Promise<DynamsoftWebTwain>((resolve, reject) => {
        dwt.CreateDWTObjectEx(
          { WebTwainId: scannerId },
          resolve,
          (error) => reject(new Error(error.message || `Scanner error ${error.code}.`)),
        );
      });
    })().catch((error: unknown) => {
      scannerInstance = undefined;
      throw error;
    });
  }

  return scannerInstance;
}

export async function scanPages(): Promise<File[]> {
  const scanner = await getScanner();
  const dwt = window.Dynamsoft?.DWT;
  if (!dwt) {
    throw new Error("The scanner library is not available.");
  }

  const firstNewImage = scanner.ImageCount;
  await scanner.SelectSourceAsync();
  const acquired = await scanner.AcquireImageAsync({
    PixelType: dwt.EnumDWT_PixelType.TWPT_RGB,
    Resolution: 200,
    IfCloseSourceAfterAcquire: true,
  });

  if (!acquired || scanner.ImageCount <= firstNewImage) {
    throw new Error("The scanner did not return any pages.");
  }

  const files: File[] = [];
  for (let index = firstNewImage; index < scanner.ImageCount; index += 1) {
    const blob = await new Promise<Blob>((resolve, reject) => {
      scanner.ConvertToBlob(
        [index],
        dwt.EnumDWT_ImageType.IT_JPG,
        resolve,
        (code, message) => reject(new Error(message || `Could not read scanned page (${code}).`)),
      );
    });
    files.push(new File([blob], `scan-${Date.now()}-${index + 1}.jpg`, { type: "image/jpeg" }));
  }

  return files;
}
