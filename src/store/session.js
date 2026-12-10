import { create } from 'zustand'

// status: 'loading' until the first refresh attempt settles, then 'authenticated' or 'guest'.
export const useSession = create((set) => ({
  status: 'loading',
  user: null,
  setUser: (user) => set({ user, status: user ? 'authenticated' : 'guest' }),
  clear: () => set({ user: null, status: 'guest' }),
}))
