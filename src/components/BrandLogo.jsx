import { useState } from 'react'
import { useBranding } from '../contexts/BrandingContext'
import V4Logo from './V4Logo'

// Mostra o logo configurado em Configuração > Aparência.
// Sem logo (ou se a imagem falhar), usa o logo padrão.
const BrandLogo = ({ className = 'h-8 w-auto' }) => {
  const { logo_url, app_name } = useBranding()
  const [failedUrl, setFailedUrl] = useState(null)

  if (!logo_url || failedUrl === logo_url) return <V4Logo className={className} />

  return (
    <img
      src={logo_url}
      alt={app_name}
      className={`${className} object-contain`}
      onError={() => setFailedUrl(logo_url)}
    />
  )
}

export default BrandLogo
