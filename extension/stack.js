(() => {
  const logo = document.querySelector('#hnmain img[src="y18.svg"]')?.closest('td')
  if (logo) {
    logo.style.paddingRight = '12px'
    logo.parentElement.append(logo)
  }

  const tree = document.querySelector('table.comment-tree')
  const story = document.querySelector('.fatitem:has(.submission .titleline)')
  const form = story?.querySelector('form[action="comment"]')
  const editor = form?.querySelector('textarea[name="text"]')
  const params = new URLSearchParams(location.search)
  const replying = editor && params.get('hns_reply') === '1'

  // Temporary extension reloads can leave the previous markup behind.
  for (const element of document.querySelectorAll('.hns-toolbar, .hns-actions, .hns-floating, .hns-story .hns-menu, .hns-reply')) {
    element.remove()
  }

  const actions = document.createElement('dialog')
  actions.className = 'hns-actions'
  actions.addEventListener('click', event => {
    if (event.target === actions || event.target.closest('a')) actions.close()
  })
  document.body.append(actions)

  function menuButton(click, label = 'Comment actions') {
    const menu = button('☰', label, click)
    menu.className = 'hns-menu'
    menu.setAttribute('aria-haspopup', 'dialog')
    menu.title = label
    return menu
  }

  let selectedRow
  const floating = menuButton(() => showActions(selectedRow))
  floating.classList.add('hns-floating')
  floating.hidden = true
  floating.addEventListener('mousedown', event => event.preventDefault())
  document.body.append(floating)

  const subline = document.querySelector('.fatitem .subline')
  const count = Array.from(subline?.querySelectorAll('a') ?? []).find(link => /(?:comments?|discuss)$/.test(link.textContent.trim()))
  const title = story?.querySelector('.titleline')
  const age = subline?.querySelector('.age')
  if (title && age) {
    story.classList.add('hns-story')
    title.after(menuButton(() => showActions(story), 'Story actions'))
    let links = subline.querySelector('.hns-story-links')
    if (!links) {
      links = document.createElement('span')
      links.className = 'hns-story-links'
      links.hidden = true
      age.after(links)
      while (links.nextSibling && links.nextSibling !== count) links.append(links.nextSibling)
      if (count) count.before(' | ')
    }
    if (!replying && editor && !editor.value && editor !== document.activeElement) {
      form.hidden = true
      const reply = document.createElement('a')
      reply.className = 'hns-reply'
      reply.textContent = 'reply'
      reply.href = 'item?' + new URLSearchParams({ id: story.querySelector('.submission').id, hns_reply: '1' })
      const favorite = links.querySelector('a[href^="fave?"], a[href^="unfave?"]')
      if (favorite) favorite.after(reply)
      else links.append(reply)
    }
  }
  if (replying) {
    document.title = 'Reply | ' + document.title
    if (tree) tree.hidden = true
    const submit = form.querySelector('input[type="submit"]:not([name])')
    if (submit) submit.value = 'reply'
    editor.focus()
    return
  }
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
    storage.set({ view: stacked ? 'stack' : 'tree' }).catch(console.error)
    render()
    if (anchor?.offsetHeight) scrollBy(0, anchor.getBoundingClientRect().top - top)
  })
  toggle.className = 'hns-toggle'
  const toolbar = document.createElement('span')
  toolbar.className = 'hns-toolbar'
  const current = document.createElement('span')
  toolbar.append(current, ' ', toggle)
  if (count) count.after(' ', toolbar)
  else if (subline) subline.append(' ', toolbar)
  else {
    toolbar.classList.add('comhead')
    tree.before(toolbar)
  }

  let stacked = false
  let path = Array.from(tree.querySelectorAll('.hns-pinned'), row => comments.get(row.id))

  function carousel(node, slots) {
    const { parent, index } = node
    const count = parent.children.length
    const width = Math.min(slots, count)
    const start = Math.max(0, Math.min(index - Math.floor(width / 2), count - width))
    const dots = document.createElement('span')
    dots.className = 'hns-dots'

    for (let i = start; i < start + width; i++) {
      const dot = button('', 'Sibling ' + (i + 1), () => {
        if (i !== index) switchTo(node, i - index)
      })
      dot.className = 'hns-dot'
      dot.dataset.index = i
      if (i === index) dot.setAttribute('aria-current', 'true')
      dots.append(dot)
    }
    return dots
  }

  function fitCarousel(node) {
    const nav = node.row.querySelector('.hns-nav')
    if (!nav) return
    const counter = nav.querySelector('.hns-count')
    const dotWidth = parseFloat(getComputedStyle(nav).getPropertyValue('--hns-dot-width'))
    const available = nav.getBoundingClientRect().width - counter.getBoundingClientRect().width
    const slots = Math.max(1, Math.floor(available / dotWidth))
    if (node.parent.children.length <= slots) counter.setAttribute('aria-hidden', 'true')
    else counter.removeAttribute('aria-hidden')
    if (Number(nav.dataset.slots) === slots) return
    nav.dataset.slots = slots
    nav.querySelector('.hns-dots')?.remove()
    counter.before(carousel(node, slots))
  }

  function pin(node) {
    const { row, parent, index } = node
    row.classList.add('hns-pinned')
    row.tabIndex = -1
    const count = parent.children.length
    const menu = menuButton(() => showActions(row))
    row.querySelector('.comhead').append(menu)
    if (count < 2) return

    const counter = document.createElement('span')
    counter.className = 'hns-count'
    counter.textContent = `${index + 1}/${count}`
    const nav = document.createElement('span')
    nav.className = 'hns-nav'
    nav.append(counter)
    menu.before(nav)
  }

  function render() {
    cancelSwipe()
    for (const { row } of path) {
      row.classList.remove('hns-pinned')
      row.removeAttribute('tabindex')
      row.querySelectorAll('.hns-nav, .hns-menu, .hns-count, .hns-ghost, .hns-status').forEach(element => element.remove())
    }
    path = []
    tree.classList.toggle('hns-stack', stacked)
    current.textContent = stacked ? '[stack]' : '[tree]'
    toggle.textContent = stacked ? 'tree' : 'stack'
    toggle.setAttribute('aria-label', stacked ? 'Show comment tree' : 'Show stacked comments')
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
    if (!reducedMotion.matches) {
      const slide = target.row.cells[0].firstElementChild.animate([
        { transform: `translateX(${Math.sign(delta) * 22}px)`, opacity: .78 },
        { transform: 'translateX(0)', opacity: 1 }
      ], { duration: 135, easing: 'ease-out' })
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

  const vimKeys = { h: 'ArrowLeft', j: 'ArrowDown', k: 'ArrowUp', l: 'ArrowRight' }
  document.addEventListener('keydown', event => {
    const key = vimKeys[event.key] ?? event.key
    if (!stacked || actions.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.defaultPrevented || event.isComposing || !key.startsWith('Arrow') || event.target.isContentEditable ||
        event.target.closest('input, textarea, select')) return
    const focused = comments.get(event.target.closest('.comtr')?.id)
    const box = focused?.row.getBoundingClientRect()
    const current = box?.bottom > 0 && box.top < innerHeight ? focused : visibleComment()
    if (!current) return
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      event.preventDefault()
      switchTo(current, key === 'ArrowRight' ? 1 : -1)
      return
    }
    const target = path[path.indexOf(current) + (key === 'ArrowDown' ? 1 : -1)]
    if (!target) return
    event.preventDefault()
    target.row.focus({ preventScroll: true })
    target.row.scrollIntoView({ block: 'nearest' })
  })

  function placeMenu() {
    floating.hidden = true
    const selection = getSelection()
    if (actions.open || selection.isCollapsed || !selection.rangeCount) return
    const range = selection.getRangeAt(0)
    const container = range.commonAncestorContainer
    const element = container.nodeType === Node.ELEMENT_NODE ? container : container.parentElement
    const row = element?.closest('.commtext')?.closest('.comtr')
    if (!row || !tree.contains(row)) return
    const rect = range.getBoundingClientRect()
    const { offsetTop, offsetLeft, width, height } = visualViewport
    if (!rect.height || rect.bottom < offsetTop || rect.top > offsetTop + height) return
    selectedRow = row
    floating.hidden = false
    const right = offsetLeft + width - floating.offsetWidth - 8
    const bottom = offsetTop + height - floating.offsetHeight - 8
    floating.style.left = Math.min(right, Math.max(offsetLeft + 8, rect.right + 12)) + 'px'
    floating.style.top = (rect.bottom + 32 <= bottom ? rect.bottom + 32 :
      Math.max(offsetTop + 8, rect.top - floating.offsetHeight - 32)) + 'px'
  }
  document.addEventListener('selectionchange', placeMenu)
  window.addEventListener('scroll', placeMenu, { passive: true })
  visualViewport.addEventListener('resize', placeMenu)
  visualViewport.addEventListener('scroll', placeMenu)
  actions.addEventListener('close', placeMenu)

  function showActions(row) {
    actions.replaceChildren()
    const isStory = row === story
    actions.setAttribute('aria-label', isStory ? 'Story actions' : 'Comment actions')
    const undo = row.querySelector(':is(.comhead, .subline) :is([id^="unv_"] a, a[id^="un_"], a[href*="vote?"][href*="how=un"])')
    const up = row.querySelector('.votelinks a[id^="up_"]')
    const down = row.querySelector('.votelinks a[id^="down_"]')
    const voteKey = 'hns-vote:' + document.querySelector('#me')?.textContent + ':' + up?.id
    function voteButton(link, label, active) {
      if (!link || link.closest('.nosee, .noshow')) return
      const vote = button(label, label, () => {
        actions.close()
        link.click()
        if (active) sessionStorage.removeItem(voteKey)
        else if (link.matches('.nosee')) sessionStorage.setItem(voteKey, link === up ? 'upvoted' : 'downvoted')
      })
      vote.setAttribute('aria-pressed', String(active))
      actions.append(vote)
    }
    if (undo) {
      const label = undo.textContent.trim() === 'undown' ? 'downvoted' : 'upvoted'
      voteButton(undo, '✓ ' + label + ' · undo', true)
    } else if (up?.matches('.nosee') && (!down || down.matches('.nosee'))) {
      const status = document.createElement('span')
      status.textContent = '✓ ' + (sessionStorage.getItem(voteKey) ?? 'voted')
      actions.append(status)
    } else {
      voteButton(up, 'upvote', false)
      voteButton(down, 'downvote', false)
    }
    const links = isStory ? row.querySelectorAll('.hns-story-links a') : row.querySelectorAll('.comhead a, .reply a')
    for (const link of links) {
      if (link === undo || link.closest('.nosee, .noshow')) continue
      if (link.closest('.navs') && !link.matches('[href^="vouch?"], [href^="unvouch?"]')) continue
      const text = link.textContent.trim()
      const label = link.closest('.age') ? 'permalink' : link.matches('[href^="user?"]') ? text : text.toLowerCase()
      if (!label) continue
      if (link.matches('.clicky') || !['http:', 'https:'].includes(link.protocol)) {
        actions.append(button(label, label, () => {
          actions.close()
          link.click()
        }))
      } else {
        const item = document.createElement('a')
        item.href = link.href
        item.textContent = label
        item.target = link.target
        item.rel = link.rel
        actions.append(item)
      }
    }
    if (!actions.childElementCount) return
    const cancel = button('cancel', 'cancel', () => actions.close())
    cancel.autofocus = true
    actions.append(cancel)
    const page = document.querySelector('#hnmain') ?? document.body
    const background = getComputedStyle(page).backgroundColor
    actions.style.backgroundColor = background === 'rgba(0, 0, 0, 0)' ? 'Canvas' : background
    actions.style.color = getComputedStyle(tree?.querySelector('.commtext.c00') ?? row.querySelector('.titleline a, .comhead') ?? row).color
    actions.style.borderTopColor = getComputedStyle(page.querySelector('td[bgcolor]') ?? page).backgroundColor
    floating.hidden = true
    actions.showModal()
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let start

  function clearPreview() {
    if (!start?.preview) return
    start.preview.remove()
    start.node.row.cells[0].firstElementChild.style.removeProperty('translate')
    start.preview = null
  }

  function cancelSwipe() {
    clearPreview()
    start = null
  }

  function swipeDelta(touch, threshold) {
    const dx = touch.clientX - start.touch.clientX
    const dy = touch.clientY - start.touch.clientY
    if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * 1.5) return 0
    const selection = getSelection()
    if (!selection.isCollapsed && (selection.anchorNode !== start.anchorNode || selection.anchorOffset !== start.anchorOffset ||
        selection.focusNode !== start.focusNode || selection.focusOffset !== start.focusOffset)) return 0
    return dx
  }

  function previewSibling(sibling, direction) {
    const cell = start.node.row.cells[0]
    const preview = document.createElement('div')
    preview.className = 'hns-preview'
    preview.setAttribute('aria-hidden', 'true')
    preview.style.top = Math.max(0, -cell.getBoundingClientRect().top) + 'px'
    if (direction > 0) preview.style.right = '0'
    else preview.style.left = '0'
    const author = document.createElement('span')
    author.className = 'comhead'
    const marker = sibling.fresh ? '● ' : sibling.newReplies ? '↳ ' : ''
    author.textContent = marker + (sibling.row.querySelector('.comhead a')?.textContent || '[deleted]')
    const text = document.createElement('div')
    text.className = 'comment c00'
    text.textContent = sibling.row.querySelector('.commtext')?.textContent || '[deleted]'
    text.style.width = cell.clientWidth + 'px'
    preview.append(author, text)
    cell.append(preview)
    return preview
  }

  function updateZoom() {
    tree.classList.toggle('hns-zoomed', visualViewport.scale > 1)
    if (visualViewport.scale > 1) cancelSwipe()
  }
  updateZoom()
  visualViewport.addEventListener('resize', updateZoom)

  tree.addEventListener('touchstart', event => {
    cancelSwipe()
    if (event.touches.length !== 1 || event.target.closest('input, textarea')) return
    const node = comments.get(event.target.closest('.comtr')?.id)
    if (!node) return
    if (!stacked || visualViewport.scale > 1) return
    const pre = event.target.closest('pre')
    if (pre && pre.scrollWidth > pre.clientWidth) return
    const { anchorNode, anchorOffset, focusNode, focusOffset } = getSelection()
    start = { node, touch: event.touches[0], anchorNode, anchorOffset, focusNode, focusOffset }
  }, { passive: true })
  tree.addEventListener('touchmove', event => {
    if (!start || reducedMotion.matches) return
    if (event.touches.length !== 1 || visualViewport.scale > 1) return cancelSwipe()
    const dx = swipeDelta(event.touches[0], 10)
    const direction = -Math.sign(dx)
    if (direction !== start.direction) clearPreview()
    if (!dx) return
    const { node } = start
    const sibling = node.parent.children[node.index + direction]
    if (!sibling) return
    start.direction = direction
    start.preview ??= previewSibling(sibling, direction)
    const distance = Math.min(56, (Math.abs(dx) - 10) * .55)
    start.preview.style.width = distance + 'px'
    node.row.cells[0].firstElementChild.style.translate = -direction * distance + 'px'
  }, { passive: true })
  tree.addEventListener('touchcancel', cancelSwipe)
  tree.addEventListener('touchend', event => {
    if (!start) return
    const { node } = start
    const dx = swipeDelta(event.changedTouches[0], 44)
    cancelSwipe()
    if (!dx || visualViewport.scale > 1) return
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

  async function loadHistory(records) {
    const now = Date.now()
    const cutoff = now - 30 * 86400000
    const expired = Object.keys(records).filter(key => typeof records[key] === 'number' && records[key] < cutoff)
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
  storage.get(null).catch(error => {
    console.error(error)
    return {}
  }).then(records => {
    stacked = records.view !== 'tree'
    render()
    revealHash()
    return loadHistory(records)
  }).catch(console.error)
})()
