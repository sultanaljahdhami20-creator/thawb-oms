import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // index.html is the team's order system; design.html is the customers' jacket designer.
    rollupOptions: { input: { main: 'index.html', design: 'design.html' } },
  },
})
