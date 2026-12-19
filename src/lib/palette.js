// Extração de cores do logo e geração de paletas do tema.
// Tudo roda no navegador, sem dependências. Trabalha em OKLCH para
// mudar claridade e saturação sem distorcer o tom da marca.

// ─── Conversões sRGB <-> OKLCH ───────────────────────────────────────────────

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

export function rgbToOklch([r, g, b]) {
  const lr = toLinear(r / 255), lg = toLinear(g / 255), lb = toLinear(b / 255)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
  const C = Math.hypot(A, B)
  let H = (Math.atan2(B, A) * 180) / Math.PI
  if (H < 0) H += 360
  return { l: L, c: C, h: H }
}

function oklchToRgbRaw({ l, c, h }) {
  const hr = (h * Math.PI) / 180
  const A = c * Math.cos(hr), B = c * Math.sin(hr)
  const l_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s_ = (l - 0.0894841775 * A - 1.2914855480 * B) ** 3
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_,
  ]
}

const inGamut = (rgb) => rgb.every((v) => v >= -0.0001 && v <= 1.0001)

// Converte para RGB; se a cor sair do espaço sRGB, reduz a saturação até caber
export function oklchToRgb(color) {
  let { l, c, h } = color
  l = Math.min(1, Math.max(0, l))
  let raw = oklchToRgbRaw({ l, c, h })
  if (!inGamut(raw)) {
    let lo = 0, hi = c
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2
      if (inGamut(oklchToRgbRaw({ l, c: mid, h }))) lo = mid
      else hi = mid
    }
    raw = oklchToRgbRaw({ l, c: lo, h })
  }
  return raw.map((v) => Math.round(Math.min(1, Math.max(0, toGamma(Math.min(1, Math.max(0, v))))) * 255))
}

export const rgbToHex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('')
export const hexToRgb = (hex) => {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
}
const oklchToHex = (c) => rgbToHex(oklchToRgb(c))

// ─── Contraste (WCAG 2) ──────────────────────────────────────────────────────

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => toLinear(v / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(hexA, hexB) {
  const a = luminance(hexToRgb(hexA)), b = luminance(hexToRgb(hexB))
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

// ─── Extração das cores do logo ──────────────────────────────────────────────

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível ler a imagem do logo.'))
    img.src = src
  })

/**
 * Lê o logo e devolve até `max` cores de marca, da mais relevante para a menos.
 * Ignora transparência, fundos quase brancos/pretos e cinzas.
 * Retorna [] quando o logo é monocromático.
 */
export async function extractBrandColors(src, max = 4) {
  const img = await loadImage(src)
  const size = 96
  const w = img.naturalWidth || size, h = img.naturalHeight || size
  const scale = size / Math.max(w, h)
  const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale))

  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, cw, ch)
  const { data } = ctx.getImageData(0, 0, cw, ch)

  // Agrupa por faixa de matiz (24 faixas de 15°), pesando pela saturação
  const bins = Array.from({ length: 24 }, () => ({ w: 0, l: 0, c: 0, x: 0, y: 0 }))
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    const col = rgbToOklch([data[i], data[i + 1], data[i + 2]])
    if (col.l > 0.95 || col.l < 0.12 || col.c < 0.04) continue
    const bin = bins[Math.floor(col.h / 15) % 24]
    const weight = col.c
    bin.w += weight
    bin.l += col.l * weight
    bin.c += col.c * weight
    const hr = (col.h * Math.PI) / 180
    bin.x += Math.cos(hr) * weight
    bin.y += Math.sin(hr) * weight
  }

  const total = bins.reduce((s, b) => s + b.w, 0)
  if (total === 0) return []

  const colors = bins
    .filter((b) => b.w / total > 0.04)
    .sort((a, b) => b.w - a.w)
    .map((b) => {
      let hue = (Math.atan2(b.y, b.x) * 180) / Math.PI
      if (hue < 0) hue += 360
      return { l: b.l / b.w, c: b.c / b.w, h: hue }
    })

  // Junta tons muito próximos (menos de 25° de distância)
  const unique = []
  for (const c of colors) {
    if (!unique.some((u) => Math.min(Math.abs(u.h - c.h), 360 - Math.abs(u.h - c.h)) < 25)) unique.push(c)
  }
  return unique.slice(0, max).map(oklchToHex)
}

// ─── Geração do tema ─────────────────────────────────────────────────────────

export const TOKENS = [
  'primary', 'secondary', 'accent', 'accent-dark', 'on-accent',
  'surface', 'dark', 'neutral-800', 'neutral-600', 'border',
]

export const DEFAULT_THEME = {
  primary: '#1d1d1d',
  secondary: '#ffffff',
  accent: '#cc9966',
  'accent-dark': '#b8874f',
  'on-accent': '#ffffff',
  surface: '#f8f7f3',
  dark: '#0d0d0d',
  'neutral-800': '#1c1c1c',
  'neutral-600': '#666666',
  border: '#e7e0cf',
}

