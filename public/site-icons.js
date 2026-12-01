/* Decorative, local line icons. Preserve the text and native actions of links/buttons. */
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg';
  const shapes={
    printer:'M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7zM17 11h.01',next:'m9 18 6-6-6-6', back:'m15 18-6-6 6-6', download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    people:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m19 0v-2a4 4 0 0 0-3-3.9M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m7-7.9a4 4 0 0 1 0 7.8',
    report:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 18v-3m4 3v-7m4 7v-5',
    book:'M12 7v14M3 4c4-1 7 0 9 3 2-3 5-4 9-3v15c-4-1-7 0-9 2-2-2-5-3-9-2Z',
    search:'M13 2H5a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h6m2-20v6h6m-6-6 6 6v2m-1 9 4 3m-7-10a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    drop:'M12 2C9 6 5 10 5 14a7 7 0 0 0 14 0c0-4-4-8-7-12Zm-3 13a3 3 0 0 0 3 3',
    box:'M3 6l9-4 9 4v12l-9 4-9-4Zm0 0 9 4 9-4m-9 4v12M7.5 4l9 4',
    monitor:'M3 4h18v13H3zm9 13v4m-5 0h10',
    clipboard:'M9 4H5v18h14V4h-4M9 2h6v5H9zm-1 10h8m-8 4h8',
    calendar:'M3 5h18v16H3zm4-3v6m10-6v6M3 10h18m-13 5h2m4 0h2'
  };
  function svg(kind){
    const icon=document.createElementNS(NS,'svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.65');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
    const path=document.createElementNS(NS,'path');path.setAttribute('d',shapes[kind]);icon.append(path);return icon;
  }
  const targets='a[href],button';
  function direction(el){
    if(el.closest('.sw-direction-icon,[contenteditable="true"],select,textarea')||el.querySelector('svg:not(.sw-direction-icon svg)'))return;
    const val=el.textContent.trim();
    let char,kind,first=false;
    if(val.length>1&&val.endsWith('→')){char='→';kind='next';}
    else if(val.length>1&&val.startsWith('←')){char='←';kind='back';first=true;}
    else if(val.length>1&&val.endsWith('↓')&&/descargar|exportar|guardar|pdf|excel/i.test(val)){char='↓';kind='download';}
    else return;
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement?.closest('.sw-direction-icon,svg,script,style')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    const nodes=[];while(walk.nextNode())nodes.push(walk.currentNode);
    const list=first?nodes:nodes.reverse();
    // Only replace the leading/trailing decorative glyph, not arrows in prose.
    const node=list.find(n=>n.data.trim());
    if(!node||!(first?node.data.trimStart().startsWith(char):node.data.trimEnd().endsWith(char)))return;
    const pos=first?node.data.indexOf(char):node.data.lastIndexOf(char);
    const tail=node.splitText(pos);tail.splitText(char.length);
    const wrap=document.createElement('span');wrap.className='sw-direction-icon';wrap.setAttribute('aria-hidden','true');
    const original=document.createElement('span');original.className='sw-icon-original';original.textContent=char;wrap.append(original,svg(kind));tail.replaceWith(wrap);
    // Soften marketing text links only; leave existing form/action buttons intact.
    if(el.matches('a.star-card-link,.seo-cards article a,.seo-links a')&&!el.matches('.button,.primary,.outline'))el.classList.add('sw-soft-cta');
  }
  function enhanceAction(el){
    if(el.closest('[contenteditable="true"],select,textarea'))return;
    const label=el.textContent.trim().replace(/\s+/g,' ');
    const kind=/^Imprimir(?:\s|$|\/)/i.test(label)?'printer':/^(?:Descargar(?:\s+[^\n]*)?\bPDF\b|Guardar PDF\b|Ficha PDF\b|PDF (?:para|de)\b)/i.test(label)?'download':'';
    const current=el.querySelector(':scope > .sw-action-icon');
    if(current){if(current.dataset.kind===kind)return;current.remove();}
    if(!kind||el.querySelector('svg')||el.querySelector('img'))return;
    const badge=document.createElement('span');badge.className='sw-action-icon';badge.dataset.kind=kind;badge.setAttribute('aria-hidden','true');badge.append(svg(kind));el.prepend(badge);
  }
  function cardKind(title){
    if(/negativa|disponibilidad/i.test(title))return 'search';
    if(/estudios? técnicos?|diagnóstico|informe|proyecciones/i.test(title))return 'report';
    if(/capacitación|capacitaciones|biblioteca|guía/i.test(title))return 'book';
    if(/asesoría|acompañamiento|administración de asadas/i.test(title))return 'people';
    if(/alquiler|plataforma/i.test(title))return 'monitor';
    if(/detección|fugas|agua potable/i.test(title))return 'drop';
    if(/cotizador|cotizaciones|productos|tienda|equipos/i.test(title))return 'box';
    if(/agenda|cita/i.test(title))return 'calendar';
    return '';
  }
  const cards='.star-card-grid .star-card,.seo-cards article,.sw-initial-diagnostic';
  function enhanceCard(card){
    if(card.querySelector('.sw-card-icon'))return;
    const privateCard=card.matches('.sw-initial-diagnostic'),container=privateCard?card.querySelector(':scope > div'):card;
    if(!container)return;
    const heading=container.querySelector(privateCard?'strong':'h2,h3');
    if(!heading||container.querySelector('img,svg:not(.sw-direction-icon svg),[class*="tool-icon"]'))return;
    if(!privateCard&&!card.matches('.star-service-grid .star-card')&&!card.matches('a[href]')&&!card.querySelector('a[href]'))return;
    const kind=cardKind(heading.textContent);if(!kind)return;
    const badge=document.createElement('span');badge.className='sw-card-icon';badge.setAttribute('aria-hidden','true');badge.append(svg(kind));
    if(privateCard)container.insertBefore(badge,container.firstChild);else heading.before(badge);
    card.classList.add('sw-has-line-icon');
  }
  function scan(root){
    if(root.nodeType!==Node.ELEMENT_NODE&&root.nodeType!==Node.DOCUMENT_NODE)return;
    if(root.matches?.(cards))enhanceCard(root);
    root.querySelectorAll(cards).forEach(enhanceCard);
    if(root.matches?.(targets)){direction(root);enhanceAction(root);}
    root.querySelectorAll(targets).forEach(el=>{direction(el);enhanceAction(el);});
  }
  function init(){
    scan(document);
    const pending=new Set();let scheduled=false;
    const flush=()=>{scheduled=false;const batch=[...pending];pending.clear();for(const root of batch)if(root.isConnected)scan(root);};
    const queue=el=>{if(!el||el.closest?.('.sw-direction-icon,.sw-card-icon,.sw-action-icon'))return;pending.add(el.closest?.(targets+','+cards)||el);if(!scheduled){scheduled=true;requestAnimationFrame(flush);}};
    new MutationObserver(changes=>{for(const change of changes){if(change.type==='characterData')queue(change.target.parentElement);else for(const node of change.addedNodes){if(node.nodeType===Node.ELEMENT_NODE)queue(node);else if(node.nodeType===Node.TEXT_NODE)queue(node.parentElement);}}}).observe(document.body,{childList:true,subtree:true,characterData:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
