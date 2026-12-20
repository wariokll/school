import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { islandPwa } from './src/pwa/plugin.mjs'
export default defineConfig({ base:'./',plugins:[react(),islandPwa()] })
