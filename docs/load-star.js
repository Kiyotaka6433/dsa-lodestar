// Public website shell. Reuse the live player and notes DOM so panel changes never restart a run.
(() => {
  'use strict';
  const G = window.dsaGuide;
  const { button, el, nameOf } = G;
  const $ = id => document.getElementById(id);
  const shell = $('shell'), notes = $('topic-notes'), side = shell.querySelector('.side');
  const nav = shell.querySelector('.lesson-nav');
  // Small line drawings share a 24-unit grid, without fonts or network requests.
  const symbols = {
    arrays:'M2 7h20v10H2z M9 7v10m6-10v10',
    dp:'M3 3h18v18H3z M9 3v18M15 3v18M3 9h18M3 15h18 M5 6h7v6h6v6',
    hashing:'M9 3 6 21M18 3l-3 18M3 9h18M2 15h18',
    pointers:'M2 12h7m-4-4 4 4-4 4M22 12h-7m4-4-4 4 4 4M12 4v16',
    stacks:'m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
    trees:'M9 2h6v5H9z M12 7v5H5v4m7-4h7v4M2 16h6v5H2z M16 16h6v5h-6z',
    choice:'M12 21v-7c0-5-7-4-7-10M2 7l3-3 3 3M12 14c0-5 7-4 7-10m-3 3 3-3 3 3',
    graphs:'M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M2 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M6 15l5-7m2 0 5 7M8 18h8',
    paths:'M2 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 19h10a4 4 0 0 0 0-8H8a3 3 0 0 1 0-6h13m-3-3 3 3-3 3',
    ranges:'M6 4H3v16h3M18 4h3v16h-3M7 12h10m-8-2-2 2 2 2m6-4 2 2-2 2',
    strings:'M6 4H2v16h4M18 4h4v16h-4M7 16l4-9h2l4 9m-8-3h6',
    numbers:'M3 7h7M6.5 3.5v7M14 7h7M4 15l5 5m0-5-5 5m10-4h7m-7 3h7',
    networks:'M2 12h20m-4-4 4 4-4 4M2 12c8 0 5-8 12-8h4M2 12c8 0 5 8 12 8h4',
    geometry:'M3 20 11 3l10 17z M7 12h10M11 3v17M11 16h4v4',
    roadmap:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17m6-14v17',
    practice:['M2 12.5l5 5L17 6','M12 17.5l1 1L23 8'],
    notes:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    code:'m7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18',
    star:'M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4Z'
  };
  function icon(key) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.classList.add('ls-icon');
    [].concat(symbols[key]).forEach((d,i)=>{
      const path=document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d',d);
      if(i) path.classList.add('second');
      svg.append(path);
    });
    return svg;
  }
  const controls = {}, handles = {};
  // Only change the surrounding layout. The player's existing resize observer owns fitting.
  const enlarge=button('enlarge-stage','Enlarge',()=>focusDrawing(!shell.classList.contains('focus-drawing')));
  enlarge.title='Enlarge the drawing (Esc to return)';
  enlarge.setAttribute('aria-pressed','false');
  (shell.querySelector('.stage-bar .pl-tools') || shell.querySelector('.stage-bar')).append(enlarge);
  function focusDrawing(on){
    shell.classList.toggle('focus-drawing',on);
    enlarge.setAttribute('aria-pressed',String(on));
    enlarge.textContent=on?'Exit focus':'Enlarge';
    if(on)shell.querySelector('.center').scrollTop=0;
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&shell.classList.contains('focus-drawing')){
      focusDrawing(false);
      enlarge.focus({preventScroll:true});
    }
  });
  document.addEventListener('viz:lesson',()=>focusDrawing(false));
  new MutationObserver(()=>{if(shell.hasAttribute('data-page'))focusDrawing(false);})
    .observe(shell,{attributes:true,attributeFilter:['data-page']});
  const panes = { notes, code: side };
  const narrow = matchMedia('(max-width: 999px)');
  const prefs = {...G.saved.panes};
  const center = shell.querySelector('.center');
  const drawing = center.querySelector('.stage-frame');
  const fit = new ResizeObserver(() => requestAnimationFrame(() => {
    if(narrow.matches || !center.clientHeight) return;
    const others = [...center.children].filter(x=>x!==drawing && !x.classList.contains('pr') && x.offsetHeight);
    const used = others.reduce((sum,x)=>sum+x.offsetHeight,4) + others.length * parseFloat(getComputedStyle(center).rowGap);
    center.style.setProperty('--drawing-height',Math.max(240,center.clientHeight-used)+'px');
  }));
  for(const node of [center,...center.children]) if(node!==drawing) fit.observe(node);
  const open = key => shell.classList.contains('view-' + key);
  const save = () => G.keep({ panes: prefs });
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  function size() {
    const both = open('notes') && open('code');
    const available = Math.max(960,shell.clientWidth - 28);
    const min = both ? Math.min(310,Math.floor((available-370)/2)) : 320;
    let remaining = available - (both ? 370 : 390);
    for (const key of Object.keys(panes)) {
      if (!open(key)) continue;
      const max = remaining - (both && key==='notes' ? min : 0);
      const expanded=key==='code' && shell.classList.contains('walk-wide');
      const px = clamp(expanded ? max : Number(prefs[key]) || available * (both ? .27 : .36),min,max);
      shell.style.setProperty('--'+key+'-width', Math.round(px)+'px');
      remaining -= px;
      const height = clamp(Number(prefs[key+'Height']) || innerHeight*.66,280,Math.max(320,innerHeight*.9));
      shell.style.setProperty('--'+key+'-height',Math.round(height)+'px');
      const handle=handles[key];
      handle.setAttribute('aria-orientation',narrow.matches?'horizontal':'vertical');
      handle.setAttribute('aria-valuemin',narrow.matches?280:min);
      handle.setAttribute('aria-valuemax',Math.floor(narrow.matches?Math.max(320,innerHeight*.9):max));
      handle.setAttribute('aria-valuenow',Math.round(narrow.matches?height:px));
    }
  }
  function set(key,on) {
    shell.classList.toggle('view-'+key,on);
    controls[key].setAttribute('aria-pressed',String(on));
    size();
    if (on && key==='code') {
      const active=side.querySelector('.ln.on');
      if(active) $('code').scrollTop=Math.max(0,active.offsetTop-$('code').clientHeight/2);
    }
    if (on && narrow.matches) panes[key].scrollIntoView({block:'start'});
  }
  for (const [key,pane] of Object.entries(panes)) {
    const label=key==='code'?'Code':'Notes';
    const toggle=button('pane-toggle',label,()=>set(key,!open(key)));
    pane.id ||= 'lesson-'+key;
    toggle.setAttribute('aria-controls',pane.id);
    toggle.setAttribute('aria-pressed','false');
    toggle.prepend(icon(key));
    toggle.title=key==='code'?'Edit input, run C++ examples and inspect variables':'Read the explanation and test yourself';
    nav.append(toggle);
    controls[key]=toggle;
    const close=button('pane-close','×',()=>{set(key,false);toggle.focus();},'Close '+label);
    close.title='Close '+label;
    pane.querySelector(key==='notes'?'.nt-head':'.inputs h3').append(close);
    const handle=el('div','splitter split-'+key);
    handle.title='Drag to resize · Double-click to reset';
    handles[key]=handle;
    pane.before(handle);
    handle.tabIndex=0;
    handle.setAttribute('role','separator');
    handle.setAttribute('aria-label','Resize '+label);
    handle.setAttribute('aria-controls',pane.id);
    const property=()=>key+(narrow.matches?'Height':'');
    function adjust(value) {
      if(key==='code' && shell.classList.contains('walk-wide')) expand.click();
      prefs[property()]=value;
      if (!narrow.matches && key==='code' && open('notes')) {
        prefs.notes=Math.min(notes.offsetWidth,shell.clientWidth-398-clamp(value,310,shell.clientWidth-708));
      }
      size();
    }
    // Refitting a lesson draws and measures several steps, far too slow for every mouse move.
    // While dragging, the drawing keeps its layout and is only scaled. It refits once on release.
    let drag, frame=0;
    function freeze() {
      const stage=$('stage'), box=stage.parentElement, w=stage.offsetWidth;
      // Exact sizes: offsetWidth is rounded, and even a fraction of a pixel would start a refit.
      const {width,height}=getComputedStyle(stage), tall=getComputedStyle(box).height;
      Object.assign(box.style,{height:tall,overflow:'hidden'});
      Object.assign(stage.style,{width,height,flex:'none',transformOrigin:'0 0',willChange:'transform'});
      return {
        scale() {
          const k=Math.min(1,box.clientWidth/w);
          stage.style.transform='translateX('+Math.max(0,(box.clientWidth-w*k)/2)+'px) scale('+k+')';
        },
        end() {
          for(const k of ['width','height','flex','transformOrigin','transform','willChange']) stage.style[k]='';
          box.style.height=box.style.overflow='';
        }
      };
    }
    function move() {
      frame=0;
      if(!drag || !drag.at) return;
      const {x,y}=drag.at;
      drag.at=null;
      if(!narrow.matches && !drag.ice) drag.ice=freeze();
      adjust(narrow.matches?drag.h+y-drag.y:drag.w+drag.x-x);
      if(drag.ice) drag.ice.scale();
    }
    handle.addEventListener('pointerdown',e=>{
      handle.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,w:pane.offsetWidth,h:pane.offsetHeight};
    });
    handle.addEventListener('pointermove',e=>{
      if(!drag) return;
      drag.at={x:e.clientX,y:e.clientY};
      frame ||= requestAnimationFrame(move);
    });
    handle.addEventListener('lostpointercapture',()=>{
      cancelAnimationFrame(frame);
      move();
      if(drag && drag.ice) drag.ice.end();
      drag=null;
      save();
    });
    handle.addEventListener('keydown',e=>{
      const delta=(narrow.matches?{ArrowUp:-24,ArrowDown:24}:{ArrowLeft:24,ArrowRight:-24})[e.key];
      if (!delta) return;
      e.preventDefault(); e.stopPropagation();
      adjust((narrow.matches?pane.offsetHeight:pane.offsetWidth)+delta); save();
    });
    handle.addEventListener('dblclick',()=>{delete prefs[property()];size();save();});
  }
  $('algo-form').addEventListener('submit',()=>{
    if(narrow.matches && !$('algo-error').textContent) drawing.scrollIntoView({block:'start'});
  });
  const expand=$('walk-focus');
  expand.onclick=()=>{
    const big=shell.classList.toggle('walk-wide');
    expand.textContent=big?'Collapse':'Expand';
    expand.setAttribute('aria-pressed',String(big));
    size();
    if(big) side.querySelector('.code-frame').scrollIntoView({block:'nearest'});
  };
  window.addEventListener('resize',size);
  document.addEventListener('viz:lesson',()=>{
    shell.classList.remove('walk-wide');
    expand.textContent='Expand';
    expand.setAttribute('aria-pressed','false');
    for(const key of Object.keys(panes)) set(key,false);
    shell.querySelector('.center').scrollTop=side.scrollTop=notes.scrollTop=0;
    notes.querySelector('.nt-body').scrollTop=0;
    if(narrow.matches) window.scrollTo(0,0);
  });
  const openQuiz=()=>{
    set('notes',true);
    const ask=()=>notes.querySelector('.nt-tools button');
    // Online the notes may still be on their way.
    if(ask().hidden) document.addEventListener('viz:notes',()=>ask().click(),{once:true});
    else requestAnimationFrame(()=>ask().click());
  };
  window.loadStar={icon,openQuiz};

  // The last step says what to do next. It takes the place of controls that have no use there.
  const player=window.dsaPlayer, transport=shell.querySelector('.transport');
  const predict=[...shell.querySelectorAll('.pl-tools button')].find(b=>b.textContent==='Predict');
  const offered=()=>{try{return localStorage.getItem('dsa-predict-offered')==='1';}catch(e){return true;}};
  let watched=false, offer=false;
  const next=el('div','what-next');
  next.setAttribute('role','group');
  next.setAttribute('aria-label','What next');
  const quizLink=button('ls-link','Test yourself',openQuiz);
  const inputLink=button('ls-link','Try your input',()=>{
    set('code',true);
    const first=$('fields').querySelector('input,textarea,select');
    if(first) requestAnimationFrame(()=>{first.focus();first.select?.();});
  });
  const practiseLink=button('ls-link','Practise',()=>nav.querySelector('.pr-jump')?.click());
  const predictLink=button('ls-link','Predict each step',()=>{offer=false;player.go(0);predict.click();},'Replay it and guess each step before it is shown');
  next.append(el('span','','Next'),predictLink,quizLink,inputLink,practiseLink);
  next.hidden=true;
  transport.append(next);
  predict?.addEventListener('click',()=>{
    if(predict.getAttribute('aria-pressed')==='true'){next.hidden=true;transport.classList.remove('ended');}
  });
  document.addEventListener('viz:lesson',()=>{watched=offer=false;});
  document.addEventListener('viz:step',()=>{
    const total=player.total(), end=total>1&&player.index()===total-1;
    if(!end&&player.playing()) watched=true;
    if(end&&watched&&predict&&!offered()){
      offer=true;
      try{localStorage.setItem('dsa-predict-offered','1');}catch(e){/* offered again next time */}
    }
    if(!end&&!player.playing()&&player.index()===0) offer=false;
    next.hidden=!end||predict?.getAttribute('aria-pressed')==='true';
    transport.classList.toggle('ended',!next.hidden);
    predictLink.hidden=!offer;
    inputLink.hidden=offer;
    practiseLink.hidden=offer||!questionsOf(player.algorithm()?.id);
    quizLink.hidden=notes.querySelector('.nt-tools button').hidden;
  });
  const questionsOf=id=>window.DSA_PROBLEMS?.lessons[id]?.q.length||0;

  // The roadmap owns the complete taxonomy. The independent clue finder keeps its deep links.
  const clues=window.dsaTree;
  const labels={arrays:'Arrays',hashing:'Hashing & bits',pointers:'Two pointers & search',stacks:'Lists, stacks & queues',
    trees:'Trees & heaps',choice:'Greedy & backtracking',graphs:'Graphs',paths:'Paths & spanning trees',
    dp:'Dynamic programming',ranges:'Range queries',strings:'Strings',numbers:'Math & counting',
    networks:'Flow & connectivity',geometry:'Geometry & numerics'};
  const branches=G.stages.map(stage=>({
    id:stage.id,title:labels[stage.id]||stage.title,
    items:stage.parts.map(part=>({title:part.title,items:part.lessons.map(({id})=>({id,title:nameOf(id)}))}))
  }));
  // Put DP in the first row, including on compact screens.
  branches.splice(1,0,...branches.splice(branches.findIndex(b=>b.id==='dp'),1));
  const find=id=>branches.find(b=>b.id===id);
  const extra=(parent,source,parts)=>{
    for(const part of parts) find(parent).items.push(find(source).items[part]);
  };
  extra('arrays','pointers',[0,1,2]);
  extra('arrays','hashing',[0,1]);
  extra('arrays','ranges',[0]);
  extra('arrays','dp',[0,3]);
  extra('dp','ranges',[4]);
  extra('trees','networks',[3,4,5]);
  extra('trees','dp',[5]);
  extra('graphs','paths',[0,1,2]);
  extra('graphs','networks',[0,1,2]);
  const titles={'Two ends':'Two pointers','Window':'Sliding window','Halving':'Binary search & selection',
    'One dimension':'One-dimensional DP','Trees':'Tree DP','Tables':'Hash tables','Core structures':'Range queries',
    'Divide':'Divide & conquer','Scan and swap':'Linear search & simple sorts','Faster transitions':'DP optimizations'};
  for(const branch of branches) for(const group of branch.items) group.title=titles[group.title]||group.title;
  const all=[...new Map(branches.flatMap(b=>b.items.flatMap(part=>part.items.map(item=>[item.id,item])))).values()];
  const root={title:'All patterns',items:branches};
  const tally=node=>node===root?all.length:new Set(node.items.flatMap(child=>child.items?child.items.map(x=>x.id):[child.id])).size;
  window.dsaTree=arg=>{
    if(arg && !arg.startsWith('map.')) {
      return clues(arg==='clues'?'':arg);
    }
    let branch=arg?find(arg.split('.')[1]):null;
    let part=branch?.items[Number(arg.split('.')[2])];
    const understood=G.known();
    const input=el('input','map-input');
    input.type='search';input.placeholder='Search all '+all.length+' lessons';input.setAttribute('aria-label',input.placeholder);
    const trail=el('nav','map-trail');
    trail.setAttribute('aria-label','Pattern path');
    const area=el('div','map-area'), svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('aria-hidden','true');
    const parent=button('map-parent','',back);
    const grid=el('div','map-grid');
    const canvas=el('div','map-canvas',[svg,parent,grid]);
    const status=el('span','map-status');status.setAttribute('aria-live','polite');
    const head=el('div','map-top',[el('h2','','Pattern tree'),input,button('ls-link','Find by problem clues →',()=>window.dsaPages.go('patterns','clues'))]);
    area.append(head,el('div','map-location',[trail,status]),canvas);
    const observer=new ResizeObserver(drawLines);
    observer.observe(canvas);
    function back(){
      if(input.value) input.value='';
      else if(part) part=null;
      else branch=null;
      render();
    }
    function drawLines(){
      if(!canvas.isConnected) return;
      const origin=canvas.getBoundingClientRect();
      const point=node=>{
        const b=node.getBoundingClientRect();
        return {x:b.left-origin.left+b.width/2,y:b.top-origin.top,b:b.bottom-origin.top};
      };
      const start=point(parent);
      svg.setAttribute('viewBox','0 0 '+origin.width+' '+origin.height);
      svg.replaceChildren();
      const rows=new Map();
      for(const node of grid.children){
        const end=point(node);
        const y=Math.round(end.y);
        if(!rows.has(y)) rows.set(y,[]);
        rows.get(y).push([node,end]);
      }
      const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      for(const [y,nodes] of rows){
        for(const [node,end] of nodes){
          const path=document.createElementNS(svg.namespaceURI,'path');
          // Branch along the central gap when possible, or down the outside for odd rows.
          const spine=cols%2 ? (end.x<=start.x?6:origin.width-6) : start.x;
          const first=y===rows.keys().next().value;
          const branchY=y-36;
          const d='M'+start.x+' '+start.b+
            (first?'': ' C'+start.x+' '+(start.b+26)+' '+spine+' '+start.b+' '+spine+' '+(start.b+43)+' V'+branchY)+
            ' C'+(first?start.x:spine)+' '+(y-11)+' '+end.x+' '+(y-40)+' '+end.x+' '+y;
          path.setAttribute('d',d);svg.append(path);
          const light=()=>{svg.append(path);path.classList.add('lit');};
          const dim=()=>path.classList.remove('lit');
          node.onpointerenter=node.onfocus=light;
          node.onpointerleave=node.onblur=dim;
        }
      }
    }
    function render(){
      const q=input.value.trim().toLowerCase();
      const current=part||branch||root;
      const match=branches.find(b=>q===b.id || q===b.title.toLowerCase());
      const children=!q?current.items:match?[...new Set(match.items.flatMap(group=>group.items))]:
        all.filter(x=>(x.title+' '+x.id).toLowerCase().includes(q));
      trail.replaceChildren(button('ls-link','All patterns',()=>{branch=part=null;input.value='';render();}));
      if(branch) trail.append(' / ',button('ls-link',branch.title,()=>{part=null;input.value='';render();}));
      if(part) trail.append(' / ',el('span','',part.title));
      status.textContent=q?children.length+' matches':tally(current)+' lessons';
      parent.textContent=q?'Clear search':current===root?'Lodestar':'↑  '+current.title;
      parent.disabled=!q&&current===root;
      if(parent.disabled) parent.prepend(icon('star'));
      grid.replaceChildren(...children.map((item,i)=>{
        const leaf=!item.items;
        const node=button('map-bubble'+(leaf?' end':''),[el('b','',item.title),el('span','',leaf?'↗':String(tally(item)))],()=>{
          if(leaf) {window.dsaPages.lesson(item.id);return;}
          if(branch) part=item; else branch=item;
          render();
          parent.focus({preventScroll:true});
          if(innerWidth<1000) area.scrollIntoView({block:'start'});
          else $('page').scrollTop=0;
        });
        node.style.setProperty('--delay',Math.min(i,12)*22+'ms');
        if(leaf) {
          node.dataset.lesson=item.id;
          if(understood.has(item.id)) {
            node.classList.add('mastered');
            node.lastChild.textContent='✓';
            node.setAttribute('aria-label',item.title+', understood');
          }
        } else {
          if(item.id) node.prepend(icon(item.id));
          const ids=new Set(item.items.flatMap(x=>x.items?x.items.map(l=>l.id):[x.id]));
          const done=[...ids].filter(id=>understood.has(id)).length;
          node.title=ids.size+' lessons · '+done+' marked as understood';
          node.setAttribute('aria-label',item.title+', '+node.title);
          if(done) {
            node.lastChild.textContent=done===ids.size?'✓':done+'/'+ids.size;
            node.lastChild.classList.add('map-progress');
          }
        }
        return node;
      }));
      if(!children.length) grid.append(el('p','','No matches. Try a shorter phrase.'));
      if(!q) window.dsaPages.note('patterns',branch?'map.'+branch.id+(part?'.'+branch.items.indexOf(part):''):'');
      requestAnimationFrame(drawLines);
    }
    input.oninput=render;
    input.onkeydown=e=>{if(e.key==='Escape') back();};
    area.leave=()=>observer.disconnect();
    render();
    return area;
  };
})();
