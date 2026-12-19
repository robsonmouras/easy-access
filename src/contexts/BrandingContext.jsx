import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { applyThemeToRoot } from '../lib/palette'

const CACHE_KEY = 'ea_branding'
const DEFAULT = { app_name: 'Easy Access', logo_url: null, theme: null }

const BrandingContext = createContext({ ...DEFAULT, refreshBranding: () => {} })

export const useBranding = () => useContext(BrandingContext)

const readCache = () => {
  try {
    return { ...DEFAULT, ...JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') }
  } catch {
    return DEFAULT
  }
}

export const BrandingProvider = ({ children }) => {
  // Começa pelo cache para a marca não "piscar" no carregamento
  const [branding, setBranding] = useState(() => {
    const cached = readCache()
    applyThemeToRoot(cached.theme)
    return cached
  })

  const refreshBranding = useCallback(async () => {
    const { data, error } = await supabase
      .from('app_settings')
      .select('app_name, logo_url, theme')
      .eq('id', 1)
      .maybeSingle()

    // Tabela ainda não criada (migration 006 pendente): mantém o padrão
    if (error || !data) return

    const next = { ...DEFAULT, ...data }
    setBranding(next)
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(next)) } catch { /* ignora */ }
  }, [])

  useEffect(() => { refreshBranding() }, [refreshBranding])

  useEffect(() => { applyThemeToRoot(branding.theme) }, [branding.theme])

  useEffect(() => {
    document.title = `${branding.app_name || DEFAULT.app_name} - Gerenciador de Credenciais`
  }, [branding.app_name])

  return (
    <BrandingContext.Provider value={{ ...branding, refreshBranding }}>
      {children}
    </BrandingContext.Provider>
  )
}
