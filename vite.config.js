import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' để chạy được trên GitHub Pages bất kể tên repo
export default defineConfig({
  base: './',
  plugins: [react()],
})
