import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const usePreferences = create(persist((set) => ({
  language: 'uz',
  theme: 'system',
  reader: { fontSize: 18, theme: 'light', fontFamily: 'serif', lineHeight: 1.8, width: 'comfortable' },
  setLanguage: (language) => set({ language }),
  setTheme: (theme) => set({ theme }),
  setReader: (patch) => set((state) => ({ reader: { ...state.reader, ...patch } })),
}), {
  name: 'kitobxona-preferences',
  partialize: ({ language, theme, reader }) => ({ language, theme, reader }),
}))