/**
 * Monta todos os tokens a partir de uma cor de destaque.
 * mode 'auto':  mantém a cor e escolhe texto branco ou escuro, o que tiver mais contraste
 * mode 'white': escurece a cor até o texto branco ter contraste 4,5:1
 * soft:         reduz a saturação (versão sóbria)
 */
export function buildTheme(accentHex, { mode = 'auto', soft = false } = {}) {
  const base = rgbToOklch(hexToRgb(accentHex))
  const hue = base.h
  const tint = Math.min(base.c, 0.2)

  const primary = oklchToHex({ l: 0.24, c: Math.min(0.025, tint * 0.25), h: hue })
  const dark = oklchToHex({ l: 0.17, c: Math.min(0.015, tint * 0.15), h: hue })

  let accent = { ...base, c: soft ? base.c * 0.55 : base.c }
  let onAccent

  if (mode === 'white') {
    while (contrast(oklchToHex(accent), '#ffffff') < 4.5 && accent.l > 0.2) accent.l -= 0.01
    onAccent = '#ffffff'
  } else {
    const hex = oklchToHex(accent)
    onAccent = contrast(hex, '#ffffff') >= contrast(hex, dark) ? '#ffffff' : dark
    // Se nem assim chegar a 4,5:1, ajusta a claridade na direção certa
    while (contrast(oklchToHex(accent), onAccent) < 4.5 && accent.l > 0.2 && accent.l < 0.95) {
      accent.l += onAccent === '#ffffff' ? -0.01 : 0.01
    }
  }

  const accentHexFinal = oklchToHex(accent)
  const accentDark = oklchToHex({ ...accent, l: accent.l + (onAccent === '#ffffff' ? -0.07 : -0.06) })

  return {
    primary,
    secondary: '#ffffff',
    accent: accentHexFinal,
    'accent-dark': accentDark,
    'on-accent': onAccent,
    surface: oklchToHex({ l: 0.976, c: Math.min(0.008, tint * 0.06), h: hue }),
    dark,
    'neutral-800': oklchToHex({ l: 0.23, c: 0.008, h: hue }),
    'neutral-600': '#666666',
    border: oklchToHex({ l: 0.91, c: Math.min(0.03, tint * 0.2), h: hue }),
  }
}

// Gira o matiz de uma cor (usado quando o logo tem só uma cor)
const shiftHue = (hex, deg) => {
  const c = rgbToOklch(hexToRgb(hex))
  return oklchToHex({ ...c, h: (c.h + deg + 360) % 360 })
}

// Cores sugeridas quando o logo é preto e branco
const NEUTRAL_SUGGESTIONS = ['#2b2b2b', '#2563eb', '#0f766e', '#b45309']

/** Gera 4 paletas a partir das cores extraídas do logo */
export function suggestPalettes(brandColors) {
  if (!brandColors.length) {
    return [
      { id: 'grafite', nome: 'Grafite', descricao: 'Logo sem cor: tema neutro', theme: buildTheme(NEUTRAL_SUGGESTIONS[0]) },
      { id: 'azul', nome: 'Azul', descricao: 'Sugestão de destaque', theme: buildTheme(NEUTRAL_SUGGESTIONS[1]) },
      { id: 'verde', nome: 'Verde', descricao: 'Sugestão de destaque', theme: buildTheme(NEUTRAL_SUGGESTIONS[2]) },
      { id: 'ambar', nome: 'Âmbar', descricao: 'Sugestão de destaque', theme: buildTheme(NEUTRAL_SUGGESTIONS[3]) },
    ]
  }

  const [c1, c2] = brandColors
  return [
    { id: 'fiel', nome: 'Fiel à marca', descricao: 'Cor principal do logo', theme: buildTheme(c1) },
    { id: 'contraste', nome: 'Alto contraste', descricao: 'Cor do logo, mais escura, com texto branco', theme: buildTheme(c1, { mode: 'white' }) },
    c2
      ? { id: 'secundaria', nome: 'Segunda cor', descricao: 'Segunda cor do logo', theme: buildTheme(c2) }
      : { id: 'vizinha', nome: 'Tom vizinho', descricao: 'Variação próxima da cor do logo', theme: buildTheme(shiftHue(c1, 30)) },
    { id: 'sobria', nome: 'Sóbria', descricao: 'Cor do logo menos saturada', theme: buildTheme(c1, { soft: true }) },
  ]
}

// ─── Aplicação ───────────────────────────────────────────────────────────────

/** Converte o tema em variáveis CSS (canais RGB), prontas para style={} ou :root */
export function themeToCssVars(theme) {
  const vars = {}
  for (const t of TOKENS) {
    const hex = theme?.[t]
    if (hex) vars[`--ea-${t}`] = hexToRgb(hex).join(' ')
  }
  return vars
}

export function applyThemeToRoot(theme) {
  const root = document.documentElement
  if (!theme) {
    TOKENS.forEach((t) => root.style.removeProperty(`--ea-${t}`))
    return
  }
  Object.entries(themeToCssVars(theme)).forEach(([k, v]) => root.style.setProperty(k, v))
}
