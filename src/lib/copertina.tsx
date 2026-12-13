import { ImageResponse } from "next/og";

// Copertina delle pagine pubbliche (news, app): 1200×630, colori della scatola. Serve come immagine in pagina,
// per le condivisioni (og:image) e nella sitemap. Si genera una volta in fase di build.
export const COPERTINA = { width: 1200, height: 630 } as const;

export function copertina({ sopra, titolo, sotto }: { sopra: string; titolo: string; sotto?: string }) {
  const lungo = titolo.length > 70;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#1240a8", color: "#ffffff", padding: "64px 72px" }}>
        <div style={{ display: "flex", alignItems: "baseline", fontSize: 54, fontWeight: 800, letterSpacing: 1 }}>
          <span style={{ color: "#C3C8D0" }}>P</span>
          <span style={{ color: "#C3C8D0", fontSize: 41 }}>IAZZ</span>
          <span style={{ color: "#F4B500", fontSize: 41 }}>ALE</span>
        </div>
        <div style={{ display: "flex", marginTop: 56, fontSize: 30, fontWeight: 600, color: "#e3e9f7" }}>{sopra}</div>
        <div style={{ display: "flex", marginTop: 18, fontSize: lungo ? 52 : 64, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1 }}>{titolo}</div>
        <div style={{ display: "flex", marginTop: "auto", fontSize: 28, color: "#e3e9f7" }}>{sotto ?? "miopiazzale.it · gestionale per autodemolizioni"}</div>
      </div>
    ),
    COPERTINA,
  );
}
