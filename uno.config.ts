import { defineConfig, presetTypography, presetWind3, transformerDirectives, type Preset } from "unocss";
import type { Theme } from "unocss/preset-wind3";

export default defineConfig({
  presets: [
    presetWind3({
      preflight: "on-demand",
    }),
    presetTypography(),
  ] as Preset<Theme>[],
  transformers: [transformerDirectives()],
  theme: {
    fontFamily: {
      sans: "var(--font-sans), sans-serif",
      display: "var(--font-display), Georgia, serif",
    },
    colors: {
      "background": "var(--color-background)",
      "surface": "var(--color-surface)",
      "surface-on-background": "var(--color-surface-on-background)",
      "text": "var(--color-text)",
      "highlight": "var(--color-highlight)",
      "border": "var(--color-border)",
      "muted": "var(--color-muted)",
    },
  },
  rules: [
    [
      /^direction-(.*)$/,
      ([, dir]) => ({
        direction: dir,
      }),
    ],
  ],
});
