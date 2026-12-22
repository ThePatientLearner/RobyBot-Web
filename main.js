// Web de RobyBot: busca la última versión publicada, prepara las descargas y, al descargar,
// da las gracias con los pasos de instalación y el botón de apoyo.
(() => {
  const cfg = window.ROBYBOT || {}
  const repo = cfg.repo || 'ThePatientLearner/Robby-descargas'
  const releasesPage = `https://github.com/${repo}/releases/latest`
  const $ = (sel, root = document) => root.querySelector(sel)
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  document.documentElement.classList.add('js')

  // ── Qué equipo es ────────────────────────────────────────────────────────
  function detectOS() {
    const ua = navigator.userAgent || ''
    const platform = navigator.userAgentData?.platform || navigator.platform || ''
    if (/Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(platform) && navigator.maxTouchPoints > 1)) return null
    if (/Mac/i.test(platform)) return 'mac'
    if (/Win/i.test(platform)) return 'win'
    return null
  }
  const os = detectOS()
  const OS_NAME = { mac: 'Mac', win: 'Windows' }
  const downloads = { mac: null, win: null } // { url, name, size }

  // ── Última versión (API pública de GitHub; se guarda diez minutos) ───────
  const megas = bytes => `${Math.round(bytes / 1048576)} MB`
  const day = iso => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

  async function latestRelease() {
    const key = `robybot-release:${repo}`
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
      if (saved && Date.now() - saved.at < 600000) return saved.data
    } catch {}
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
    if (!res.ok) throw new Error(`GitHub respondió ${res.status}`)
    const json = await res.json()
    const data = {
      version: String(json.tag_name || '').replace(/^v/, ''),
      date: json.published_at,
      notes: String(json.body || '').trim(),
      assets: (json.assets || []).map(a => ({ name: a.name, size: a.size, url: a.browser_download_url }))
    }
    try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data })) } catch {}
    return data
  }

  // Solo se aceptan direcciones del propio repositorio de descargas.
  const trusted = url => typeof url === 'string' && url.startsWith(`https://github.com/${repo}/releases/download/`)
  const pick = (assets, ...patterns) => {
    for (const pattern of patterns) {
      const found = assets.find(a => pattern.test(a.name) && trusted(a.url))
      if (found) return found
    }
    return null
  }

  function showRelease(release) {
    downloads.mac = pick(release.assets, /mac-arm64\.dmg$/i, /mac-arm64\.zip$/i)
    downloads.win = pick(release.assets, /win-x64\.(exe|msi)$/i, /win-x64\.zip$/i)
    if (!release.version) return
    $$('[data-version]').forEach(el => (el.textContent = `v${release.version}`))
    $$('[data-version-line]').forEach(el => (el.textContent = `Versión ${release.version}${release.date ? ` · ${day(release.date)}` : ''}`))
    const notes = release.notes.split(/\r?\n/).find(line => line.trim())?.replace(/^[#*\-\s]+/, '').trim()
    const notesEl = $('[data-release-notes]')
    if (notesEl && notes) notesEl.textContent = `Novedad de esta versión: ${notes.length > 220 ? `${notes.slice(0, 217)}…` : notes}`
    for (const key of ['mac', 'win']) {
      const file = downloads[key]
      if (!file) continue
      $$(`[data-download="${key}"]`).forEach(a => (a.href = file.url))
      const meta = $(`[data-meta="${key}"]`)
      if (meta) meta.textContent = `${file.name.split('.').pop().toLowerCase() === 'dmg' ? 'Instalador .dmg' : 'Archivo .zip'} · ${megas(file.size)} · v${release.version}`
    }
  }

  // ── Botones de descarga ──────────────────────────────────────────────────
  if (os) {
    const label = os === 'win' ? 'Descargar para Windows (beta)' : 'Descargar gratis para Mac'
    $$('[data-download-label]').forEach(el => (el.textContent = label))
    const mine = $(`.dl[data-os="${os}"]`)
    if (mine) {
      mine.classList.add('mine')
      $('.dl-tag', mine).hidden = false
    }
  }

  const STEPS = {
    mac: [
      'Abre el archivo .dmg y arrastra RobyBot a la carpeta Aplicaciones.',
      'Abre RobyBot. La primera vez macOS avisará: ve a Ajustes del Sistema → Privacidad y seguridad y pulsa «Abrir igualmente».',
      'Conecta tu IA en Ajustes → Proveedores y crea tu primer bot.'
    ],
    win: [
      'Descomprime el .zip entero en una carpeta.',
      'Abre Robby.exe desde la carpeta que acabas de extraer.',
      'Conecta tu IA en Ajustes → Proveedores y crea tu primer bot.'
    ]
  }
  const thanks = $('#thanks')

  function openThanks(key, url) {
    const file = downloads[key]
    $('#thanks-file').textContent = file ? `${file.name} · ${megas(file.size)}` : `RobyBot para ${OS_NAME[key]}`
    $('#thanks-steps').replaceChildren(...STEPS[key].map(text => Object.assign(document.createElement('li'), { textContent: text })))
    const retry = $('#thanks-retry')
    retry.href = url
    if (!file) Object.assign(retry, { target: '_blank', rel: 'noopener' })
    if (typeof thanks.showModal === 'function' && !thanks.open) thanks.showModal()
  }

  function startDownload(key, link, event) {
    const file = downloads[key]
    const url = file ? file.url : releasesPage
    if (file) {
      // GitHub sirve el instalable como descarga: la página se queda donde está.
      if (link.dataset.download === 'auto') {
        event.preventDefault()
        location.href = url
      }
    } else {
      // Sin datos de la versión (sin conexión con GitHub): se abre la página de versiones aparte.
      event.preventDefault()
      window.open(url, '_blank', 'noopener')
    }
    openThanks(key, url)
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('[data-download]')
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return
    const key = link.dataset.download === 'auto' ? os : link.dataset.download
    if (!key) return // móvil u otro sistema: el enlace baja a la sección de descargas
    startDownload(key, link, event)
  })

  // Vista previa del aviso sin descargar nada: añade ?aviso=mac o ?aviso=win a la dirección.
  const preview = new URLSearchParams(location.search).get('aviso')
  latestRelease().then(showRelease).catch(() => {
    const known = $('.brand-version [data-version]').textContent
    $$('[data-version-line]').forEach(el => (el.textContent = `Última versión comprobada: ${known}`))
    $('[data-release-notes]').textContent = 'Consulta en GitHub si hay una versión más reciente.'
  }).finally(() => {
    if (STEPS[preview]) openThanks(preview, downloads[preview]?.url || releasesPage)
  })

  // ── Aportaciones ────────────────────────────────────────────────────────────
  const support = $('#support')
  const other = $('.support-other')
  const form = $('#support-form')
  const amount = $('#support-amount')

  function paypalLink(value) {
    const url = new URL('https://www.paypal.com/cgi-bin/webscr')
    url.search = new URLSearchParams({
      cmd: '_xclick', business: cfg.paypalMerchant, currency_code: 'EUR', amount: value,
      item_name: 'Apoyo voluntario al desarrollo de RobyBot', no_shipping: '1', lc: 'ES'
    })
    return url.href
  }

  function showOther(show) {
    form.hidden = !show
    other.setAttribute('aria-expanded', String(show))
    if (show) amount.focus()
  }

  if (/^[2-9A-HJ-NP-Z]{13}$/.test(cfg.paypalMerchant)) {
    $$('[data-amount]', support).forEach(link => {
      link.href = paypalLink(link.dataset.amount)
    })
    $$('[data-donate]').forEach(link => {
      link.setAttribute('aria-haspopup', 'dialog')
      link.addEventListener('click', event => {
        event.preventDefault()
        form.reset()
        amount.setCustomValidity('')
        showOther(false)
        support.showModal()
        support.scrollTop = 0
      })
    })
    other.addEventListener('click', () => showOther(form.hidden))
    amount.addEventListener('input', () => amount.setCustomValidity(''))
    form.addEventListener('submit', event => {
      event.preventDefault()
      const value = amount.value.trim().replace(',', '.')
      if (!/^(?:\d+|\d*\.\d{1,2})$/.test(value) || !/[1-9]/.test(value)) {
        amount.setCustomValidity('Escribe un importe positivo con un máximo de dos decimales.')
        amount.reportValidity()
        return
      }
      const [euros, cents = ''] = value.split('.')
      const normalized = (euros.replace(/^0+/, '') || '0') + '.' + cents.padEnd(2, '0')
      window.open(paypalLink(normalized), '_blank', 'noopener,noreferrer')
    })
  } else {
    $$('[data-donate]').forEach(link => { link.hidden = true })
  }

  // ── Niveles de permiso ───────────────────────────────────────────────────
  const LEVELS = [
    { text: 'Un chat y nada más. El bot no toca tu equipo.', items: [['no', 'Sin archivos'], ['no', 'Sin comandos'], ['no', 'Sin navegador'], ['ok', 'Ideal para pensar, escribir y preguntar']] },
    { text: 'Puede mirar, pero te pregunta antes de cambiar nada.', items: [['ok', 'Lee archivos y navega'], ['ask', 'Pide permiso para editar archivos'], ['ask', 'Pide permiso para ejecutar comandos'], ['ask', 'Pide permiso para actuar en webs']] },
    { text: 'Trabaja libre dentro de su carpeta y pregunta lo demás.', items: [['ok', 'Edita los archivos de su carpeta'], ['ok', 'Lee y navega'], ['ask', 'Pide permiso para comandos'], ['ask', 'Pide permiso fuera de su carpeta']] },
    { text: 'Avanza solo; un revisor vigila lo delicado.', items: [['ok', 'Lee y edita su carpeta directamente'], ['ok', 'Ejecuta los comandos rutinarios'], ['ask', 'Un revisor comprueba lo no rutinario'], ['ask', 'Te pregunta si hace falta tu decisión']] },
    { text: 'Autonomía completa, con vigilancia de seguridad.', items: [['ok', 'Edita, compila, prueba y publica'], ['ok', 'Trabaja sin interrumpirte'], ['ask', 'Revisa intrusiones y fugas de datos'], ['ask', 'Vigila el acceso a contraseñas y sesiones']] }
  ]
  const tabs = $$('.level-tabs [role="tab"]')
  function showLevel(index) {
    const level = LEVELS[index]
    tabs.forEach((tab, i) => tab.setAttribute('aria-selected', String(i === index)))
    $('#level-fill').style.width = `${(index + 1) * 20}%`
    $('#level-text').textContent = level.text
    $('#level-list').replaceChildren(...level.items.map(([kind, text]) => Object.assign(document.createElement('li'), { className: kind, textContent: text })))
  }
  tabs.forEach((tab, i) => tab.addEventListener('click', () => showLevel(i)))
  if (tabs.length) showLevel(1)

  // ── Movimiento ───────────────────────────────────────────────────────────
  const nav = $('#nav')
  const frame = $('.shot-frame')
  function onScroll() {
    nav.classList.toggle('stuck', scrollY > 24)
    if (frame && !calm && innerWidth > 720) {
      // La captura se endereza según sube por la pantalla.
      const box = frame.getBoundingClientRect()
      const progress = Math.min(1, Math.max(0, 1 - (box.top - innerHeight * 0.25) / (innerHeight * 0.6)))
      frame.style.setProperty('--rx', `${(9 * (1 - progress)).toFixed(2)}deg`)
    }
  }
  addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  $$('.bento, .trust, .downloads, .faq').forEach(group => $$('.reveal', group).forEach((el, i) => el.style.setProperty('--d', `${Math.min(i, 6) * 70}ms`)))
  $$('.hero .reveal').forEach((el, i) => el.style.setProperty('--d', `${i * 90}ms`))
  if ('IntersectionObserver' in window && !calm) {
    const seen = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('in')
        seen.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
    $$('.reveal').forEach(el => seen.observe(el))
  } else {
    $$('.reveal').forEach(el => el.classList.add('in'))
  }

  // Brillo que sigue al puntero en las tarjetas.
  $$('.card').forEach(card => card.addEventListener('pointermove', event => {
    const box = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${event.clientX - box.left}px`)
    card.style.setProperty('--my', `${event.clientY - box.top}px`)
  }))

  // ── Demostración: la misma conversación cambia de proveedor de IA ────────
  const demo = $('#demo')
  if (demo) {
    const body = $('#demo-body')
    const NAMES = { claude: 'Claude', gpt: 'ChatGPT', gemini: 'Gemini', ollama: 'Ollama · local' }
    const STEPS_DEMO = [
      { p: 'claude', ask: 'Resume este contrato en tres puntos.', reply: 'Plazo de 12 meses, pago a 30 días y renovación automática.' },
      { p: 'gpt', ask: 'Redacta un correo para el cliente con eso.', reply: '«Hola, Marta: te resumo las condiciones del contrato en tres puntos…»' },
      { p: 'gemini', ask: 'Tradúcelo al inglés.', reply: '“Hi Marta, here is a three-point summary of the contract terms…”' },
      { p: 'ollama', ask: 'Guárdalo en mis notas.', reply: 'Guardado en tus notas, con un modelo que corre en tu equipo.' }
    ]
    const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text || '' })
    const add = node => {
      body.append(node)
      while (body.children.length > 7) body.firstElementChild.remove()
      return node
    }
    const botMsg = (p, text) => {
      const msg = el('div', `demo-msg bot p-${p}`)
      msg.append(el('em', '', NAMES[p]), el('span', '', text))
      return msg
    }
    const setProvider = p => {
      demo.dataset.p = p
      $('#demo-name').textContent = NAMES[p].split(' ·')[0]
      $$('.demo-menu li', demo).forEach(li => li.classList.toggle('on', li.dataset.p === p))
    }

    if (calm) {
      // Sin animaciones: se enseña la conversación ya hecha, con sus cambios de proveedor.
      for (const step of STEPS_DEMO.slice(0, 3)) add(el('div', 'demo-msg me', step.ask)), add(botMsg(step.p, step.reply))
      setProvider('gemini')
    } else {
      let run = 0 // cada arranque invalida al anterior
      let visible = false
      const wait = (ms, id) => new Promise((resolve, reject) => setTimeout(() => (id === run && visible ? resolve() : reject(new Error('parado'))), ms))
      async function play(id) {
        body.replaceChildren()
        setProvider(STEPS_DEMO[0].p)
        for (;;) {
          for (const [index, step] of STEPS_DEMO.entries()) {
            if (index > 0 || body.children.length) {
              demo.classList.add('picking')
              await wait(650, id)
              $$('.demo-menu li', demo).forEach(li => li.classList.toggle('on', li.dataset.p === step.p))
              await wait(700, id)
              setProvider(step.p)
              demo.classList.remove('picking')
              add(el('div', `demo-switch p-${step.p}`, `Ahora responde ${NAMES[step.p]}`))
              await wait(650, id)
            }
            add(el('div', 'demo-msg me', step.ask))
            await wait(750, id)
            const msg = add(botMsg(step.p, ''))
            const text = msg.lastElementChild
            const dots = el('span', 'typing')
            dots.append(el('i'), el('i'), el('i'))
            text.replaceWith(dots)
            await wait(1100, id)
            dots.replaceWith(text)
            for (let i = 1; i <= step.reply.length; i += 2) {
              text.textContent = step.reply.slice(0, i + 1)
              await wait(22, id)
            }
            await wait(1700, id)
          }
          await wait(1400, id)
          body.classList.add('clearing')
          await wait(550, id)
          body.classList.remove('clearing')
          body.replaceChildren()
        }
      }
      // Solo corre mientras se ve: al salir de la pantalla se para y al volver empieza de nuevo.
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        run++
        demo.classList.remove('picking')
        if (visible) play(run).catch(() => {})
      }, { threshold: 0.25 }).observe(demo)
    }
  }
})()
