import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useBranding } from '../contexts/BrandingContext'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import BrandLogo from '../components/BrandLogo'
import {
  User, Palette, Save, Mail, Lock, Trash2, Upload, X, CheckCircle2, AlertCircle, ImageIcon, Sparkles,
} from 'lucide-react'
import Swal from 'sweetalert2'
import {
  DEFAULT_THEME, buildTheme, contrast, extractBrandColors, suggestPalettes, themeToCssVars,
} from '../lib/palette'

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']
const LOGO_MAX_MB = 2

// ─── Peças de layout ─────────────────────────────────────────────────────────

const Section = ({ title, description, children, danger = false }) => (
  <section className={`bg-white rounded-lg shadow p-6 ${danger ? 'border border-red-200' : ''}`}>
    <h2 className={`text-lg font-semibold mb-1 ${danger ? 'text-red-700' : 'text-ea-dark'}`}>{title}</h2>
    {description && <p className="text-sm text-gray-500 mb-4">{description}</p>}
    {children}
  </section>
)

const Feedback = ({ msg }) => {
  if (!msg) return null
  const ok = msg.type === 'ok'
  return (
    <div className={`mt-3 p-3 rounded-lg flex items-start gap-2 text-sm ${
      ok ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'
    }`}>
      {ok ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
      <span>{msg.text}</span>
    </div>
  )
}

const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-ea-primary focus:border-transparent'
const btnCls = 'flex items-center gap-2 bg-ea-accent text-ea-on-accent font-semibold px-4 py-2 rounded-lg hover:bg-ea-accent-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed'

// ─── Aba: Minha conta ────────────────────────────────────────────────────────

function MinhaConta() {
  const { user, userProfile, refreshProfile, signOut } = useAuth()
  const navigate = useNavigate()

  const [nome, setNome] = useState(userProfile?.full_name || '')
  const [nomeMsg, setNomeMsg] = useState(null)
  const [salvandoNome, setSalvandoNome] = useState(false)

  const [novoEmail, setNovoEmail] = useState('')
  const [emailMsg, setEmailMsg] = useState(null)
  const [salvandoEmail, setSalvandoEmail] = useState(false)

  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')
  const [senhaMsg, setSenhaMsg] = useState(null)
  const [salvandoSenha, setSalvandoSenha] = useState(false)

  useEffect(() => { setNome(userProfile?.full_name || '') }, [userProfile?.full_name])

  const emailAtual = userProfile?.email || user?.email || ''

  const salvarNome = async (e) => {
    e.preventDefault()
    const valor = nome.trim()
    if (!valor) return setNomeMsg({ type: 'erro', text: 'Informe um nome.' })
    setSalvandoNome(true); setNomeMsg(null)
    try {
      const { error } = await supabase.from('user_profiles').update({ full_name: valor }).eq('id', user.id)
      if (error) throw error
      await supabase.auth.updateUser({ data: { full_name: valor } })
      await refreshProfile()
      setNomeMsg({ type: 'ok', text: 'Nome atualizado.' })
    } catch (err) {
      setNomeMsg({ type: 'erro', text: err.message || 'Não foi possível salvar o nome.' })
    } finally {
      setSalvandoNome(false)
    }
  }

  const trocarEmail = async (e) => {
    e.preventDefault()
    const valor = novoEmail.trim().toLowerCase()
    if (!valor || valor === emailAtual.toLowerCase()) {
      return setEmailMsg({ type: 'erro', text: 'Informe um email diferente do atual.' })
    }
    setSalvandoEmail(true); setEmailMsg(null)
    try {
      const { error } = await supabase.auth.updateUser(
        { email: valor },
        { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}configuracoes` },
      )
      if (error) throw error
      setNovoEmail('')
      setEmailMsg({
        type: 'ok',
        text: `Enviamos um link de confirmação para ${valor}. A troca só vale depois que você clicar nele.`,
      })
    } catch (err) {
      setEmailMsg({ type: 'erro', text: err.message || 'Não foi possível solicitar a troca de email.' })
    } finally {
      setSalvandoEmail(false)
    }
  }

  const trocarSenha = async (e) => {
    e.preventDefault()
    if (senha.length < 6) return setSenhaMsg({ type: 'erro', text: 'A senha deve ter pelo menos 6 caracteres.' })
    if (senha !== senha2) return setSenhaMsg({ type: 'erro', text: 'As senhas não conferem.' })
    setSalvandoSenha(true); setSenhaMsg(null)
    try {
      const { error } = await supabase.auth.updateUser({ password: senha })
      if (error) throw error
      setSenha(''); setSenha2('')
      setSenhaMsg({ type: 'ok', text: 'Senha alterada.' })
    } catch (err) {
      setSenhaMsg({ type: 'erro', text: err.message || 'Não foi possível alterar a senha.' })
    } finally {
      setSalvandoSenha(false)
    }
  }

  const excluirConta = async () => {
    const { value: typed } = await Swal.fire({
      title: 'Excluir minha conta',
      html: `
        <p class="text-sm text-gray-600 mb-3">Sua conta e seus acessos serão apagados permanentemente. Esta ação não pode ser desfeita.</p>
        <p class="text-sm font-medium text-gray-700 mb-1">Para confirmar, digite <strong>EXCLUIR</strong>:</p>
      `,
      input: 'text',
      inputPlaceholder: 'EXCLUIR',
      inputAttributes: { autocomplete: 'off' },
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Excluir conta',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6b7280',
      inputValidator: (v) => (v !== 'EXCLUIR' ? 'Digite EXCLUIR para confirmar' : undefined),
    })
    if (typed !== 'EXCLUIR') return

    Swal.fire({ title: 'Excluindo...', allowOutsideClick: false, didOpen: () => Swal.showLoading() })
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', { method: 'POST' })
      if (error) {
        // Tenta ler a mensagem de erro que a função devolveu
        let msg = error.message
        try { msg = (await error.context?.json())?.error || msg } catch { /* ignora */ }
        throw new Error(msg)
      }
      if (data?.error) throw new Error(data.error)

      await signOut().catch(() => {})
      await Swal.fire({ title: 'Conta excluída', icon: 'success', timer: 1800, showConfirmButton: false })
      navigate('/login')
    } catch (err) {
      Swal.fire({ title: 'Não foi possível excluir', text: err.message, icon: 'error' })
    }
  }

  return (
    <div className="space-y-6">
      <Section title="Perfil" description="Como seu nome aparece no sistema.">
        <form onSubmit={salvarNome} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input value={nome} onChange={e => setNome(e.target.value)} className={`${inputCls} pl-9`} placeholder="Seu nome" />
          </div>
          <button type="submit" disabled={salvandoNome || nome.trim() === (userProfile?.full_name || '')} className={btnCls}>
            <Save className="w-4 h-4" /> {salvandoNome ? 'Salvando...' : 'Salvar'}
          </button>
        </form>
        <Feedback msg={nomeMsg} />
      </Section>

      <Section title="Email" description={`Email atual: ${emailAtual}`}>
        <form onSubmit={trocarEmail} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input type="email" value={novoEmail} onChange={e => setNovoEmail(e.target.value)} className={`${inputCls} pl-9`} placeholder="novo@email.com" />
          </div>
          <button type="submit" disabled={salvandoEmail || !novoEmail.trim()} className={btnCls}>
            <Save className="w-4 h-4" /> {salvandoEmail ? 'Enviando...' : 'Trocar email'}
          </button>
        </form>
        <Feedback msg={emailMsg} />
      </Section>

      <Section title="Senha">
        <form onSubmit={trocarSenha} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input type="password" value={senha} onChange={e => setSenha(e.target.value)} className={`${inputCls} pl-9`} placeholder="Nova senha" autoComplete="new-password" />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input type="password" value={senha2} onChange={e => setSenha2(e.target.value)} className={`${inputCls} pl-9`} placeholder="Confirmar nova senha" autoComplete="new-password" />
            </div>
          </div>
          <button type="submit" disabled={salvandoSenha || !senha} className={btnCls}>
            <Save className="w-4 h-4" /> {salvandoSenha ? 'Salvando...' : 'Alterar senha'}
          </button>
        </form>
        <Feedback msg={senhaMsg} />
      </Section>

      <Section title="Excluir conta" description="Remove sua conta e todos os seus acessos de forma permanente." danger>
        <button
          onClick={excluirConta}
          className="flex items-center gap-2 border border-red-300 text-red-600 font-semibold px-4 py-2 rounded-lg hover:bg-red-50 transition-colors"
        >
          <Trash2 className="w-4 h-4" /> Excluir minha conta
        </button>
      </Section>
    </div>
  )
}

// ─── Aba: Aparência (Super Admin) ────────────────────────────────────────────

function PaletteCard({ nome, descricao, theme, selected, onSelect }) {
  const ratio = contrast(theme.accent, theme['on-accent'])
  const ok = ratio >= 4.5
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`text-left rounded-lg border-2 p-3 transition-colors bg-white ${
        selected ? 'border-ea-accent ring-2 ring-ea-accent/30' : 'border-gray-200 hover:border-gray-300'
      }`}
    >
      <div className="flex h-10 rounded-md overflow-hidden border border-gray-200 mb-3">
        {['accent', 'accent-dark', 'primary', 'border', 'surface'].map((t) => (
          <span key={t} className="flex-1" style={{ background: theme[t] }} title={`${t}: ${theme[t]}`} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{nome}</p>
          <p className="text-xs text-gray-500 truncate">{descricao}</p>
        </div>
        <span
          className="flex-shrink-0 px-2 py-1 rounded text-xs font-semibold"
          style={{ background: theme.accent, color: theme['on-accent'] }}
          title={`Contraste do botão: ${ratio.toFixed(1)}:1`}
        >
          Aa
        </span>
      </div>
      <p className={`mt-2 text-[11px] ${ok ? 'text-green-700' : 'text-amber-700'}`}>
        Contraste {ratio.toFixed(1)}:1 {ok ? '(acessível)' : '(abaixo do recomendado)'}
      </p>
    </button>
  )
}

function ThemePreview({ theme, logo, nome }) {
  return (
    <div style={themeToCssVars(theme)} className="border border-gray-200 rounded-lg overflow-hidden">
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        {logo
          ? <img src={logo} alt="" className="h-8 w-auto object-contain" />
          : <span className="pointer-events-none"><BrandLogo className="h-8 w-auto" /></span>}
        <span className="w-8 h-8 rounded-full bg-ea-surface border border-ea-border flex items-center justify-center">
          <User className="w-4 h-4 text-ea-primary" />
        </span>
      </div>
      <div className="flex bg-ea-surface">
        <div className="hidden sm:block w-40 bg-white border-r border-gray-200 p-3 space-y-2">
          <div className="px-3 py-2 rounded-lg bg-ea-primary text-white text-xs font-medium">Empresa ativa</div>
          <div className="px-3 py-2 rounded-lg bg-gray-50 text-gray-700 text-xs">Outra empresa</div>
        </div>
        <div className="flex-1 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg font-bold text-ea-dark">{nome || 'Easy Access'}</p>
              <p className="text-xs text-gray-600">Gerenciador de Credenciais</p>
            </div>
            <span className="px-3 py-2 rounded-lg bg-ea-accent text-ea-on-accent text-xs font-semibold">
              Nova credencial
            </span>
          </div>
          <div className="bg-white rounded-lg shadow p-4 border border-ea-border">
            <p className="text-sm font-semibold text-ea-primary">Hospedagem</p>
            <p className="text-xs text-gray-500">usuario@empresa.com.br</p>
            <p className="text-xs text-ea-accent font-medium mt-2">Copiar senha</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Aparencia() {
  const { user } = useAuth()
  const { app_name, logo_url, theme: savedTheme, refreshBranding } = useBranding()
  const fileRef = useRef(null)

  const [nomeSistema, setNomeSistema] = useState(app_name)
  const [arquivo, setArquivo] = useState(null)       // novo logo escolhido
  const [preview, setPreview] = useState(null)       // URL local do novo logo
  const [removerLogo, setRemoverLogo] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState(null)

  const [paletas, setPaletas] = useState([])
  const [extraindo, setExtraindo] = useState(false)
  const [extracaoErro, setExtracaoErro] = useState(null)
  const [temaEscolhido, setTemaEscolhido] = useState(savedTheme || DEFAULT_THEME)
  const [escolhaId, setEscolhaId] = useState('atual')
  const [corManual, setCorManual] = useState((savedTheme || DEFAULT_THEME).accent)

  useEffect(() => { setNomeSistema(app_name) }, [app_name])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const logoMostrado = preview || (removerLogo ? null : logo_url)

  // Gera as paletas sempre que o logo mostrado muda
  useEffect(() => {
    let ativo = true
    if (!logoMostrado) { setPaletas([]); return }
    setExtraindo(true); setExtracaoErro(null)
    extractBrandColors(logoMostrado)
      .then((cores) => { if (ativo) setPaletas(suggestPalettes(cores)) })
      .catch((err) => { if (ativo) { setPaletas([]); setExtracaoErro(err.message) } })
      .finally(() => { if (ativo) setExtraindo(false) })
    return () => { ativo = false }
  }, [logoMostrado])

  const escolher = (id, theme) => {
    setEscolhaId(id)
    setTemaEscolhido(theme)
    setCorManual(theme.accent)
  }

  const escolherArquivo = (file) => {
    if (!file) return
    if (!LOGO_TYPES.includes(file.type)) return setMsg({ type: 'erro', text: 'Use PNG, JPG, SVG ou WEBP.' })
    if (file.size > LOGO_MAX_MB * 1024 * 1024) return setMsg({ type: 'erro', text: `O arquivo passa de ${LOGO_MAX_MB} MB.` })
    setMsg(null)
    setArquivo(file)
    setRemoverLogo(false)
    setPreview(URL.createObjectURL(file))
  }

  const descartarNovo = () => {
    setArquivo(null)
    setPreview(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const temaMudou = JSON.stringify(temaEscolhido) !== JSON.stringify(savedTheme || DEFAULT_THEME)
  const alterado = nomeSistema.trim() !== app_name || !!arquivo || removerLogo || temaMudou

  const salvar = async () => {
    const nome = nomeSistema.trim()
    if (!nome) return setMsg({ type: 'erro', text: 'Informe o nome do sistema.' })
    setSalvando(true); setMsg(null)
    try {
      let novaUrl = logo_url
      if (arquivo) {
        const ext = (arquivo.name.split('.').pop() || 'png').toLowerCase()
        const path = `logo-${Date.now()}.${ext}`
        const { error: upErr } = await supabase.storage.from('branding').upload(path, arquivo, {
          contentType: arquivo.type, upsert: false,
        })
        if (upErr) throw upErr
        novaUrl = supabase.storage.from('branding').getPublicUrl(path).data.publicUrl
      } else if (removerLogo) {
        novaUrl = null
      }

      const isPadrao = JSON.stringify(temaEscolhido) === JSON.stringify(DEFAULT_THEME)
      const { error } = await supabase
        .from('app_settings')
        .update({ app_name: nome, logo_url: novaUrl, theme: isPadrao ? null : temaEscolhido, updated_by: user.id })
        .eq('id', 1)
      if (error) throw error

      await refreshBranding()
      descartarNovo()
      setRemoverLogo(false)
      setEscolhaId('atual')
      setMsg({ type: 'ok', text: 'Aparência salva. Todos os usuários já veem a nova marca.' })
    } catch (err) {
      setMsg({ type: 'erro', text: err.message || 'Não foi possível salvar.' })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="space-y-6">
      <Section title="Nome do sistema" description="Aparece na tela de login e na aba do navegador.">
        <input value={nomeSistema} onChange={e => setNomeSistema(e.target.value)} className={inputCls} placeholder="Easy Access" />
      </Section>

      <Section title="Logo" description={`PNG, JPG, SVG ou WEBP até ${LOGO_MAX_MB} MB. Prefira fundo transparente.`}>
        <div
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); escolherArquivo(e.dataTransfer.files?.[0]) }}
          onClick={() => fileRef.current?.click()}
          className="cursor-pointer border-2 border-dashed border-gray-300 rounded-lg p-6 flex flex-col items-center justify-center gap-3 hover:border-ea-accent hover:bg-gray-50 transition-colors min-h-[160px]"
        >
          {logoMostrado ? (
            <img src={logoMostrado} alt="Logo" className="max-h-20 max-w-full object-contain" />
          ) : (
            <ImageIcon className="w-10 h-10 text-gray-300" />
          )}
          <p className="text-sm text-gray-600 flex items-center gap-2">
            <Upload className="w-4 h-4" /> Clique ou arraste um arquivo
          </p>
          <input
            ref={fileRef}
            type="file"
            accept={LOGO_TYPES.join(',')}
            className="hidden"
            onChange={e => escolherArquivo(e.target.files?.[0])}
          />
        </div>

        <div className="flex flex-wrap gap-3 mt-3">
          {arquivo && (
            <button onClick={descartarNovo} className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900">
              <X className="w-4 h-4" /> Descartar novo logo
            </button>
          )}
          {!arquivo && logo_url && !removerLogo && (
            <button onClick={() => setRemoverLogo(true)} className="flex items-center gap-1 text-sm text-red-600 hover:text-red-700">
              <Trash2 className="w-4 h-4" /> Remover logo e voltar ao padrão
            </button>
          )}
          {removerLogo && (
            <button onClick={() => setRemoverLogo(false)} className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900">
              <X className="w-4 h-4" /> Manter logo atual
            </button>
          )}
        </div>
      </Section>

      <Section
        title="Cores"
        description={logoMostrado
          ? 'Sugestões geradas a partir das cores do logo. Clique para testar na prévia.'
          : 'Envie um logo para receber sugestões de cores, ou escolha uma cor manualmente.'}
      >
        {extraindo && (
          <p className="text-sm text-gray-500 flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 animate-pulse" /> Lendo as cores do logo...
          </p>
        )}
        {extracaoErro && <p className="text-sm text-amber-700 mb-3">{extracaoErro}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <PaletteCard
            nome={savedTheme ? 'Atual' : 'Padrão'}
            descricao={savedTheme ? 'Tema salvo hoje' : 'Cores originais do sistema'}
            theme={savedTheme || DEFAULT_THEME}
            selected={escolhaId === 'atual'}
            onSelect={() => escolher('atual', savedTheme || DEFAULT_THEME)}
          />
          {paletas.map((p) => (
            <PaletteCard
              key={p.id}
              nome={p.nome}
              descricao={p.descricao}
              theme={p.theme}
              selected={escolhaId === p.id}
              onSelect={() => escolher(p.id, p.theme)}
            />
          ))}
          {savedTheme && (
            <PaletteCard
              nome="Padrão"
              descricao="Cores originais do sistema"
              theme={DEFAULT_THEME}
              selected={escolhaId === 'padrao'}
              onSelect={() => escolher('padrao', DEFAULT_THEME)}
            />
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 pt-4 border-t border-gray-100">
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="color"
              value={corManual}
              onChange={(e) => {
                setCorManual(e.target.value)
                setEscolhaId('manual')
                setTemaEscolhido(buildTheme(e.target.value))
              }}
              className="w-9 h-9 rounded border border-gray-300 cursor-pointer p-0.5 bg-white"
            />
            Escolher outra cor de destaque
          </label>
          {escolhaId === 'manual' && (
            <span className="text-xs text-gray-500">
              {corManual} (o sistema ajusta a cor se o contraste do botão ficar baixo)
            </span>
          )}
        </div>
      </Section>

      <Section title="Prévia" description="Como o sistema vai ficar com o logo e as cores escolhidas.">
        <ThemePreview theme={temaEscolhido} logo={logoMostrado} nome={nomeSistema} />
      </Section>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
        <Feedback msg={msg} />
        <button onClick={salvar} disabled={!alterado || salvando} className={`${btnCls} justify-center`}>
          <Save className="w-4 h-4" /> {salvando ? 'Salvando...' : 'Salvar aparência'}
        </button>
      </div>
    </div>
  )
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function Configuracoes() {
  const { userProfile } = useAuth()
  const isSuperAdmin = userProfile?.is_super_admin === true || userProfile?.role === 'super_admin'
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [params, setParams] = useSearchParams()

  const abas = [
    { id: 'conta', label: 'Minha conta', icon: User },
    ...(isSuperAdmin ? [{ id: 'aparencia', label: 'Aparência', icon: Palette }] : []),
  ]
  const abaAtiva = abas.some(a => a.id === params.get('aba')) ? params.get('aba') : 'conta'

  return (
    <div className="min-h-screen bg-ea-surface">
      <Header sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

      <main className="p-4 md:p-6 lg:p-8">
        <div className="max-w-3xl mx-auto">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-ea-dark mb-1">Configuração</h1>
            <p className="text-gray-600">
              {isSuperAdmin ? 'Sua conta e a aparência do sistema.' : 'Dados da sua conta.'}
            </p>
          </div>

          {abas.length > 1 && (
            <div className="flex gap-1 border-b border-gray-200 mb-6">
              {abas.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setParams({ aba: id })}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors ${
                    abaAtiva === id
                      ? 'border-ea-accent text-ea-dark'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {label}
                </button>
              ))}
            </div>
          )}

          {abaAtiva === 'aparencia' ? <Aparencia /> : <MinhaConta />}
        </div>
      </main>
    </div>
  )
}
