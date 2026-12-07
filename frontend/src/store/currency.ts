import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DisplayCurrency } from '../lib/money'

/** Display currency, remembered in localStorage. Charging is always in EUR. */
export const useCurrency = create<{ currency: DisplayCurrency; setCurrency: (c: DisplayCurrency) => void }>()(
  persist((set) => ({ currency: 'EUR', setCurrency: (currency) => set({ currency }) }), { name: 'currency' }),
)
