import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Política de cache do servidor de preview usado nas medições: arquivos de
// /assets/ têm hash no nome (mudam de nome quando mudam de conteúdo), então
// podem ser guardados "para sempre". É o mesmo que o WhiteNoise faz no
// Django para os estáticos com hash, e o que qualquer hospedagem de produção faz.
const cacheLongoParaAssetsComHash = {
  name: 'cache-longo-assets-com-hash',
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url && req.url.startsWith('/assets/')) {
        res.setHeader('Cache-Control', 'public, max-age=315360000, immutable')
      }
      next()
    })
  },
}

export default defineConfig({
  plugins: [react(), cacheLongoParaAssetsComHash],
})
