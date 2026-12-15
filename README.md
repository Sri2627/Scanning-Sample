# Scanning Sample

A React and TypeScript document-scanning app. Scan from a connected device, upload JPG/PNG/PDF files, preview pages, and download them together as a PDF.

## Run locally

```bash
npm install
npm run dev
```

## Scanner setup

Scanning from a physical device uses the included Dynamsoft Web TWAIN SDK. Vite reads `.env.development` when running locally. You can add a development-only key there, or use the existing `NEXT_PUBLIC_DWT_PRODUCT_KEY` from `.env.local`:

```text
NEXT_PUBLIC_DWT_PRODUCT_KEY=your-development-key
```

`.env.development` is ignored by Git; `.env.development.example` shows the expected format. Do not commit environment files containing keys. Install the Dynamsoft local scanning service on the computer connected to the scanner. File upload and PDF export work without a scanner or license.

## GitHub Pages

The GitHub Actions workflow builds the app as a static site and deploys the `dist` folder. In **Settings → Pages**, set the build and deployment source to **GitHub Actions**. The workflow runs on pushes to `main`.

The workflow builds on pushes to `dev` and `main`, and deploys only from `main`. For scanner access in GitHub builds, add either a `VITE_DWT_LICENSE` or `NEXT_PUBLIC_DWT_PRODUCT_KEY` repository variable under **Settings → Secrets and variables → Actions → Variables**. Configure the license for your published domain.

The app is configured for the repository URL path `/Scanning-Sample/`. It has no application backend: uploads, previews, and PDF creation run in the browser. Physical scanning additionally needs the Dynamsoft local scanning service installed on the user's computer.
