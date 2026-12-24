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
    const openSupport = () => {
      form.reset()
      amount.setCustomValidity('')
      showOther(false)
      if (!support.open) support.showModal()
      support.scrollTop = 0
    }
    $$('[data-donate]').forEach(link => {
      link.setAttribute('aria-haspopup', 'dialog')
      link.addEventListener('click', event => {
        event.preventDefault()
        openSupport()
      })
    })
    // La app enlaza a …/robybot/#donar: la ventana de apoyo sale ya abierta.
    const fromLink = () => location.hash === '#donar' && openSupport()
    window.addEventListener('hashchange', fromLink)
    fromLink()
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

// Galaxia de Roby. Se prepara el polvo una vez y se proyecta el disco inclinado en cada fotograma.
;(() => {
  const canvas = document.querySelector('.galaxy')
  const ctx = canvas?.getContext('2d')
  if (!ctx) return
  const scene = canvas.parentElement
  const roby = scene.querySelector('.hero-roby')
  const face = scene.querySelector('.roby-face')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const tau = 2 * Math.PI
  const clamp = x => Math.max(0, Math.min(1, x))
  const mix = (a, b, t) => a + (b - a) * t
  let seed = 193
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const spiral = r => 4.8 * Math.log(1 + r * 2.8) - 5.5

  function nebula(size) {
    const layer = document.createElement('canvas')
    layer.width = layer.height = size
    const c = layer.getContext('2d')
    const pixels = c.createImageData(size, size)
    const grid = Float32Array.from({ length: 65536 }, random)
    function noise(x, y) {
      const i = Math.floor(x), j = Math.floor(y)
      const u = x - i, v = y - j
      const k = (i + j * 256) & 65535
      return mix(mix(grid[k], grid[(k + 1) & 65535], u),
        mix(grid[(k + 256) & 65535], grid[(k + 257) & 65535], u), v)
    }
    for (let i = 0; i < size * size; i++) {
      const x = 2 * (i % size) / size - 1
      const y = 2 * Math.floor(i / size) / size - 1
      const r = Math.sqrt(x*x + y*y)
      if (r > 1) continue
      const a = Math.atan2(y, x)
      const dust = noise(x*8, y*8) * .46 + noise(x*24, y*24) * .28 +
        noise(x*65, y*65) * .17 + noise(x*160, y*160) * .09
      const phase = a - spiral(r) + (dust - .5) * 1.65
      const arm = .5 + .5 * Math.cos(phase * 2)
      const lane = .5 + .5 * Math.cos(phase * 6 + r*6)
      const density = (.12 + arm**3 * .87 + lane**5 * .35) * (.04 + dust*dust*3.5)
      const f = density * clamp(1.5 - r*1.39) * (.58 + .72 * random())
      const blue = clamp(.4 + Math.sin(a + r*2.7) * .66 + (dust - .5))
      const core = Math.exp(-r*r*14)
      pixels.data[i*4] = f * (20 + 84*blue) + core*65
      pixels.data[i*4+1] = f * (151 - 99*blue) + core*134
      pixels.data[i*4+2] = f * (215 + 40*blue) + core*165
      pixels.data[i*4+3] = 255 * clamp((1 - r) * 2.45)**2
    }
    c.putImageData(pixels, 0, 0)
    return layer
  }

  // Destellos con núcleo blanco, halo y puntas de difracción.
  function flare(color) {
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 96
    const c = sprite.getContext('2d')
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(.045, '#ffffff')
    g.addColorStop(.1, color + 'e0')
    g.addColorStop(.24, color + '50')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
    c.translate(48, 48)
    c.fillStyle = '#d7fdffca'
    for (let i = 0; i < 4; i++) {
      c.beginPath()
      c.moveTo(-2, 0)
      c.lineTo(0, i % 2 ? 40 : 30)
      c.lineTo(2, 0)
      c.fill()
      c.rotate(Math.PI / 2)
    }
    return sprite
  }
  const flares = ['#52fded', '#65adff', '#bd8afe', '#ffc489'].map(flare)
  const stars = Array.from({ length: 2800 }, (_, i) => {
    const r = .1 + random() * .85
    const a = spiral(r) + (i % 2) * Math.PI + (random() + random() - 1) * 1.06
    return {
      r, a, far: i % 6 === 0, u: random() - .5, v: random() - .5,
      z: random() - .5, size: .45 + random()**4 * 1.55,
      flare: i % 67 === 0 ? flares[i % 4] : null
    }
  })
  let w, h, radius, disk, frame, last, visible = false, t = 0
  let touchUntil = 0, smileUntil = 0, near = false
  const hand = scene.querySelector('.roby-hand-r')
  let px = 0, py = 0, x = 0, y = 0, active = false, power = 0
  const trail = [], waves = []
  function light(sprite, x, y, size, alpha) {
    ctx.globalAlpha = clamp(alpha)
    ctx.drawImage(sprite, x - size/2, y - size/2, size, size)
  }
  function draw(now) {
    frame = 0
    const dt = last ? Math.min((now - last) / 1000, .05) : 0
    last = now
    t += dt
    if (touchUntil && now > touchUntil) { active = false; touchUntil = 0 }
    if (smileUntil && now > smileUntil) {
      roby.classList.remove('happy')
      smileUntil = 0
    }
    const ease = 1 - Math.exp(-dt * 10)
    power = mix(power, active ? 1 : 0, ease)
    x = mix(x, px, ease)
    y = mix(y, py, ease)
    const aimX = Math.tanh(x / (w * .18)) * power
    const aimY = Math.tanh(y / (h * .29)) * power
    face.setAttribute('transform', 'translate(' + 6*aimX + ' ' + 5*aimY + ')')
    roby.style.transform = 'translate(' + aimX*14 + 'px,' + aimY*8 + 'px) rotate(' + aimX*7 + 'deg)'
    const spin = t*.068 + aimX*.29
    const tilt = -.108 + aimX*.054
    const depth = h * (.46 + .08*aimY) / radius
    const co = Math.cos(tilt), si = Math.sin(tilt)
    ctx.clearRect(-w/2, -h/2, w, h)
    ctx.globalCompositeOperation = 'lighter'
    ctx.save()
    ctx.rotate(tilt)
    ctx.scale(1, depth)
    ctx.rotate(spin)
    ctx.globalAlpha = .84
    ctx.drawImage(disk, -radius, -radius, radius*2, radius*2)
    ctx.restore()

    // Satélites con órbitas de distinta inclinación.
    for (let i = 0; i < 3; i++) {
      const rx = radius * [.49,.73,.86][i], ry = h * [.2,.28,.31][i]
      const angle = tilt + [.12,-.05,.17][i]
      const a = t * (.37 - i*.07) + i*2.42 + .48 + aimX*.48
      ctx.save()
      ctx.rotate(angle)
      ctx.globalAlpha = .24
      ctx.lineWidth = .8
      ctx.strokeStyle = ['#58f5ff','#7ba8ff','#b599ff'][i]
      ctx.beginPath()
      ctx.ellipse(0, 0, rx, ry, 0, 0, tau)
      ctx.stroke()
      for (let j = 1; j <= 12; j++) {
        ctx.globalAlpha = (13-j) * .06
        ctx.lineWidth = 2 - j*.11
        ctx.beginPath()
        ctx.ellipse(0, 0, rx, ry, 0, a - j*.037, a - (j-1)*.037)
        ctx.stroke()
      }
      light(flares[i], rx*Math.cos(a), ry*Math.sin(a), 51 + 14*Math.sin(a), 1)
      ctx.restore()
    }

    const reach = Math.min(125, w*.2)
    ctx.fillStyle = '#b6eaff'
    const count = Math.min(stars.length, Math.round(w * 3.2))
    for (let i = 0; i < count; i++) {
      const s = stars[i]
      const a = s.a + spin + t * .045 * (1-s.r)
      const u = radius*s.r*Math.cos(a), v = radius*s.r*Math.sin(a)*depth
      let sx = s.far ? s.u*w - aimX*27*s.z : u*co - v*si
      let sy = s.far ? s.v*h - aimY*19*s.z : u*si + v*co + s.z*h*.11
      let brightness = (.54 + .32*Math.sin(i + t*(1+s.r))) * (s.far ? .75 : clamp((1-s.r)*2.8))
      if (power > .01) {
        const dx = sx - x, dy = sy - y
        const d = Math.sqrt(dx*dx + dy*dy)
        if (d < reach) {
          const push = (1 - d/reach)**2 * power
          sx += (dx - dy*.72) * push * 2.5
          sy += (dy + dx*.72) * push * 2.5
          brightness += push * 1.6
        }
      }
      for (const wave of waves) {
        const dx = sx - wave.x, dy = sy - wave.y
        const d = Math.sqrt(dx*dx + dy*dy) || 1
        const f = clamp(1 - Math.abs(d - wave.r)/52) * wave.alpha
        sx += dx/d*f*24
        sy += dy/d*f*24
        brightness += f
      }
      if (s.flare) light(s.flare, sx, sy, 10 + s.size*16, brightness)
      else {
        ctx.globalAlpha = clamp(brightness)
        ctx.fillRect(sx, sy, s.size, s.size)
      }
    }

    // El puntero deja una estela corta. Un toque genera un frente de luz.
    for (const wave of waves) {
      ctx.globalAlpha = wave.alpha * .85
      ctx.strokeStyle = '#7ce9ff'
      ctx.lineWidth = 1 + wave.alpha
      ctx.beginPath()
      ctx.arc(wave.x, wave.y, wave.r, 0, tau)
      ctx.stroke()
      wave.r += dt * (radius + 150)
      wave.alpha -= dt * 1.2
    }
    while (waves.length && waves[0].alpha <= 0) waves.shift()
    for (const p of trail) {
      light(flares[p.color], p.x, p.y, 3 + p.life*16, p.life)
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.life -= dt*1.65
    }
    while (trail.length && trail[0].life <= 0) trail.shift()
    if (power > .01) light(flares[0], px, py, 86, power)
    if (!motion.matches && visible && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function sync() {
    cancelAnimationFrame(frame)
    last = 0
    if (!visible || document.hidden) return
    w = scene.clientWidth
    h = scene.clientHeight
    if (!w || !h) return
    radius = Math.max(245, w*.456)
    const scale = Math.min(2, devicePixelRatio)
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    ctx.setTransform(scale, 0, 0, scale, canvas.width/2, canvas.height/2)
    disk ??= nebula(w < 600 ? 640 : 1024)
    if (motion.matches) {
      roby.classList.remove('happy')
      hand.getAnimations().forEach(a => a.cancel())
      active = false
      power = 0
      waves.length = trail.length = 0
    }
    frame = requestAnimationFrame(draw)
  }
  function point(e) {
    const rect = scene.getBoundingClientRect()
    px = e.clientX - rect.left - rect.width/2
    py = e.clientY - rect.top - rect.height/2
    if (!active) { x = px; y = py }
    const over = Math.hypot(px, py) < roby.clientWidth * .46
    if (over && (!near || !active) && !smileUntil) {
      hand.animate([
        { transform: 'none' },
        { transform: 'translate(18px,-42px) rotate(15deg)' },
        { transform: 'translate(10px,-46px) rotate(-12deg)' },
        { transform: 'translate(18px,-42px) rotate(15deg)' },
        { transform: 'none' }
      ], { duration: 920, easing: 'ease-in-out' })
      smileUntil = performance.now() + 920
      roby.classList.add('happy')
    }
    near = over
    touchUntil = 0
    active = true
  }
  scene.addEventListener('pointermove', e => {
    if (motion.matches || !e.isPrimary) return
    point(e)
    if (trail.length < 72) trail.push({ x: px, y: py, life: 1, color: trail.length % 3,
      vx: (random()-.5)*95, vy: (random()-.5)*95 })
  })
  scene.addEventListener('pointerdown', e => {
    if (motion.matches || !e.isPrimary || e.button !== 0) return
    point(e)
    if (waves.length < 3) waves.push({ x: px, y: py, r: 1, alpha: 1 })
    if (near && trail.length < 100) {
      smileUntil = performance.now() + 900
      roby.classList.add('happy')
      for (let i = 0; i < 32; i++) {
        const a = i * tau / 32
        const speed = 180 + random()*210
        trail.push({ x: px, y: py, life: 1, color: i % 4,
          vx: speed*Math.cos(a), vy: speed*Math.sin(a) })
      }
    }
  })
  for (const event of ['pointerleave', 'pointercancel', 'pointerup']) {
    scene.addEventListener(event, e => {
      if (event === 'pointercancel') active = false
      else if (e.pointerType === 'touch') touchUntil = performance.now() + 530
      else if (event === 'pointerleave') active = false
    })
  }
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', sync)
  new ResizeObserver(sync).observe(scene)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(scene)
})()
