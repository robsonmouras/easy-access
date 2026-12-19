import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import {
  LogOut, Menu, User, Users, Home as HomeIcon, Briefcase, Tag, Settings, ChevronDown,
} from 'lucide-react'
import BrandLogo from './BrandLogo'

const Header = ({ sidebarOpen, setSidebarOpen }) => {
  const { userProfile, user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const isHome = location.pathname === '/'

  const [open, setOpen] = useState(false)
  const [cargoNome, setCargoNome] = useState(null)
  const menuRef = useRef(null)

  const isSuperAdmin = userProfile?.is_super_admin === true || userProfile?.role === 'super_admin'
  const nome = userProfile?.full_name || 'Usuário'
  const email = userProfile?.email || user?.email || ''

  // Nome do cargo do usuário (quando não é Super Admin)
  useEffect(() => {
    if (isSuperAdmin || !userProfile?.cargo_id) {
      setCargoNome(null)
      return
    }
    let ativo = true
    supabase
      .from('cargos')
      .select('nome')
      .eq('id', userProfile.cargo_id)
      .single()
      .then(({ data }) => { if (ativo) setCargoNome(data?.nome ?? null) })
    return () => { ativo = false }
  }, [isSuperAdmin, userProfile?.cargo_id])

  const perfil = isSuperAdmin ? 'Super Admin' : (cargoNome || 'Usuário')

  // Fecha ao clicar fora ou apertar Esc
  useEffect(() => {
    if (!open) return
    const onClick = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const go = (path) => {
    setOpen(false)
    navigate(path)
  }

  const handleSignOut = async () => {
    setOpen(false)
    await signOut()
    navigate('/login')
  }

  const adminItems = [
    { label: 'Usuários',     icon: Users,     path: '/users' },
    { label: 'Cargos',       icon: Briefcase, path: '/cargos' },
    { label: 'Tipos',        icon: Tag,       path: '/tipos-credencial' },
  ]

  const menuItems = [
    ...(isSuperAdmin ? adminItems : []),
    { label: 'Configuração', icon: Settings, path: '/configuracoes' },
  ]

  return (
    <header className="relative z-[45] bg-white shadow-sm border-b border-gray-200">
      <div className="flex items-center justify-between px-4 py-3 md:px-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="md:hidden p-2 hover:bg-gray-100 rounded-lg"
          >
            <Menu className="w-6 h-6 text-gray-600" />
          </button>
          <Link to="/" className="flex items-center gap-3" title="Ir para Home" aria-label="Ir para Home">
            <BrandLogo className="h-8 w-auto" />
          </Link>
        </div>

        <div className="flex items-center gap-2">
          {!isHome && (
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Ir para Home"
            >
              <HomeIcon className="w-4 h-4" />
              <span className="hidden md:inline">Home</span>
            </button>
          )}

          {/* Menu de perfil */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setOpen(o => !o)}
              aria-haspopup="menu"
              aria-expanded={open}
              className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-gray-100 transition-colors"
            >
              <span className="w-8 h-8 rounded-full bg-ea-surface border border-ea-border flex items-center justify-center">
                <User className="w-4 h-4 text-ea-primary" />
              </span>
              <span className="hidden md:inline text-sm font-medium text-gray-700 max-w-[160px] truncate">
                {nome}
              </span>
              <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-[100] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-gray-100">
                  <p className="text-sm font-semibold text-gray-900 truncate">{nome}</p>
                  <p className="text-xs text-gray-500 truncate">{email}</p>
                  <span className="inline-block mt-2 px-2 py-0.5 bg-ea-surface border border-ea-border rounded text-xs text-ea-primary">
                    {perfil}
                  </span>
                </div>

                <div className="py-1 border-b border-gray-100">
                    {menuItems.map(({ label, icon: Icon, path }) => (
                      <button
                        key={path}
                        role="menuitem"
                        onClick={() => go(path)}
                        className={`w-full flex items-center gap-3 px-4 py-2 text-sm text-left transition-colors hover:bg-gray-50 ${
                          location.pathname === path ? 'text-ea-primary font-medium bg-gray-50' : 'text-gray-700'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-gray-500" />
                        {label}
                      </button>
                    ))}
                </div>

                <div className="py-1">
                  <button
                    role="menuitem"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-3 px-4 py-2 text-sm text-left text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Sair
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

export default Header
