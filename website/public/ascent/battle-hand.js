import {termButton} from './combat-terms.js'

// An inspect-only card is selectable, but cannot arm a target or issue a play.
export function bindBattleHand(panel){
  const doc=panel.ownerDocument
  const cardAt=target=>target?.closest?.('.illustrated .battle-hand .card')
  const canPlay=card=>card?.dataset.act==='play'&&!card.disabled
  let preview,held,drag,press,selection,cancelClick=false
  function clearPreview(animated=true){
    const previous=preview
    preview=null
    if(!previous)return
    if(!animated||!previous.classList.contains('hand-lift')||doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches){
      previous.remove();return
    }
    previous.classList.add('hand-lowering')
    setTimeout(()=>previous.remove(),190)
  }
  function clearSelection(){
    if(!selection)return
    const {card,arena,target,ticker,label}=selection
    card.classList.remove('hand-selected')
    card.setAttribute('aria-pressed','false')
    if(target){
      target.closest('.arena-unit').classList.remove('aimed-at')
      target.hidden=true
    }
    delete arena.dataset.aim
    ticker.textContent=label
    selection=null
  }
  function select(card){
    clearSelection()
    const arena=panel.querySelector('.ascent-arena')
    if(!arena)return
    const target=canPlay(card)?arena.querySelector(`[data-confirm-target="${card.dataset.aim}"]`):null
    if(canPlay(card)&&!target)return
    const ticker=arena.querySelector('[data-ticker]')
    selection={card,arena,target,ticker,label:ticker.textContent}
    card.classList.add('hand-selected')
    card.setAttribute('aria-pressed','true')
    if(target){
      arena.dataset.aim=card.dataset.aim
      target.closest('.arena-unit').classList.add('aimed-at')
      target.hidden=false
    }
    const name=card.querySelector('.card-title b').textContent
    ticker.textContent=target?`已选「${name}」 · 点目标或再次点牌确认`:`「${name}」 · 能量不足，仅可查看`
    if(!target||arena.classList.contains('battle-canvas'))inspect(card)
  }
  function playSelected(){
    const card=selection?.card
    clearSelection()
    clearPreview()
    if(card?.isConnected&&canPlay(card)){
      card.focus({preventScroll:true})
      card.click()
    }
  }
  function inspect(card){
    clearPreview(false)
    if(!card||drag||!card.isConnected||panel.hasAttribute('data-resolving'))return
    const source=card.getBoundingClientRect()
    preview=doc.createElement('aside')
    preview.className='hand-preview'
    const terms=selection?.card===card&&card.dataset.terms?.split(' ').filter(Boolean)
    if(!terms?.length)preview.setAttribute('aria-hidden','true')
    const math=card.querySelector('.roll-body[title],.prediction[title]')?.title
    if(card.closest('.battle-canvas')){
      preview.classList.add('hand-lift')
      const replica=doc.createElement('span')
      replica.className='card tarot-card'
      for(const cls of card.classList)if(cls.startsWith('tier-')||cls==='fate')replica.classList.add(cls)
      for(const k of ['--career-left','--career-right','--school-tint'])replica.style.setProperty(k,card.style.getPropertyValue(k))
      if(card.hasAttribute('data-upgraded'))replica.setAttribute('data-upgraded','')
      replica.replaceChildren(...[...card.childNodes].map(node=>node.cloneNode(true)))
      const rules=replica.querySelector('.card-rule')
      if(rules&&!rules.querySelector('.description')){
        const description=doc.createElement('span')
        description.className='description'
        description.textContent=card.dataset.rule
        rules.prepend(description)
      }
      if(rules&&card.dataset.act==='inspectHand'){
        const notice=doc.createElement('small')
        notice.className='hand-inspect-notice'
        notice.textContent='能量不足 · 不能打出'
        rules.append(notice)
      }
      preview.append(replica)
    }else{
      const name=doc.createElement('b')
      name.textContent=card.querySelector('.card-title b').textContent
      const text=doc.createElement('p')
      text.textContent=math?.includes(card.dataset.rule)?math:[card.dataset.rule,math].filter(Boolean).join('\n')
      preview.append(name,text)
    }
    if(terms?.length){
      preview.insertAdjacentHTML('afterbegin',`<div class="hand-terms" aria-label="卡牌术语">${terms.map(name=>termButton(name)).join('')}</div>`)
    }
    panel.append(preview)
    const win=doc.defaultView
    const halfWidth=preview.offsetWidth/2
    const center=Math.max(halfWidth+7,Math.min(win.innerWidth-halfWidth-7,source.left+source.width/2))
    preview.style.left=center+'px'
    preview.style.top=Math.max(8,source.top-preview.offsetHeight-9)+'px'
  }
  function cancelDrag(){
    clearTimeout(held)
    if(drag){
      drag.ghost.remove()
      drag.card.classList.remove('hand-dragging')
      drag.arena.querySelector('.aimed-at')?.classList.remove('aimed-at')
      delete drag.arena.dataset.aim
      drag=null
    }
    press=null
  }
  function point(x,y){
    const {arena,card,ghost,bounds}=drag
    const actors=arena.querySelector('.battle-actors')?.getBoundingClientRect()
    const at=actors?.width?actors:(arena.querySelector('.battle-zone')||arena).getBoundingClientRect()
    const wantsEnemy=card.dataset.aim==='enemy'
    const inside=x>=at.left&&x<=at.right&&y>=at.top&&y<=at.bottom
    const valid=inside&&(!wantsEnemy||x>=at.left+at.width*.5)
    const actor=arena.querySelector(wantsEnemy?'.arena-unit.enemy':'.arena-unit.hero')
    actor?.classList.toggle('aimed-at',valid)
    arena.dataset.aim=valid?(wantsEnemy?'enemy':'hero'):'waiting'
    if(wantsEnemy){
      const dx=x-(bounds.x+bounds.width/2),dy=y-(bounds.y+bounds.height/2)
      ghost.style.width=Math.hypot(dx,dy)+'px'
      ghost.style.transform=`translate(${bounds.x+bounds.width/2}px,${bounds.y+bounds.height/2}px) rotate(${Math.atan2(dy,dx)}rad)`
    }else ghost.style.transform=`translate(${x-33}px,${y-42}px)`
    return valid
  }
  function down(e){
    cancelClick=false
    const card=cardAt(e.target)
    if(!card||!e.isPrimary||e.button!==0||panel.hasAttribute('data-resolving'))return
    const arena=panel.querySelector('.ascent-arena')
    if(!arena)return
    press={card,arena,pointer:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'}
    if(press.touch)held=setTimeout(()=>{cancelClick=true;inspect(card)},440)
  }
  function move(e){
    if(!press||e.pointerId!==press.pointer)return
    if(!drag&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<8)return
    clearTimeout(held);clearPreview()
    if(press.touch||!canPlay(press.card))return
    if(!drag){
      clearSelection()
      const {card,arena}=press
      const ghost=doc.createElement('div')
      const wantsEnemy=card.dataset.aim==='enemy'
      const bounds=card.getBoundingClientRect()
      ghost.className=wantsEnemy?'hand-arrow':'hand-ghost'
      if(!wantsEnemy)ghost.textContent=card.querySelector('.card-title b').textContent
      ghost.setAttribute('aria-hidden','true')
      panel.append(ghost)
      card.classList.add('hand-dragging')
      drag={card,arena,ghost,bounds}
      cancelClick=true
      panel.setPointerCapture(e.pointerId)
    }
    e.preventDefault()
    point(e.clientX,e.clientY)
  }
  function up(e){
    if(e.pointerId!==press?.pointer)return
    const use=drag&&point(e.clientX,e.clientY)?drag.card:null
    cancelDrag()
    if(use?.isConnected&&canPlay(use)){
      clearPreview()
      use.click()
    }
  }
  function click(e){
    if(cancelClick&&e.isTrusted&&(e.pointerType||e.detail||e.sourceCapabilities?.firesTouchEvents)){
      cancelClick=false
      e.preventDefault();e.stopImmediatePropagation()
      return
    }
    if(panel.hasAttribute('data-resolving'))return
    if(e.target.closest?.('[data-act="combatTerm"], .combat-term-dialog'))return
    if(e.target.closest?.('[data-confirm-target]')){
      clearPreview()
      e.preventDefault();e.stopImmediatePropagation()
      if(selection?.target===e.target.closest('[data-confirm-target]'))playSelected()
      return
    }
    const card=cardAt(e.target)
    if(!e.isTrusted||!card||card.disabled){
      clearPreview()
      clearSelection()
      return
    }
    e.preventDefault();e.stopImmediatePropagation()
    if(selection?.card===card){
      if(canPlay(card))playSelected()
      else if(!preview)inspect(card)
    }else{
      clearPreview()
      select(card)
    }
  }
  const key=e=>{if(e.key==='Escape'&&!e.target.closest?.('dialog')&&(drag||preview||selection)){e.preventDefault();e.stopPropagation();cancelDrag();clearPreview();clearSelection()}}
  const beginInspect=e=>{if(e.pointerType==='mouse'&&!selection&&cardAt(e.target)!==cardAt(e.relatedTarget))inspect(cardAt(e.target))}
  const endInspect=e=>{if(e.pointerType==='mouse'&&!selection&&cardAt(e.target)!==cardAt(e.relatedTarget))clearPreview()}
  const focus=e=>{const card=cardAt(e.target);if(card&&e.target.matches(':focus-visible'))inspect(card)}
  const blur=e=>{if(!selection&&!preview?.contains(e.relatedTarget))clearPreview()}
  const events=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancelDrag],['lostpointercapture',cancelDrag],
    ['pointerover',beginInspect],['pointerout',endInspect],['focusin',focus],['focusout',blur],['keydown',key],['click',click,true]]
  for(const [type,handler,capture] of events)panel.addEventListener(type,handler,capture)
  return ()=>{cancelDrag();clearPreview(false);clearSelection();for(const [type,handler,capture] of events)panel.removeEventListener(type,handler,capture)}
}
