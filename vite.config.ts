import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");

  return {
    base: mode === "production" ? "/Scanning-Sample/" : "/",
    define: {
      "import.meta.env.VITE_DWT_LICENSE": JSON.stringify(
        env.VITE_DWT_LICENSE || env.NEXT_PUBLIC_DWT_PRODUCT_KEY || "",
      ),
    },
  };
});
