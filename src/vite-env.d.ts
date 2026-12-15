/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DWT_LICENSE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
