// Optional enhancement for a standalone introduction. Load once with defer.
(() => {
  const page = document.querySelector('link[rel="canonical"]')
  const shots = [...document.querySelectorAll('a[data-intro-shot]')]
  const dialog = document.createElement('dialog')
  if (typeof dialog.showModal !== 'function') return
  dialog.className = 'intro-tools'
  const make = (parent, tag, text) => {
    const el = document.createElement(tag)
    if (text) el.textContent = text
    parent.append(el)
    return el
  }
  const button = (parent, label, click) => {
    const b = make(parent, 'button', label)
    b.type = 'button'
    b.onclick = click
    return b
  }
  const top = make(dialog, 'header')
  const heading = make(top, 'strong')
  const close = button(top, '닫기', () => dialog.close())
  close.autofocus = true
  const body = make(dialog, 'div')
  const actions = make(dialog, 'footer')
  const status = make(dialog, 'p')
  status.setAttribute('role', 'status')
  document.body.append(dialog)
  let opener, index
  function prepare(title, trigger) {
    opener = trigger
    index = null
    dialog.setAttribute('aria-label', title)
    heading.textContent = title
    body.replaceChildren()
    actions.replaceChildren()
    status.textContent = ''
  }
  dialog.onclose = () => { if (opener?.isConnected) opener.focus({preventScroll: true}) }
  function view(n) {
    index = (n + shots.length) % shots.length
    const shot = shots[index]
    const img = body.querySelector('img')
    img.alt = shot.querySelector('img')?.alt || shot.dataset.introShot
    img.src = shot.href
    status.textContent = (shot.dataset.introShot || img.alt) + ' · ' + (index + 1) + ' / ' + shots.length
  }
  dialog.onkeydown = event => {
    if (index === null || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    view(index + (event.key === 'ArrowLeft' ? -1 : 1))
  }
  shots.forEach((shot, i) => {
    shot.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.shiftKey || event.altKey || event.ctrlKey || event.button) return
      event.preventDefault()
      prepare('화면 크게 보기', shot)
      make(body, 'img')
      if (shots.length > 1) {
        button(actions, '이전 화면', () => view(index - 1))
        button(actions, '다음 화면', () => view(index + 1))
      }
      view(i)
      dialog.showModal()
    })
  })
  if (!page?.href) return
  const url = new URL(page.href)
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return
  document.querySelectorAll('button[data-intro-share]').forEach(trigger => {
    trigger.hidden = false
    trigger.addEventListener('click', () => {
      prepare('소개 페이지 공유하기', trigger)
      const input = make(body, 'input')
      input.setAttribute('aria-label', '소개 페이지 주소')
      input.value = url.href
      input.readOnly = true
      input.onclick = () => input.select()
      if (navigator.share) button(actions, '기기로 공유', async () => {
        try {
          await navigator.share({title: document.title, url: url.href})
          if (input.isConnected && dialog.open) dialog.close()
        } catch (e) {
          if (e.name !== 'AbortError' && input.isConnected) status.textContent = '링크 복사를 눌러 주세요.'
        }
      })
      button(actions, '링크 복사', async () => {
        try {
          await navigator.clipboard.writeText(url.href)
          if (input.isConnected) status.textContent = '링크를 복사했어요.'
        } catch {
          if (dialog.open && input.isConnected) {
            input.focus()
            input.select()
            status.textContent = '선택한 주소를 길게 누르거나 Ctrl+C로 복사하세요.'
          }
        }
      })
      dialog.showModal()
    })
  })
})()
