(() => {
  const tree = document.querySelector('table.comment-tree')
  if (!tree) return

  const root = { children: [], selected: 0 }
  const ancestors = [root]
  const comments = new Map()
  for (const row of tree.querySelectorAll('tr.comtr')) {
    const depth = Number(row.querySelector('.ind')?.getAttribute('indent'))
    if (!ancestors[depth] || !row.querySelector('.comhead')) return
    ancestors.length = depth + 1
    const parent = ancestors[depth]
    const node = { row, parent, index: parent.children.length, children: [], selected: 0 }
    parent.children.push(node)
    ancestors.push(node)
    comments.set(row.id, node)
  }
  if (!comments.size) return
  // Temporary extension reloads can leave the previous markup behind.
  document.querySelectorAll('.hns-toggle').forEach(button => button.parentElement.remove())

  function button(text, label, click) {
    const element = document.createElement('button')
    element.type = 'button'
    element.textContent = text
    element.setAttribute('aria-label', label)
    element.addEventListener('click', click)
    return element
  }

  const toggle = button('', '', () => {
    const anchor = visibleComment()?.row
    const top = anchor?.getBoundingClientRect().top
    stacked = !stacked
    render()
    if (anchor?.offsetHeight) scrollBy(0, anchor.getBoundingClientRect().top - top)
  })
  toggle.className = 'hns-toggle'
  const toolbar = document.createElement('span')
  toolbar.className = 'hns-toolbar'
  const favorite = document.querySelector('.fatitem a[href^="fave?"], .fatitem a[href^="unfave?"]')
  if (favorite) {
    toolbar.append(' | ', toggle)
    favorite.after(toolbar)
  } else {
    toolbar.classList.add('comhead')
    toolbar.append(toggle)
    const subline = document.querySelector('.fatitem .subline')
    if (subline) subline.append(' ', toolbar)
    else tree.before(toolbar)
  }

  let stacked = true
  let path = Array.from(tree.querySelectorAll('.hns-pinned'), row => comments.get(row.id))

  function carousel(node, slots) {
    const { parent, index } = node
    const count = parent.children.length
    const nearEdge = Math.min(index, count - 1 - index) < Math.floor(slots / 2)
    const showJumps = slots >= 6 && count > slots
    const width = showJumps ? slots - (nearEdge ? 1 : 2) : Math.min(slots, count)
    const start = Math.max(0, Math.min(index - Math.floor(width / 2), count - width))
    const dots = document.createElement('span')
    dots.className = 'hns-dots'

    function jump(direction) {
      const to = Math.max(0, Math.min(count - 1, index + direction * width))
      const more = button('…', 'Jump to sibling ' + (to + 1), () => switchTo(node, to - index))
      dots.append(more)
    }

    if (showJumps && start > 0) jump(-1)
    for (let i = start; i < start + width; i++) {
      const dot = button('', 'Sibling ' + (i + 1), () => {
        if (i !== index) switchTo(node, i - index)
      })
      dot.className = 'hns-dot'
      dot.dataset.index = i
      if (i === index) dot.setAttribute('aria-current', 'true')
      dots.append(dot)
    }
    if (showJumps && start + width < count) jump(1)
    return dots
  }

  function fitCarousel(node) {
    const nav = node.row.querySelector('.hns-nav')
    if (!nav) return
    const available = nav.clientWidth -
      nav.querySelector('.hns-count').offsetWidth -
      2 * nav.lastElementChild.offsetWidth
    const slots = Math.max(1, Math.floor(available / 20))
    if (Number(nav.dataset.slots) === slots) return
    nav.dataset.slots = slots
    nav.querySelector('.hns-dots')?.remove()
    nav.lastElementChild.before(carousel(node, slots))
  }

  function pin(node) {
    const { row, parent, index } = node
    row.classList.add('hns-pinned')
    row.tabIndex = -1
    const count = parent.children.length
    if (count < 2) return

    const nav = document.createElement('span')
    nav.className = 'hns-nav'
    const previous = button('‹', 'Previous sibling', () => switchTo(node, -1))
    const next = button('›', 'Next sibling', () => switchTo(node, 1))
    previous.disabled = index === 0
    next.disabled = index === count - 1
    const counter = document.createElement('span')
    counter.className = 'hns-count'
    counter.textContent = `${index + 1}/${count}`
    nav.append(counter, previous, next)
    row.querySelector('.comhead').append(nav)

    const sibling = parent.children[index + 1]?.row
    if (!sibling) return
    const author = sibling.querySelector('.comhead a')?.textContent || '[deleted]'
    const ghost = button('', 'Next comment by ' + author, () => switchTo(node, 1))
    ghost.className = 'hns-ghost'
    const header = document.createElement('span')
    header.className = 'comhead'
    header.textContent = author
    const preview = document.createElement('span')
    preview.className = 'comment c00'
    preview.textContent = sibling.querySelector('.commtext')?.textContent || '[deleted]'
    ghost.append(header, preview)
    row.cells[0].append(ghost)
    preview.style.width = row.querySelector('.default').clientWidth + 'px'
  }

  function render() {
    for (const { row } of path) {
      row.classList.remove('hns-pinned')
      row.removeAttribute('tabindex')
      row.querySelectorAll('.hns-nav, .hns-ghost, .hns-status').forEach(element => element.remove())
    }
    path = []
    tree.classList.toggle('hns-stack', stacked)
    toggle.textContent = stacked ? '[classic]' : '[stack]'
    toggle.setAttribute('aria-label', stacked ? 'Show classic comments' : 'Show stacked comments')
    if (!stacked) return
    let parent = root
    while (parent.children.length) {
      parent = parent.children[parent.selected]
      path.push(parent)
      pin(parent)
      fitCarousel(parent)
    }
    if (historyReady) {
      updateStatus()
      requestAnimationFrame(recordVisible)
    }
  }

  function switchTo(node, delta) {
    const target = node.parent.children[node.index + delta]
    if (!target) return
    const y = scrollY
    node.parent.selected = target.index
    render()
    target.row.focus({ preventScroll: true })
    const limit = target.row.getBoundingClientRect().bottom + scrollY - 64
    const offset = Math.min(y, Math.max(0, limit))
    document.body.style.setProperty('--hns-min-height', (offset + innerHeight) + 'px')
    scrollTo(0, offset)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const slide = target.row.cells[0].firstElementChild.animate([
        { transform: `translateX(${Math.sign(delta) * 32}px)`, opacity: .55 },
        { transform: 'translateX(0)', opacity: 1 }
      ], { duration: 150, easing: 'ease-out' })
      slide.onfinish = recordVisible
    }
  }

  function visibleComment() {
    const candidates = stacked ? path : comments.values()
    for (const node of candidates) {
      const box = node.row.getBoundingClientRect()
      if (box.bottom > 0 && box.top < innerHeight) return node
    }
  }

  document.addEventListener('keydown', event => {
    if (!stacked || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !event.key.startsWith('Arrow') || event.target.isContentEditable ||
        event.target.closest('input, textarea, select')) return
    const focused = comments.get(event.target.closest('.comtr')?.id)
    const box = focused?.row.getBoundingClientRect()
    const current = box?.bottom > 0 && box.top < innerHeight ? focused : visibleComment()
    if (!current) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      switchTo(current, event.key === 'ArrowRight' ? 1 : -1)
      return
    }
    const target = path[path.indexOf(current) + (event.key === 'ArrowDown' ? 1 : -1)]
    if (!target) return
    event.preventDefault()
    target.row.focus({ preventScroll: true })
    target.row.scrollIntoView({ block: 'nearest' })
  })

  let start
  tree.addEventListener('touchstart', event => {
    start = null
    if (!stacked || event.touches.length !== 1 || event.target.closest('input, textarea')) return
    const node = comments.get(event.target.closest('.comtr')?.id)
    if (!node) return
    const pre = event.target.closest('pre')
    if (pre && pre.scrollWidth > pre.clientWidth) return
    const { anchorNode, anchorOffset, focusNode, focusOffset } = getSelection()
    start = { node, touch: event.touches[0], anchorNode, anchorOffset, focusNode, focusOffset }
  }, { passive: true })
  tree.addEventListener('touchcancel', () => { start = null })
  tree.addEventListener('touchend', event => {
    if (!start) return
    const { node, touch, anchorNode, anchorOffset, focusNode, focusOffset } = start
    start = null
    const end = event.changedTouches[0]
    const dx = end.clientX - touch.clientX
    const dy = end.clientY - touch.clientY
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    const selection = getSelection()
    if (!selection.isCollapsed && (selection.anchorNode !== anchorNode || selection.anchorOffset !== anchorOffset ||
        selection.focusNode !== focusNode || selection.focusOffset !== focusOffset)) return
    event.preventDefault()
    switchTo(node, dx < 0 ? 1 : -1)
  }, { passive: false })

  function revealHash() {
    const target = comments.get(location.hash.slice(1))
    if (!stacked || !target) return
    for (let node = target; node.parent; node = node.parent) node.parent.selected = node.index
    render()
    target.row.scrollIntoView()
  }

  let historyReady = false
  const storage = (globalThis.browser ?? chrome).storage.local
  const childrenFirst = [...comments.values()].reverse()

  function updateStatus() {
    for (const node of childrenFirst) {
      node.newReplies = node.children.some(child => child.fresh || child.newReplies)
      node.explored = node.seen || node.children.some(child => child.explored)
      node.complete = node.seen && node.children.every(child => child.complete)
    }
    for (const node of path) {
      for (const dot of node.row.querySelectorAll('.hns-dot')) {
        const sibling = node.parent.children[dot.dataset.index]
        const state = sibling.complete ? 'read' : sibling.explored ? 'partial' : 'unseen'
        dot.dataset.state = state
        dot.title = 'Sibling ' + (sibling.index + 1) + ' of ' + node.parent.children.length + ' · ' + state
        dot.setAttribute('aria-label', dot.title)
      }
      const next = node.parent.children[node.index + 1]
      if (!next) continue
      const ghost = node.row.querySelector('.hns-ghost')
      const marker = next.fresh ? '●' : next.newReplies ? '↳' : ''
      ghost.querySelector('.comhead').textContent = marker + ' ' +
        (next.row.querySelector('.comhead a')?.textContent || '[deleted]')
      ghost.title = next.fresh ? 'New comment' : next.newReplies ? 'New replies' :
        next.complete ? 'Entire branch read' : 'Next comment'
      ghost.classList.toggle('hns-seen', next.seen && !next.newReplies)
    }
  }

  function fullyViewed(node) {
    const rect = node.row.querySelector('.commtext')?.getBoundingClientRect()
      ?? node.row.getBoundingClientRect()
    const viewport = window.visualViewport
    const start = viewport.offsetTop - rect.top
    const end = start + viewport.height
    if (!rect.height || end <= 0 || start >= rect.height ||
        rect.left < viewport.offsetLeft || rect.right > viewport.offsetLeft + viewport.width) return false
    if (rect.height <= viewport.height) return start <= 0 && end >= rect.height

    // Keep disjoint spans separate when a jump skips the middle of a long comment.
    if (node.height !== rect.height) {
      node.height = rect.height
      node.spans = []
    }
    const spans = []
    node.spans.push([start, end])
    for (const span of node.spans.sort((a, b) => a[0] - b[0])) {
      const last = spans.at(-1)
      if (last && last[1] >= span[0]) last[1] = Math.max(last[1], span[1])
      else spans.push(span)
    }
    node.spans = spans
    return spans[0][0] <= 0 && spans[0][1] >= rect.height
  }

  function recordVisible() {
    if (!historyReady || !stacked || document.hidden) return
    const changes = {}
    for (const node of path) {
      if (node.seen || !fullyViewed(node)) continue
      node.seen = true
      changes['read:' + node.row.id] = Date.now()
    }
    if (Object.keys(changes).length) {
      updateStatus()
      storage.set(changes).catch(console.error)
    }
  }

  async function loadHistory() {
    const now = Date.now()
    const cutoff = now - 30 * 86400000
    const records = await storage.get(null)
    const expired = Object.keys(records).filter(key => records[key] < cutoff)
    const params = new URLSearchParams(location.search)
    const page = `page:${params.get('id')}:${params.get('p') || 1}`
    const returning = records[page] >= cutoff
    const changes = { [page]: now }
    for (const [id, node] of comments) {
      node.seen = records['read:' + id] >= cutoff
      node.fresh = returning && !node.seen && !(records['known:' + id] >= cutoff)
      changes['known:' + id] = now
    }
    if (expired.length) await storage.remove(expired)
    historyReady = true
    updateStatus()
    recordVisible()
    await storage.set(changes)
  }

  render()
  revealHash()
  window.addEventListener('hashchange', revealHash)
  window.addEventListener('scroll', recordVisible, { passive: true })
  window.addEventListener('resize', () => {
    path.forEach(fitCarousel)
    if (historyReady) updateStatus()
    recordVisible()
  })
  visualViewport.addEventListener('scroll', recordVisible)
  visualViewport.addEventListener('resize', recordVisible)
  document.addEventListener('visibilitychange', recordVisible)
  loadHistory().catch(console.error)
})()
