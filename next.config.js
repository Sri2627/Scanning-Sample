/** @type {import('next').NextConfig} */

const dwtProductKey =
  process.env.DWT_KEY ||
  process.env['DWT.KEY'] ||
  process.env.NEXT_PUBLIC_DWT_PRODUCT_KEY ||
  process.env.VITE_DWT_LICENSE ||
  '';

module.exports = {
  env: {
    NEXT_PUBLIC_DWT_PRODUCT_KEY: dwtProductKey,
  },
  assetPrefix: './',
  output: 'export',
  distDir: 'dist',
  reactStrictMode: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
}
