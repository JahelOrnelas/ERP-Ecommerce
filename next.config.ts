import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
    // Permite que el build continúe aunque haya warnings de ESLint
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Permite que el build continúe aunque haya errores de TypeScript
    ignoreBuildErrors: true,
  },
  // Configuración para standalone (necesario para Docker)
  output: 'standalone',
};

export default nextConfig;
