import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { configureAuth } from './lib/api'
import { useAuth } from './store/auth'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false } },
})

// The API client reads the JWT from the auth store and signs out on 401 (expired token)
configureAuth(
  () => useAuth.getState().token,
  () => {
    useAuth.getState().signOut()
    queryClient.removeQueries({ queryKey: ['orders'] })
  },
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
