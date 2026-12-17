import { createHash } from "crypto"
import { execSync } from "child_process"
import { readFileSync } from "fs"
import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"

// Na URL do importScripts, para o `sw.js` mudar sempre que o handler de push mudar. Sem isso
// o navegador não veria a atualização, porque compara só o `sw.js`.
const pushHandlerVersion = createHash("sha256")
    .update(readFileSync(path.resolve(__dirname, "public/push-handler.js")))
    .digest("hex")
    .slice(0, 8)

// Identificador do build: o app compara com /version.json para saber que há versão nova.
// Commit + hora, para dois deploys do mesmo commit (ex.: só mudou env) também contarem.
const gitSha = (() => {
    try {
        return execSync("git rev-parse --short HEAD").toString().trim()
    } catch {
        return "local"
    }
})()
const appVersion = `${gitSha}-${Date.now().toString(36)}`

// https://vite.dev/config/
export default defineConfig({
    define: {
        __APP_VERSION__: JSON.stringify(appVersion),
    },
    plugins: [
        {
            name: "plato-version-file",
            apply: "build",
            generateBundle() {
                this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ version: appVersion }) })
            },
        },
        react(),
        tailwindcss(),
        VitePWA({
            registerType: "autoUpdate",
            // O registro é do app (core/update/app-update.ts), com ?v=<versão> na URL do
            // sw.js para o Cloudflare não servir o antigo.
            injectRegister: false,
            includeAssets: ["favicon.ico", "icon.svg", "apple-touch-icon-180x180.png"],
            manifest: {
                name: "Plato",
                short_name: "Plato",
                description: "Workout tracking for hypertrophy and load progression",
                start_url: "/",
                display: "standalone",
                orientation: "portrait",
                background_color: "#141418",
                theme_color: "#141418",
                icons: [
                    { src: "pwa-64x64.png", sizes: "64x64", type: "image/png" },
                    { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
                    { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
                    {
                        src: "maskable-icon-512x512.png",
                        sizes: "512x512",
                        type: "image/png",
                        purpose: "maskable",
                    },
                ],
            },
            workbox: {
                // Explícitos: sem o registro injetado, o plugin deixa de gerar os dois e o
                // service worker novo ficava esperando todas as abas fecharem.
                skipWaiting: true,
                clientsClaim: true,
                importScripts: [`/push-handler.js?v=${pushHandlerVersion}`],
                navigateFallback: "/index.html",
                // Rotas servidas pelo API/MCP via Nginx: a navegação tem que chegar ao servidor, não à SPA.
                navigateFallbackDenylist: [/^\/oauth\//, /^\/\.well-known\//, /^\/mcp(\/|$)/, /^\/api\//],
                runtimeCaching: [
                    {
                        urlPattern: /^\/api\/.*/,
                        handler: "NetworkOnly",
                    },
                ],
            },
        }),
    ],
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
    preview: {
        allowedHosts: [
            'plato-workout.up.railway.app',
            '.railway.app'
        ],
    },
    server: {
        host: "0.0.0.0",
        proxy: {
            '/api': {
                target: 'http://localhost:8080',
                changeOrigin: true,
            },
        },
    }
})
