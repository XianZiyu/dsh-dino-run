/* dsh-dino-run v0.3
 *
 * Easter egg: now and then a pixel dino wanders along the bottom border of the
 * window. Click it and it flies up to the composer card, landing on the card's
 * top edge — that edge is the ground of a small Chrome-dino style runner.
 * The game is user-initiated, so it works whether or not a turn is running.
 *
 * Controls: click the wandering dino to launch; Space/ArrowUp/W to jump;
 * Esc to close the game. Host menus take precedence over the game canvas.
 */
window.__ModuleLoader__.load({
  id: 'dsh-dino-run',
  factory(require) {
    return {
      inject: ['slots'],
      apply(ctx) {
        if (typeof window === 'undefined' || typeof document === 'undefined') return
        if (window.__DSH_DINO_RUN__) return

        const STRIP_H = 64
        const GROUND = STRIP_H - 1
        const WIDTH_RATIO = 0.6
        const EDGE_FADE = 24
        const DINO_X = 30
        const DINO_HIT_RIGHT = DINO_X + 18
        const CARD_SELECTOR = '[data-composer-card]'
        const BEST_KEY = 'dsh-dino-run/best'
        const SETTINGS_KEY = 'dsh-dino-run/settings'
        const THINKING_DELAYS = [0, 3, 5, 10, 15, 30]
        const MAX_EGG_SECONDS = 86400
        const LEGACY_EGG_TIMINGS = {
          firstEgg: [[3, 6], [8, 18], [20, 40]],
          eggInterval: [[5, 10], [10, 30], [30, 60]],
          eggDuration: [[6, 9], [12, 18], [20, 30]],
        }
        const DIFFICULTIES = {
          easy: { start: 160, max: 280, notice: 0.75, first: 390, gap: 350, spread: 270 },
          normal: { start: 200, max: 360, notice: 0.6, first: 340, gap: 280, spread: 240 },
          hard: { start: 225, max: 420, notice: 0.5, first: 285, gap: 235, spread: 185 },
        }
        const DEFAULT_SETTINGS = {
          thinking: true, delay: 5, egg: true,
          firstEgg: [8, 18], eggInterval: [10, 30], eggDuration: [12, 18], difficulty: 'normal',
        }
        const PANEL_POS_KEY = 'dsh-dino-run/panel'

        const GAME_LAYOUT_INTERVAL = 80
        const STEP = 1 / 120
        // Keep short slow frames at real-time speed, while bounding catch-up work.
        const MAX_GAME_FRAME = 0.1
        const GRAVITY = 1750
        const JUMP_V = -340

        const EGG_W = 36
        const EGG_H = 44
        const EGG_SCALE = 1
        const EGG_INSET = 8
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
        const coarsePointer = window.matchMedia?.('(pointer: coarse)')
        let chinese = true
        const t = (zh, en) => chinese ? zh : en

        /* ── canvases ─────────────────────────────────────────────────────── */
        const strip = document.createElement('canvas')
        strip.setAttribute('data-dsh-dino-run', 'game')
        strip.style.cssText = [
          'position:fixed', 'left:0', 'top:0', 'width:0',
          'height:' + STRIP_H + 'px', 'display:none',
          'pointer-events:auto', 'z-index:20',
          'background:transparent', 'will-change:transform',
          'transform:translate3d(0,0,0)',
        ].join(';')

        strip.style.maskImage = 'linear-gradient(to right, transparent, black ' + EDGE_FADE +
          'px, black calc(100% - ' + EDGE_FADE + 'px), transparent)'
        strip.tabIndex = -1

        const hud = document.createElement('div')
        hud.setAttribute('data-dsh-dino-run', 'hud')
        hud.hidden = true
        hud.style.cssText = [
          'position:fixed', 'pointer-events:none', 'z-index:20', 'font-family:inherit',
          'color:var(--dsw-alias-label-tertiary,#8b909a)',
          'font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px)',
          'line-height:calc(24px + var(--dsh-content-font-delta,0px))',
          'font-variant-numeric:tabular-nums',
        ].join(';')
        const hudLeft = document.createElement('div')
        hudLeft.style.cssText = 'position:absolute;text-align:right;line-height:1.35'
        const hudRight = document.createElement('div')
        hudRight.style.cssText = 'position:absolute;line-height:1.35'
        const startButton = document.createElement('button')
        startButton.type = 'button'
        const hudButtonStyle = 'background:none;border:0;padding:0;font:inherit;color:inherit;pointer-events:auto;cursor:pointer'
        startButton.style.cssText = hudButtonStyle
        startButton.addEventListener('click', () => {
          if (mode.value === 'attract') startGame()
        })
        const hudLeftText = document.createElement('span')
        hudLeft.append(startButton, hudLeftText)
        const hudRightText = document.createElement('span')
        const exitButton = document.createElement('button')
        exitButton.type = 'button'
        exitButton.hidden = true
        exitButton.style.cssText = hudButtonStyle
        exitButton.addEventListener('pointerdown', event => event.preventDefault())
        exitButton.addEventListener('click', () => { if (mode.value === 'game') closeGame() })
        hudRight.append(hudRightText, exitButton)
        hud.append(hudLeft, hudRight)

        const egg = document.createElement('canvas')
        egg.setAttribute('data-dsh-dino-run', 'egg')
        egg.style.cssText = [
          'position:fixed', 'left:0', 'top:0',
          'width:' + EGG_W + 'px', 'height:' + EGG_H + 'px',
          'display:none', 'pointer-events:auto', 'cursor:pointer',
          'z-index:20', 'background:transparent',
          'transform-origin:50% 100%',
          'will-change:transform', 'transform:translate3d(0,0,0)',
        ].join(';')

        egg.tabIndex = 0
        egg.setAttribute('role', 'button')
        function updateLanguage() {
          chinese = document.documentElement.lang.toLowerCase().startsWith('zh')
          startButton.textContent = t('点击开始', 'Play')
          exitButton.textContent = t('退出', 'Exit')
          egg.setAttribute('aria-label', t('开始恐龙跑酷', 'Start Dino Run'))
          strip.setAttribute('aria-label', t('恐龙跑酷，轻点或按空格跳跃，按 Esc 或点击退出', 'Dino Run. Tap or press Space to jump. Press Escape or use Exit to leave.'))
        }
        updateLanguage()
        const g = strip.getContext('2d')
        const ge = egg.getContext('2d')
        if (!g || !ge) return

        let disposed = false
        let raf = 0
        let idleTimer = 0
        let returnFocus = null
        let nextThinkingCheck = 0
        let thinkingSince = null
        let entrance = []
        let cssW = 0
        let dpr = 1
        let lastTs = 0
        let acc = 0
        let lastLeft = NaN
        let lastTop = NaN
        let nextGameLayout = 0
        let gameVisible = false
        let needsPaint = true
        let hudLayout = ''
        let touchControls = false

        const mode = { value: 'egg' } // egg | attract | flying | game
        const eggState = {
          active: false, entering: false, x: 0, y: 0, dir: 1, until: 0, phase: 0,
          behavior: 'walk', behaviorUntil: 0, jumpY: 0, jumpVy: 0,
        }
        let eggTimer = 0
        let firstEggPending = true

        const state = {
          phase: 'idle', // run | over
          speed: DIFFICULTIES.normal.start,
          difficulty: DIFFICULTIES.normal,
          distance: 0,
          spawnPx: 340,
          lastObstacleGap: null,
          best: readBest(),
          dino: { y: 0, previousY: 0, vy: 0, ground: true },
          obstacles: [],
          landingTime: 0,
        }

        let settings = readSettings()

        function readSettings() {
          try {
            const saved = JSON.parse(window.localStorage.getItem(SETTINGS_KEY))
            return {
              thinking: typeof saved?.thinking === 'boolean' ? saved.thinking : DEFAULT_SETTINGS.thinking,
              delay: THINKING_DELAYS.includes(saved?.delay) ? saved.delay : DEFAULT_SETTINGS.delay,
              egg: typeof saved?.egg === 'boolean' ? saved.egg : DEFAULT_SETTINGS.egg,
              firstEgg: readTimingRange(saved, 'firstEgg'),
              eggInterval: readTimingRange(saved, 'eggInterval'),
              eggDuration: readTimingRange(saved, 'eggDuration'),
              difficulty: Object.hasOwn(DIFFICULTIES, saved?.difficulty)
                ? saved.difficulty : DEFAULT_SETTINGS.difficulty,
            }
          } catch {
            return DEFAULT_SETTINGS
          }
        }

        function readTimingRange(saved, key) {
          const value = saved?.[key]
          const minimum = key === 'eggDuration' ? 1 : 0
          if (Array.isArray(value) && value.length === 2 &&
              value.every(seconds => Number.isInteger(seconds) && seconds >= minimum && seconds <= MAX_EGG_SECONDS) &&
              value[0] <= value[1]) return value
          if (Number.isInteger(value) && LEGACY_EGG_TIMINGS[key][value]) return LEGACY_EGG_TIMINGS[key][value]
          return DEFAULT_SETTINGS[key]
        }

        function saveSettings(next) {
          const waitKey = firstEggPending ? 'firstEgg' : 'eggInterval'
          const rescheduleEgg = next.egg && (!settings.egg ||
            (!eggState.active && next[waitKey] !== settings[waitKey]))
          settings = next
          nextThinkingCheck = 0
          if (!settings.egg && !settings.thinking) thinkingSince = null
          try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) } catch {}
          if (!settings.egg) {
            if (mode.value === 'flying') closeGame()
            hideEgg()
          } else if (rescheduleEgg) {
            scheduleEgg()
          }
          wake()
        }

        function resetBest() {
          try { window.localStorage.removeItem(BEST_KEY) } catch {}
          state.best = 0
          wake()
        }

        function readBest() {
          try {
            const best = Number(window.localStorage.getItem(BEST_KEY))
            return Number.isSafeInteger(best) && best > 0 ? best : 0
          } catch {
            return 0
          }
        }

        function readColors() {
          const cs = window.getComputedStyle(document.documentElement)
          const clean = (name, fallback) => {
            const value = (cs.getPropertyValue(name) || '').trim()
            if (!value || value.includes('color-mix') || value.includes('var(')) return fallback
            return value
          }
          return {
            fg: clean('--dsw-alias-label-primary', '#3a3d44'),
            muted: clean('--dsw-alias-label-tertiary', '#8b909a'),
            line: clean('--dsw-alias-border-l2', 'rgba(128,128,128,.35)'),
          }
        }
        let colors = readColors()

        /* ── developer panel (right-click the wandering dino) ─────────────── */
        let panelOpen = false
        let panelTimer = 0
        let forceAttract = false

        const panelStyle = document.createElement('style')
        panelStyle.textContent = [
          '[data-dsh-dino-panel]{position:fixed;right:16px;bottom:16px;display:none;z-index:21;',
          'width:252px;box-sizing:border-box;padding:10px 12px;border-radius:10px;',
          'font:12px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;',
          'background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1b1c20);',
          'border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.3));',
          'box-shadow:0 12px 32px rgba(0,0,0,.24)}',
          '[data-dsh-dino-panel] .dsd-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;font-weight:600;',
          'cursor:grab;user-select:none;touch-action:none}',
          '[data-dsh-dino-panel] .dsd-head:active{cursor:grabbing}',
          '[data-dsh-dino-panel] .dsd-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}',
          '[data-dsh-dino-panel] button{cursor:pointer;font:inherit;padding:5px 8px;border-radius:6px;',
          'border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.35));',
          'background:var(--dsw-alias-bg-layer-3,transparent);color:inherit}',
          '[data-dsh-dino-panel] button:hover{border-color:var(--dsw-alias-state-business-primary,#3964fe)}',
          '[data-dsh-dino-panel] .dsd-close{border:0;background:transparent;font-size:14px;padding:0 4px;cursor:pointer}',
          '[data-dsh-dino-panel] .dsd-status{margin-top:8px;font-size:11px;line-height:1.5;',
          'color:var(--dsw-alias-label-tertiary,#8b909a);word-break:break-all}',
        ].join('')

        const panel = document.createElement('div')
        panel.setAttribute('data-dsh-dino-panel', '')
        const head = document.createElement('div')
        head.className = 'dsd-head'
        const title = document.createElement('span')
        title.textContent = '恐龙 · 开发面板'
        const closeBtn = document.createElement('button')
        closeBtn.className = 'dsd-close'
        closeBtn.type = 'button'
        closeBtn.textContent = '×'
        closeBtn.setAttribute('aria-label', '关闭开发面板')
        closeBtn.addEventListener('click', () => togglePanel(false))
        head.appendChild(title)
        head.appendChild(closeBtn)

        const grid = document.createElement('div')
        grid.className = 'dsd-grid'
        const status = document.createElement('div')
        status.className = 'dsd-status'
        panel.appendChild(head)
        panel.appendChild(grid)
        panel.appendChild(status)

        function button(label, action) {
          const el = document.createElement('button')
          el.type = 'button'
          el.textContent = label
          el.addEventListener('click', () => {
            action()
            refreshPanel()
          })
          grid.appendChild(el)
          return el
        }

        button('进入吸引态', () => {
          forceAttract = true
          if (mode.value === 'game' || mode.value === 'flying') closeGame()
          enterAttract()
        })
        button('退出吸引态', () => {
          forceAttract = false
          if (mode.value === 'attract') leaveAttract()
        })
        button('出现彩蛋', () => {
          forceAttract = false
          if (mode.value === 'attract') leaveAttract()
          if (mode.value === 'egg' && !eggState.active) spawnEgg()
        })
        button('开始游戏', () => {
          forceAttract = false
          startGame()
        })
        button('结束游戏', () => {
          forceAttract = false
          if (mode.value === 'game' || mode.value === 'flying') closeGame()
        })
        button('跳一下', () => {
          if (mode.value === 'game') {
            jump()
          } else if (mode.value === 'egg' && eggState.active) {
            eggState.behavior = 'jump'
            eggState.behaviorUntil = window.performance.now() + 700
            eggState.jumpVy = -150
          }
        })
        button('重置最高分', resetBest)
        button('重开一局', () => {
          forceAttract = false
          if (mode.value !== 'game') startGame()
          else resetGame()
          strip.focus({ preventScroll: true })
        })

        function refreshPanel() {
          if (!panelOpen) return
          const lines = [
            'mode: ' + mode.value + (mode.value === 'game' ? ' / ' + state.phase : ''),
            'thinking: ' + (thinkingSince !== null ? 'yes' : 'no') + ' · force: ' + (forceAttract ? 'attract' : 'off'),
            'egg: ' + (eggState.active ? (eggState.entering ? 'entering' : eggState.behavior) : 'hidden'),
            'best: ' + state.best + ' m · width: ' + cssW + 'px',
          ]
          status.textContent = lines.join('\n')
          status.style.whiteSpace = 'pre-line'
        }

        function togglePanel(show) {
          const next = show === undefined ? !panelOpen : show
          panelOpen = next
          panel.style.display = next ? 'block' : 'none'
          if (next) {
            const saved = readPanelPos()
            if (saved) applyPanelPos(saved)
            refreshPanel()
            if (!panelTimer) panelTimer = window.setInterval(refreshPanel, 300)
          } else if (panelTimer) {
            window.clearInterval(panelTimer)
            panelTimer = 0
          }
        }

        /* ── draggable panel header ───────────────────────────────────────── */
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

        function readPanelPos() {
          try {
            const raw = window.localStorage.getItem(PANEL_POS_KEY)
            if (!raw) return null
            const parsed = JSON.parse(raw)
            if (Number.isFinite(parsed && parsed.x) && Number.isFinite(parsed && parsed.y)) return parsed
          } catch (e) { /* ignore */ }
          return null
        }

        function writePanelPos() {
          try {
            window.localStorage.setItem(PANEL_POS_KEY, JSON.stringify({
              x: Math.round(panel.offsetLeft),
              y: Math.round(panel.offsetTop),
            }))
          } catch (e) { /* ignore */ }
        }

        function applyPanelPos(pos) {
          const w = panel.offsetWidth || 252
          const h = panel.offsetHeight || 200
          panel.style.left = clamp(pos.x, 0, Math.max(0, window.innerWidth - w)) + 'px'
          panel.style.top = clamp(pos.y, 0, Math.max(0, window.innerHeight - h)) + 'px'
          panel.style.right = 'auto'
          panel.style.bottom = 'auto'
        }

        let panelDrag = null

        function onPanelDown(event) {
          if (event.button !== 0) return
          if (event.target && event.target.closest && event.target.closest('button')) return
          const r = panel.getBoundingClientRect()
          panelDrag = { dx: event.clientX - r.left, dy: event.clientY - r.top }
          panel.style.left = r.left + 'px'
          panel.style.top = r.top + 'px'
          panel.style.right = 'auto'
          panel.style.bottom = 'auto'
          event.preventDefault()
          window.addEventListener('pointermove', onPanelMove)
          window.addEventListener('pointerup', onPanelUp, { once: true })
        }

        function onPanelMove(event) {
          if (!panelDrag) return
          const w = panel.offsetWidth
          const h = panel.offsetHeight
          panel.style.left = clamp(event.clientX - panelDrag.dx, 0, Math.max(0, window.innerWidth - w)) + 'px'
          panel.style.top = clamp(event.clientY - panelDrag.dy, 0, Math.max(0, window.innerHeight - h)) + 'px'
        }

        function onPanelUp() {
          if (!panelDrag) return
          panelDrag = null
          window.removeEventListener('pointermove', onPanelMove)
          writePanelPos()
        }



        /* ── shared drawing ───────────────────────────────────────────────── */
        // Opaque pixel rectangles shared by the renderer and collision checks.
        // The head is split around the transparent eye at (14, 3).
        const bodyPixels = [
          [1, 7, 12, 8], [0, 9, 3, 4], [11, 10, 4, 2],
          [9, 1, 9, 2], [9, 3, 5, 2], [16, 3, 2, 2], [9, 5, 9, 4],
        ]
        const dinoPixels = {
          stand: [...bodyPixels, [3, 15, 3, 5], [9, 15, 3, 5]],
          0: [...bodyPixels, [2, 15, 3, 2], [9, 15, 3, 5]],
          1: [...bodyPixels, [3, 15, 3, 5], [10, 15, 3, 2]],
          air: [...bodyPixels, [4, 14, 3, 3], [10, 14, 4, 2]],
          land: [...bodyPixels.map(([x, y, w, h]) => [x, y + 2, w, h]), [3, 17, 3, 3], [9, 17, 3, 3]],
        }

        function dino(c, x, y, step, color, scale, facing) {
          c.save()
          c.translate(x, y)
          if (facing < 0) {
            c.translate(20, 0)
            c.scale(-1, 1)
          }
          c.scale(scale, scale)
          c.fillStyle = color
          for (const [px, py, w, h] of dinoPixels[step]) c.fillRect(px, py, w, h)
          c.restore()
        }

        /* ── game strip ───────────────────────────────────────────────────── */
        function resizeStrip() {
          dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1))
          strip.width = Math.max(1, Math.round(cssW * dpr))
          strip.height = Math.round(STRIP_H * dpr)
          g.setTransform(dpr, 0, 0, dpr, 0, 0)
        }

        function cardRect() {
          const el = document.querySelector(CARD_SELECTOR)
          if (!el) return null
          const r = el.getBoundingClientRect()
          if (r.width < 160 || r.height < 24) return null
          return r
        }

        function stripBounds(r) {
          const width = Math.max(160, Math.round(r.width * WIDTH_RATIO))
          return {
            width,
            left: Math.round(r.left + (r.width - width) / 2),
            top: Math.round(r.top) - STRIP_H,
          }
        }

        function placeStrip() {
          const r = cardRect()
          if (!r) {
            if (strip.style.display !== 'none') strip.style.display = 'none'
            hud.hidden = true
            return false
          }
          const { width: w, left, top } = stripBounds(r)
          placeHud(r, left, top, w)
          if (strip.style.display !== 'block') {
            strip.style.display = 'block'
            needsPaint = true
          }
          const nextDpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1))
          if (cssW !== w || dpr !== nextDpr) {
            needsPaint = true
            cssW = w
            strip.style.width = w + 'px'
            resizeStrip()
          }
          if (left !== lastLeft || top !== lastTop) {
            lastLeft = left
            lastTop = top
            strip.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)'
          }
          return true
        }

        function resetGame() {
          hud.hidden = true
          state.phase = 'run'
          state.landingTime = 0
          state.difficulty = DIFFICULTIES[settings.difficulty]
          state.speed = state.difficulty.start
          state.distance = 0
          state.spawnPx = state.difficulty.first
          state.lastObstacleGap = null
          state.obstacles = []
          state.dino.y = 0
          state.dino.previousY = 0
          state.dino.vy = 0
          state.dino.ground = true
        }

        function startGame(landed = false) {
          cancelEntrance()
          forceAttract = false
          mode.value = 'game'
          eggState.active = false
          egg.style.display = 'none'
          if (eggTimer) { window.clearTimeout(eggTimer); eggTimer = 0 }
          if (document.activeElement !== strip && document.activeElement !== egg && document.activeElement !== document.body) {
            returnFocus = document.activeElement
          }
          touchControls = coarsePointer?.matches === true
          strip.tabIndex = 0
          resetGame()
          if (landed) state.landingTime = 0.075
          nextGameLayout = 0
          gameVisible = placeStrip()
          if (gameVisible) {
            strip.focus({ preventScroll: true })
            renderGame()
          }
          wake()
          lastTs = 0
          acc = 0
        }

        function releaseFocus() {
          if (document.activeElement === strip && returnFocus?.isConnected) {
            returnFocus.focus({ preventScroll: true })
          }
          returnFocus = null
          strip.tabIndex = -1
        }

        function closeGame() {
          hud.hidden = true
          releaseFocus()
          mode.value = 'egg'
          strip.style.display = 'none'
          state.phase = 'idle'
          state.obstacles = []
          state.dino.y = 0
          state.dino.previousY = 0
          state.dino.vy = 0
          state.dino.ground = true
          scheduleEgg()
        }

        function jump() {
          if (state.phase === 'over') { resetGame(); return }
          if (state.dino.ground) {
            state.dino.vy = JUMP_V
            state.dino.ground = false
          }
        }

        function typingInHost() {
          const el = document.activeElement
          if (!el) return false
          const tag = el.tagName
          return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable === true
        }

        function onKey(event) {
          if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
          if (panelOpen && panel.contains(event.target) && event.key === 'Escape') {
            event.preventDefault()
            togglePanel(false)
            return
          }
          const key = event.key
          if (mode.value === 'egg' && event.target === egg && (key === 'Enter' || key === ' ')) {
            event.preventDefault()
            if (!event.repeat) launch()
            return
          }
          const hit = key === ' ' || key === 'Spacebar' || key === 'ArrowUp' || key === 'w' || key === 'W'
          if (mode.value === 'attract') {
            const onStrip = event.target === strip
            if ((!hit && !(onStrip && key === 'Enter')) || event.repeat || strip.style.display === 'none') return
            if (!onStrip && (event.target !== document.body || typingInHost())) return
            event.preventDefault()
            startGame()
            return
          }
          if (mode.value !== 'game' || document.activeElement !== strip || event.target !== strip) return
          if (key === 'Escape') { event.preventDefault(); closeGame(); return }
          if (!hit) return
          event.preventDefault()
          if (!event.repeat) jump()
        }

        function pickObstacleGap({ gap: min, spread }, previous) {
          if (previous === null) return min + Math.floor(Math.random() * (spread + 1))

          // Draw from both sides of the previous gap, skipping similar lengths.
          const difference = Math.ceil(spread / 5)
          const max = min + spread
          const shorterCount = Math.max(0, previous - difference - min + 1)
          const longerStart = previous + difference
          const longerCount = Math.max(0, max - longerStart + 1)
          const index = Math.floor(Math.random() * (shorterCount + longerCount))
          return index < shorterCount ? min + index : longerStart + index - shorterCount
        }

        function spawnObstacle() {
          const tall = Math.random() < 0.35
          const h = tall ? 20 + Math.round(Math.random() * 5) : 12 + Math.round(Math.random() * 6)
          const x = cssW + 12
          const w = tall ? 10 : 8
          state.obstacles.push({ x, previousX: x, w, h, pixels: [
            [Math.floor((w - 4) / 2), 0, 4, h],
            [0, Math.floor(h * 0.35), 3, Math.floor(h * 0.45)],
            [w - 3, Math.floor(h * 0.2), 3, Math.floor(h * 0.5)],
          ] })
          const gap = pickObstacleGap(state.difficulty, state.lastObstacleGap)
          state.lastObstacleGap = gap
          state.spawnPx += gap
        }

        function stepGame(dt) {
          if (state.phase !== 'run') return

          // Count the warning window from the inner edge of the fade to the dinosaur.
          const visibleApproach = cssW - EDGE_FADE - DINO_HIT_RIGHT
          const { start, max, notice } = state.difficulty
          state.speed = Math.min(start + state.distance / 40, max, visibleApproach / notice)
          state.distance += state.speed * dt
          state.landingTime = Math.max(0, state.landingTime - dt)

          const d = state.dino
          d.previousY = d.y
          if (!d.ground) {
            d.vy += GRAVITY * dt
            d.y += d.vy * dt
            if (d.y >= 0) {
              d.y = 0
              d.vy = 0
              d.ground = true
              state.landingTime = 0.075
            }
          }

          const travel = state.speed * dt
          for (let i = state.obstacles.length - 1; i >= 0; i--) {
            const obstacle = state.obstacles[i]
            obstacle.previousX = obstacle.x
            obstacle.x -= travel
            if (obstacle.x + obstacle.w <= -24) state.obstacles.splice(i, 1)
          }

          state.spawnPx -= travel
          if (state.spawnPx <= 0) spawnObstacle()

          const dinoTop = GROUND - 20 + d.y
          const pose = gamePose()
          for (const o of state.obstacles) {
            if (hitsObstacle(o, pose, dinoTop)) {
              state.phase = 'over'
              const meters = Math.floor(state.distance / 12)
              if (meters > state.best) {
                state.best = meters
                try { window.localStorage.setItem(BEST_KEY, String(meters)) } catch (e) { /* ignore */ }
              }
              return
            }
          }
        }

        function gamePose() {
          if (!state.dino.ground) return 'air'
          if (state.landingTime > 0 && !reducedMotion?.matches) return 'land'
          return Math.floor(state.distance / 24) % 2
        }

        function hitsObstacle(obstacle, pose, dinoTop) {
          const cactusTop = GROUND - obstacle.h
          if (obstacle.x >= DINO_HIT_RIGHT || obstacle.x + obstacle.w <= DINO_X ||
              dinoTop + 20 <= cactusTop || dinoTop >= GROUND) return false

          for (const [dx, dy, dw, dh] of dinoPixels[pose]) {
            const left = DINO_X + dx
            const top = dinoTop + dy
            for (const [cx, cy, cw, ch] of obstacle.pixels) {
              const cactusLeft = obstacle.x + cx
              const pixelTop = cactusTop + cy
              if (left < cactusLeft + cw && left + dw > cactusLeft &&
                  top < pixelTop + ch && top + dh > pixelTop) return true
            }
          }
          return false
        }

        function drawCactus(obstacle, x) {
          const top = GROUND - obstacle.h
          for (const [px, py, w, h] of obstacle.pixels) g.fillRect(x + px, top + py, w, h)
        }

        function placeHud(card, left, top, width) {
          const leftSpace = left - Math.max(0, card.left) - 8
          const rightSpace = Math.min(window.innerWidth, card.right) - left - width - 8
          const layout = [left, top, width, leftSpace, rightSpace].join(':')
          if (layout === hudLayout) return
          hudLayout = layout
          const compact = Math.min(leftSpace, rightSpace) < 60
          hud.style.left = left + 'px'
          hud.style.top = (compact ? top + 5 : top + GROUND - 3) + 'px'
          hud.style.width = width + 'px'
          hudLeft.style.right = compact ? 'auto' : 'calc(100% + 8px)'
          hudLeft.style.left = compact ? '8px' : 'auto'
          hudLeft.style.textAlign = compact ? 'left' : 'right'
          hudRight.style.left = compact ? 'auto' : 'calc(100% + 8px)'
          hudRight.style.right = compact ? '8px' : 'auto'
          hudRight.style.textAlign = compact ? 'right' : 'left'
          hudLeft.style.width = compact ? 'calc(50% - 12px)' : leftSpace + 'px'
          hudRight.style.width = compact ? 'calc(50% - 12px)' : rightSpace + 'px'
          hudLeft.style.bottom = hudRight.style.bottom = compact ? 'auto' : '0'
        }

        function showHud(left, right, canStart = false) {
          if (hudLeftText.textContent !== left) hudLeftText.textContent = left
          if (hudRightText.textContent !== right) hudRightText.textContent = right
          if (startButton.hidden === canStart) startButton.hidden = !canStart
          const showExit = mode.value === 'game' && touchControls
          if (exitButton.hidden === showExit) exitButton.hidden = !showExit
          if (hud.hidden) hud.hidden = false
        }

        function renderGame(interpolation = 1) {
          needsPaint = false
          g.clearRect(0, 0, cssW, STRIP_H)

          g.fillStyle = colors.line
          g.fillRect(0, GROUND, cssW, 1)

          g.fillStyle = colors.fg
          for (const o of state.obstacles) {
            const x = o.previousX + (o.x - o.previousX) * interpolation
            drawCactus(o, x)
          }

          const step = gamePose()
          const { previousY, y } = state.dino
          const drawY = step === 'land' ? y : previousY + (y - previousY) * interpolation
          dino(g, DINO_X, GROUND - 20 + drawY, step, colors.fg, 1, 1)

          const meters = Math.floor(state.distance / 12)
          const unit = t(' 米', ' m')
          const exit = touchControls ? '' : t('Esc 退出', 'Esc to exit')
          if (state.phase === 'run') {
            const focused = document.activeElement === strip
            const status = focused ? exit : t('已暂停 · 点击继续', 'Paused · Tap or click to resume')
            showHud(String(meters).padStart(4, '0') + unit, status)
          } else {
            const retry = touchControls ? t('轻点重来', 'Tap to retry') : t('空格重来', 'Space to retry')
            const best = t('最高 ', 'Best ') + state.best + unit
            showHud(t('本局 ', 'Run ') + meters + unit + ' · ' + retry, best + (exit ? ' · ' + exit : ' · '))
          }
        }

        /* ── attract mode (a turn is running) ─────────────────────────────── */
        function cancelEntrance() {
          for (const animation of entrance) animation.cancel()
          entrance = []
        }

        function renderAttract() {
          const appearing = strip.style.display === 'none'
          if (!placeStrip() || !needsPaint) return
          needsPaint = false
          g.clearRect(0, 0, cssW, STRIP_H)
          g.fillStyle = colors.line
          g.fillRect(0, GROUND, cssW, 1)
          g.fillStyle = colors.fg
          dino(g, DINO_X, GROUND - 20, 'stand', colors.fg, 1, 1)
          showHud('', t('最高 ', 'Best ') + state.best + t(' 米', ' m'), true)
          if (appearing && !reducedMotion?.matches) {
            cancelEntrance()
            entrance = [strip, hud].map(element => element.animate([
              { opacity: 0, translate: '0 6px' },
              { opacity: 1, translate: '0 0' },
            ], { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }))
          }
        }

        function enterAttract() {
          strip.tabIndex = 0
          mode.value = 'attract'
          hideEgg()
          state.phase = 'idle'
          state.obstacles = []
        }

        function leaveAttract() {
          hud.hidden = true
          cancelEntrance()
          strip.tabIndex = -1
          mode.value = 'egg'
          strip.style.display = 'none'
          scheduleEgg()
        }

        /* ── wandering easter egg ─────────────────────────────────────────── */
        function resizeEgg() {
          const d = Math.min(3, Math.max(1, window.devicePixelRatio || 1))
          egg.width = Math.round(EGG_W * d)
          egg.height = Math.round(EGG_H * d)
          ge.setTransform(d, 0, 0, d, 0, 0)
        }

        function hideEgg() {
          eggState.active = false
          egg.style.display = 'none'
          window.clearTimeout(eggTimer)
          eggTimer = 0
        }

        function checkThinking(now) {
          nextThinkingCheck = now + 100
          const thinking = document.querySelector('[data-chat-running]:not([data-chat-running="false"]):not([data-holding]):not([aria-hidden="true"])')
          if (thinking) {
            if (thinkingSince === null) thinkingSince = now
            if (mode.value === 'flying') closeGame()
            if (mode.value === 'egg') hideEgg()
          } else if (thinkingSince !== null) {
            thinkingSince = null
            if (mode.value === 'egg') scheduleEgg()
          }
        }

        function eggTiming(key) {
          const [min, max] = settings[key]
          return (min + Math.random() * (max - min)) * 1000
        }

        function scheduleEgg(delay = eggTiming(firstEggPending ? 'firstEgg' : 'eggInterval')) {
          if (disposed || !settings.egg || mode.value !== 'egg' || thinkingSince !== null) return
          if (eggTimer) window.clearTimeout(eggTimer)
          eggTimer = window.setTimeout(spawnEgg, delay)
        }

        function spawnEgg() {
          if (disposed || !settings.egg || mode.value !== 'egg') return
          checkThinking(window.performance.now())
          if (thinkingSince !== null) return
          window.clearTimeout(eggTimer)
          eggTimer = 0
          const vw = window.innerWidth
          const vh = window.innerHeight
          if (vw < 320 || vh < 240) { scheduleEgg(15000); return }
          eggState.active = true
          firstEggPending = false
          eggState.entering = true
          // walk in from beyond one side, invisible before it crosses the edge
          const fromLeft = Math.random() < 0.5
          eggState.dir = fromLeft ? 1 : -1
          eggState.x = fromLeft ? -EGG_W : vw
          eggState.y = Math.round(vh - EGG_H - 1)
          eggState.phase = 0
          eggState.behavior = 'walk'
          eggState.behaviorUntil = 0
          eggState.jumpY = 0
          eggState.jumpVy = 0
          eggState.until = window.performance.now() + eggTiming('eggDuration')
          egg.style.opacity = '1'
          egg.style.transform = 'translate3d(' + Math.round(eggState.x) + 'px,' + eggState.y + 'px,0)'
          egg.style.display = 'block'
          drawEgg()
          wake()
        }

        function drawEgg() {
          ge.clearRect(0, 0, EGG_W, EGG_H)
          const walking = eggState.entering || eggState.behavior === 'walk'
          const step = walking ? Math.floor(eggState.phase / 7) % 2 : 'stand'
          dino(ge, EGG_INSET, EGG_H - 20 + Math.round(eggState.jumpY), eggState.jumpY < 0 ? 'air' : step, colors.fg, EGG_SCALE, eggState.dir)
        }

        function pickBehavior(now) {
          if (eggState.jumpY < 0) { eggState.behaviorUntil = now + 120; return }
          const r = Math.random()
          if (r < 0.44) {
            eggState.behavior = 'idle'
            eggState.behaviorUntil = now + 1400 + Math.random() * 2800
          } else if (r < 0.84) {
            eggState.behavior = 'walk'
            eggState.behaviorUntil = now + 1200 + Math.random() * 1800
            if (Math.random() < 0.45) eggState.dir = -eggState.dir
          } else {
            eggState.behavior = 'jump'
            eggState.behaviorUntil = now + 700
            eggState.jumpVy = -150
          }
        }

        function stepEgg(dt) {
          if (!eggState.active) return
          const now = window.performance.now()
          const vw = window.innerWidth
          const leftBound = 4
          const rightBound = Math.max(leftBound, vw - EGG_W - 4)
          const previousX = eggState.x

          if (eggState.entering) {
            eggState.x += eggState.dir * 60 * dt
            if (eggState.dir > 0 && eggState.x >= leftBound + 8) {
              eggState.x = leftBound + 8
              eggState.entering = false
              eggState.behavior = 'walk'
              eggState.behaviorUntil = now + 800 + Math.random() * 1200
            } else if (eggState.dir < 0 && eggState.x <= rightBound - 8) {
              eggState.x = rightBound - 8
              eggState.entering = false
              eggState.behavior = 'walk'
              eggState.behaviorUntil = now + 800 + Math.random() * 1200
            }
          } else {
            if (now >= eggState.behaviorUntil) pickBehavior(now)

            if (eggState.jumpY < 0 || eggState.jumpVy !== 0) {
              eggState.jumpY += eggState.jumpVy * dt
              eggState.jumpVy += 900 * dt
              if (eggState.jumpY >= 0) { eggState.jumpY = 0; eggState.jumpVy = 0 }
            }

            if (eggState.behavior === 'walk') {
              eggState.x += eggState.dir * 26 * dt
              if (eggState.x < leftBound) { eggState.x = leftBound; eggState.dir = 1 }
              if (eggState.x > rightBound) { eggState.x = rightBound; eggState.dir = -1 }
            }
          }

          eggState.y = Math.round(window.innerHeight - EGG_H - 1)
          eggState.phase += Math.abs(eggState.x - previousX)
          egg.style.transform = 'translate3d(' + Math.round(eggState.x) + 'px,' + Math.round(eggState.y) + 'px,0)'
          const remain = eggState.until - now
          egg.style.opacity = remain < 420 ? String(Math.max(0, remain / 420)) : '1'

          if (remain <= 0) {
            eggState.active = false
            egg.style.display = 'none'
            egg.style.opacity = '1'
            scheduleEgg()
          } else {
            drawEgg()
          }
        }

        /* ── flight from the bottom edge to the composer ──────────────────── */
        const flight = { elapsed: 0, duration: 0, x: 0, y: 0, lift: 0 }

        function launch() {
          if (!eggState.active) return
          checkThinking(window.performance.now())
          if (!eggState.active) return
          const r = cardRect()
          if (!r) return
          if (reducedMotion?.matches) { startGame(); return }

          const bounds = stripBounds(r)
          flight.x = Math.round(eggState.x) + EGG_INSET
          flight.y = eggState.y + EGG_H - 20 + Math.round(eggState.jumpY)
          const distance = Math.hypot(bounds.left + DINO_X - flight.x, bounds.top + GROUND - 20 - flight.y)
          flight.duration = Math.min(0.52, 0.28 + distance * 0.00032)
          flight.lift = Math.min(88, Math.max(24, distance * 0.19))
          flight.elapsed = 0
          lastTs = 0
          eggState.active = false
          mode.value = 'flying'
          egg.style.opacity = '1'
          if (eggTimer) { window.clearTimeout(eggTimer); eggTimer = 0 }
          wake()
        }

        function stepFlight(dt) {
          const r = cardRect()
          if (!r) {
            egg.style.display = 'none'
            closeGame()
            return
          }
          flight.elapsed += dt
          const t = Math.min(1, flight.elapsed / flight.duration)
          if (t === 1 || reducedMotion?.matches) { startGame(true); return }

          const bounds = stripBounds(r)
          const progress = t * t * (3 - 2 * t)
          const x = flight.x + (bounds.left + DINO_X - flight.x) * progress
          const y = flight.y + (bounds.top + GROUND - 20 - flight.y) * t - 4 * flight.lift * t * (1 - t)
          ge.clearRect(0, 0, EGG_W, EGG_H)
          dino(ge, EGG_INSET, EGG_H - 20, 'air', colors.fg, EGG_SCALE, t < 0.5 ? eggState.dir : 1)
          egg.style.transform = 'translate3d(' + Math.round(x - EGG_INSET) + 'px,' + Math.round(y - EGG_H + 20) + 'px,0)'
        }

        /* ── frame loop ───────────────────────────────────────────────────── */
        function loop(ts) {
          if (disposed) return
          raf = 0
          if (document.hidden) return
          const watchThinking = settings.thinking || settings.egg
          if (watchThinking && ts >= nextThinkingCheck) checkThinking(ts)
          const playing = mode.value === 'game' && state.phase === 'run' &&
            document.activeElement === strip
          const animating = mode.value === 'flying' || eggState.active || playing
          if (animating) raf = window.requestAnimationFrame(loop)
          else if (watchThinking || forceAttract || mode.value === 'game') idleTimer = window.setTimeout(scheduleFrame, 100)
          const dt = lastTs ? (ts - lastTs) / 1000 : 0
          lastTs = ts

          if (mode.value === 'game') {
            // Streaming chat updates can invalidate layout between animation frames.
            if (ts >= nextGameLayout) {
              gameVisible = placeStrip()
              nextGameLayout = ts + GAME_LAYOUT_INTERVAL
            }
            if (!gameVisible) return
            // Limit catch-up after a slow frame, then interpolate between physics steps.
            if (playing) {
              acc += Math.min(dt, MAX_GAME_FRAME)
              while (acc >= STEP) {
                stepGame(STEP)
                acc -= STEP
              }
            }
            if (playing || needsPaint) renderGame(state.phase === 'run' ? acc / STEP : 1)
          } else if (mode.value === 'flying') {
            stepFlight(Math.min(dt, 0.05))
          } else {
            const showThinkingDino = settings.thinking && thinkingSince !== null &&
              ts - thinkingSince >= settings.delay * 1000
            if (forceAttract || showThinkingDino) {
              if (mode.value !== 'attract') enterAttract()
              renderAttract()
            } else {
              if (mode.value === 'attract') leaveAttract()
              stepEgg(Math.min(dt, 0.05))
            }
          }
        }

        function wake() {
          needsPaint = true
          scheduleFrame()
        }

        function scheduleFrame() {
          window.clearTimeout(idleTimer)
          idleTimer = 0
          if (!disposed && !document.hidden && !raf) raf = window.requestAnimationFrame(loop)
        }

        function onStripFocusChange() {
          lastTs = 0
          wake()
        }

        function onViewportResize() {
          nextGameLayout = 0
          resizeEgg()
          wake()
        }

        function onVisibility() {
          nextGameLayout = 0
          nextThinkingCheck = 0
          window.cancelAnimationFrame(raf)
          raf = 0
          lastTs = 0
          wake()
        }

        const onEggClick = () => { if (mode.value === 'egg') launch() }
        const onEggContext = (event) => { event.preventDefault(); togglePanel() }
        const onStripContext = (event) => {
          if (mode.value !== 'attract') return
          event.preventDefault()
          togglePanel()
        }
        const onPointer = (event) => {
          if (event.button !== 0 || !event.isPrimary) return
          if (mode.value === 'game') {
            event.preventDefault()
            const alreadyFocused = document.activeElement === strip
            if (event.pointerType === 'touch') touchControls = true
            strip.focus({ preventScroll: true })
            if (state.phase === 'over') {
              resetGame()
              wake()
            } else if (event.pointerType === 'touch' && alreadyFocused) {
              jump()
            }
            return
          }
          if (mode.value !== 'attract') return
          event.preventDefault()
          event.stopPropagation()
          startGame()
          if (event.pointerType === 'touch') {
            touchControls = true
            wake()
          }
        }
        function registerSettings() {
          if (!ctx.slots) return
          const { createElement: h, useState } = require('react')
          const { Button, Switch } = require('@deepseek-ai/dsh-client-ui-primitives')
          const rowStyle = {
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexWrap: 'wrap', gap: '8px 16px', padding: '16px 0',
            borderBottom: '1px solid var(--dsw-alias-border-l2, #ddd)',
          }
          const secondaryStyle = {
            color: 'var(--dsw-alias-label-tertiary, #777)', fontSize: '13px',
          }

          function DinoSettings() {
            const [preferences, setPreferences] = useState(() => settings)
            const [best, setBest] = useState(() => state.best)
            const update = (key, value) => {
              saveSettings({ ...settings, [key]: value })
              setPreferences(settings)
            }
            const row = (title, detail, control) => h('div', { style: rowStyle },
              h('div', null, h('div', null, title), h('div', { style: secondaryStyle }, detail)),
              control)
            const select = (label, value, onChange, options, disabled = false) => h('select', {
              'aria-label': label, disabled, value, onChange: event => onChange(event.currentTarget.value),
              style: { font: 'inherit', color: 'inherit', background: 'var(--dsw-specific-menu, Canvas)',
                border: '1px solid var(--dsw-alias-border-l2, #ddd)', borderRadius: '6px', padding: '5px 8px' },
            }, options.map(([key, text]) => h('option', { key, value: key }, text)))
            const timingRow = (key, title, detail) => {
              const [min, max] = preferences[key]
              const minimum = key === 'eggDuration' ? 1 : 0
              const input = (index, value, label) => h('input', {
                key: index + ':' + value, type: 'number', 'aria-label': title + ' · ' + label,
                defaultValue: value, min: minimum, max: MAX_EGG_SECONDS, step: 1, disabled: !preferences.egg,
                style: { width: '5.5em', font: 'inherit', color: 'inherit',
                  background: 'var(--dsw-specific-menu, Canvas)', border: '1px solid var(--dsw-alias-border-l2, #ddd)',
                  borderRadius: '6px', padding: '5px 8px' },
                onKeyDown: event => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                },
                onBlur: event => {
                  const field = event.currentTarget
                  const typed = field.valueAsNumber
                  const seconds = Number.isFinite(typed)
                    ? Math.min(MAX_EGG_SECONDS, Math.max(minimum, Math.round(typed))) : value
                  field.value = String(seconds)
                  if (seconds === value) return
                  const [currentMin, currentMax] = settings[key]
                  update(key, index === 0
                    ? [seconds, Math.max(seconds, currentMax)]
                    : [Math.min(currentMin, seconds), seconds])
                },
              })
              return row(title, detail, h('div', {
                style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' },
              }, input(0, min, t('最短', 'Minimum')), h('span', { 'aria-hidden': 'true' }, '–'),
              input(1, max, t('最长', 'Maximum')), h('span', { style: secondaryStyle }, t('秒', 'sec'))))
            }
            const difficultyLabel = t('游戏难度', 'Difficulty')
            const thinkingLabel = t('思索时显示小恐龙', 'Show Dino while thinking')
            const delayLabel = t('登场等待时间', 'Appearance delay')
            const eggLabel = t('底部彩蛋', 'Wandering Dino')
            return h('section', { 'aria-label': 'DeepSeek Dino' },
              h('h2', { style: { fontSize: '18px', margin: '0 0 8px' } }, 'DeepSeek Dino'),
              row(thinkingLabel, t('在输入框上方显示跑酷入口。', 'Show the game above the composer.'),
                h(Switch, { label: thinkingLabel, checked: preferences.thinking,
                  onChange: value => update('thinking', value) })),
              row(delayLabel, t('从深度思索开始计时。', 'Measured from the start of deep thinking.'),
                select(delayLabel, preferences.delay, value => update('delay', Number(value)),
                  THINKING_DELAYS.map(seconds => [seconds,
                    seconds === 0 ? t('立即', 'Immediately') : t(seconds + ' 秒', seconds + ' sec')]),
                  !preferences.thinking)),
              row(difficultyLabel, t('调整速度和障碍间距，下一局生效。', 'Changes speed and obstacle spacing for the next run.'),
                select(difficultyLabel, preferences.difficulty, value => update('difficulty', value), [
                  ['easy', t('简单', 'Easy')], ['normal', t('普通', 'Normal')], ['hard', t('困难', 'Hard')],
                ])),
              row(eggLabel, t('空闲时偶尔在窗口底部出现。', 'Dino sometimes appears at the bottom when idle.'),
                h(Switch, { label: eggLabel, checked: preferences.egg,
                  onChange: value => update('egg', value) })),
              timingRow('firstEgg', t('彩蛋首次等待', 'First appearance'),
                t('启动后第一次出现的随机等待范围。', 'Random wait before the first idle appearance.')),
              timingRow('eggInterval', t('彩蛋出现间隔', 'Appearance interval'),
                t('彩蛋消失或退出游戏后，等待下一次出现。', 'Random wait after Dino disappears or a game closes.')),
              timingRow('eggDuration', t('彩蛋停留时间', 'Appearance duration'),
                t('从下一次彩蛋登场起生效。', 'Applies when Dino next appears.')),
              row(t('最高分', 'Best score'), t(best + ' 米', best + ' m'),
                h(Button, { variant: 'outline', size: 'sm', disabled: best === 0,
                  onClick: () => { resetBest(); setBest(0) } }, t('重置最高分', 'Reset best score'))))
          }

          ctx.slots.inject('settings.section', () => ctx.slots.register(
            { name: 'settings.section', id: 'dsh-dino-run', order: 100, label: 'DeepSeek Dino' },
            DinoSettings))
        }

        const themeObserver = new MutationObserver(records => {
          if (records.some(record => record.attributeName === 'lang')) updateLanguage()
          if (records.some(record => record.attributeName !== 'lang')) colors = readColors()
          wake()
        })

        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'lang'] })
        window.addEventListener('keydown', onKey, true)
        strip.addEventListener('pointerdown', onPointer)
        egg.addEventListener('click', onEggClick)
        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('resize', onViewportResize)
        strip.addEventListener('focus', onStripFocusChange)
        strip.addEventListener('blur', onStripFocusChange)
        egg.addEventListener('contextmenu', onEggContext)
        strip.addEventListener('contextmenu', onStripContext)
        document.head.appendChild(panelStyle)
        document.body.appendChild(panel)
        head.addEventListener('pointerdown', onPanelDown)
        resizeEgg()
        document.body.appendChild(egg)
        document.body.appendChild(strip)
        document.body.appendChild(hud)
        window.__DSH_DINO_RUN__ = true
        scheduleEgg()
        raf = window.requestAnimationFrame(loop)
        registerSettings()

        const dispose = () => {
          disposed = true
          cancelEntrance()
          releaseFocus()
          window.clearTimeout(idleTimer)
          document.removeEventListener('visibilitychange', onVisibility)
          window.removeEventListener('resize', onViewportResize)
          strip.removeEventListener('focus', onStripFocusChange)
          strip.removeEventListener('blur', onStripFocusChange)
          window.__DSH_DINO_RUN__ = false
          if (raf) window.cancelAnimationFrame(raf)
          if (eggTimer) window.clearTimeout(eggTimer)
          themeObserver.disconnect()
          window.clearInterval(panelTimer)
          head.removeEventListener('pointerdown', onPanelDown)
          window.removeEventListener('pointermove', onPanelMove)
          window.removeEventListener('pointerup', onPanelUp)
          strip.removeEventListener('contextmenu', onStripContext)
          egg.removeEventListener('contextmenu', onEggContext)
          window.removeEventListener('keydown', onKey, true)
          strip.removeEventListener('pointerdown', onPointer)
          egg.removeEventListener('click', onEggClick)
          if (egg.parentNode) egg.parentNode.removeChild(egg)
          if (strip.parentNode) strip.parentNode.removeChild(strip)
          hud.remove()
          if (panel.parentNode) panel.parentNode.removeChild(panel)
          if (panelStyle.parentNode) panelStyle.parentNode.removeChild(panelStyle)
        }
        if (typeof ctx.effect === 'function') ctx.effect(() => dispose)
      },
    }
  },
})
