interface DynamsoftWebTwain {
  readonly ImageCount: number;
  SelectSourceAsync(): Promise<number>;
  AcquireImageAsync(options: {
    PixelType: number;
    Resolution: number;
    IfCloseSourceAfterAcquire: boolean;
  }): Promise<boolean>;
  ConvertToBlob(
    indices: number[],
    type: number,
    success: (blob: Blob) => void,
    failure: (code: number, message: string) => void,
  ): void;
}

interface DynamsoftDWT {
  ResourcesPath: string;
  ServiceInstallerLocation: string;
  ProductKey: string;
  EnumDWT_PixelType: { TWPT_RGB: number };
  EnumDWT_ImageType: { IT_JPG: number };
  CreateDWTObjectEx(
    config: { WebTwainId: string },
    success: (instance: DynamsoftWebTwain) => void,
    failure: (error: { code: number; message: string }) => void,
  ): void;
}

interface Window {
  Dynamsoft?: { DWT: DynamsoftDWT };
}
