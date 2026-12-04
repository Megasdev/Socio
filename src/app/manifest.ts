import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sócio Comercial de IA",
    short_name: "Sócio",
    description: "Ative, construa, entregue e receba. Seu sócio comercial de IA em modo só ativo.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4efe6",
    theme_color: "#1f4d45",
    lang: "pt-BR",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
