import { createContext, useContext } from 'react'

export const BusinessContext = createContext(null)

export function useBusinesses() {
  const context = useContext(BusinessContext)
  if (!context) throw new Error('useBusinesses must be used within a BusinessProvider')
  return context
}
