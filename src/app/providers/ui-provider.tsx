import { createTheme, MantineProvider, type CSSVariablesResolver } from "@mantine/core";
import type { ReactNode } from "react";

const theme = createTheme({
  defaultRadius: "sm",
  fontFamily:
    "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
  headings: {
    fontFamily: "inherit",
    fontWeight: "700",
  },
  primaryColor: "teal",
  // 白い文字が読める濃さ（コントラスト比 4.5 以上）にする。
  primaryShade: 9,
  respectReducedMotion: true,
});

/**
 * 説明文の灰色と、薄い緑のボタンの文字も、背景の上で読める濃さにする。
 * 灰色は studio-page.css の --app-text-muted と同じ色。
 */
const resolveCssVariables: CSSVariablesResolver = () => ({
  dark: { "--mantine-color-dimmed": "#a6b3c4" },
  light: { "--mantine-color-dimmed": "#667085", "--mantine-color-teal-light-color": "#0b5f47" },
  variables: {},
});

type UiProviderProps = {
  readonly children: ReactNode;
};

export function UiProvider({ children }: UiProviderProps) {
  return (
    <MantineProvider
      cssVariablesResolver={resolveCssVariables}
      defaultColorScheme="auto"
      theme={theme}
    >
      {children}
    </MantineProvider>
  );
}
