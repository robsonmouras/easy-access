/** @type {import('tailwindcss').Config} */

// As cores vêm de variáveis CSS (canais RGB) definidas em src/index.css
// e sobrescritas em tempo real pelo tema salvo em Configuração > Aparência.
const v = (name) => `rgb(var(--ea-${name}) / <alpha-value>)`

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'ea-primary':      v('primary'),      // escuro: textos, nav, item ativo
        'ea-secondary':    v('secondary'),    // branco
        'ea-accent':       v('accent'),       // cor da marca: botões, destaques
        'ea-accent-dark':  v('accent-dark'),  // hover do accent
        'ea-on-accent':    v('on-accent'),    // texto sobre o accent
        'ea-surface':      v('surface'),      // fundo das páginas
        'ea-dark':         v('dark'),         // títulos
        'ea-neutral-800':  v('neutral-800'),
        'ea-neutral-600':  v('neutral-600'),
        'ea-border':       v('border'),       // borda suave
      },
    },
  },
  plugins: [],
}
