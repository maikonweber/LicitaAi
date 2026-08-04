import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/site";

export const runtime = "edge";
export const alt = `${siteConfig.name} — inteligência para licitações públicas`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background:
            "radial-gradient(circle at 15% 20%, rgba(52,211,153,0.35), transparent 42%), linear-gradient(145deg, #071512 0%, #0f3d31 55%, #146b52 100%)",
          color: "#ecfdf5",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 28,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#6ee7b7",
            fontWeight: 600,
          }}
        >
          licitamais
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "flex",
              fontSize: 84,
              fontWeight: 700,
              lineHeight: 1,
              letterSpacing: -2,
            }}
          >
            LicitaMais AI
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 32,
              lineHeight: 1.35,
              maxWidth: 820,
              color: "rgba(236,253,245,0.82)",
            }}
          >
            Monitoramento PNCP, resumos com IA e alertas para quem vende ao governo.
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "rgba(167,243,208,0.8)" }}>
          licitacao.muttercorp.com.br
        </div>
      </div>
    ),
    { ...size },
  );
}
