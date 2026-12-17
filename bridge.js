/* English ON — platform bridge for lesson pages.
   Every lesson file loads this script. It:
   1) sends each "Check" result to the platform (saved to the student whose lesson is open),
   2) lets the teacher select a word and add it to the student's dictionary,
   3) draws on top of the lesson (drawings disappear when the lesson is closed). */
(function(){
  const clean=t=>(t||'').replace(/\s+/g,' ').trim();
  const send=msg=>{try{parent.postMessage(msg,'*')}catch(e){}};

  /* ---------- 1. results ---------- */
  /* after Check: a copy of the exercise as it looks now (answers + green/red), so the teacher can see it later */
  function snap(el){try{const P=partsInfo();let sec=exOf(el)||el;const idx=P.els.indexOf(sec);if(idx<0)return;
    const vals=[...sec.querySelectorAll('input,select,textarea')].map(i=>i.type==='checkbox'||i.type==='radio'?i.checked:i.value);
    const c=sec.cloneNode(true);c.querySelectorAll('.eo-hwbtn,canvas').forEach(x=>x.remove());send({type:'hw-state',idx,html:c.innerHTML,vals})}catch(e){}}
  /* the student's answers as they were, plus the right answer next to every mistake */
  function showRight(el){
    if(!document.getElementById('eo-rst')){const st=document.createElement('style');st.id='eo-rst';st.textContent='.eo-right{display:inline-block;margin:0 4px;padding:1px 7px;border-radius:7px;background:#e3f6e8;color:#17703a;font-weight:700;font-size:.92em;white-space:nowrap}.eo-should{outline:3px solid #2e9e5b!important;outline-offset:2px;border-radius:6px}';document.head.appendChild(st)}
    const OKc=/(^|\s)(ok|correct|right)(\s|$)/;
    el.querySelectorAll('input[data-a],select[data-a],input[data-ans],select[data-ans],textarea[data-ans],.g[data-a]').forEach(x=>{if(OKc.test(x.className))return;const r=(x.dataset.a||x.dataset.ans||'').split('|')[0];if(!r)return;
      if(!/(^|\s)(bad|wrong|incorrect)(\s|$)/.test(x.className))x.classList.add('bad');const sp=document.createElement('span');sp.className='eo-right';sp.textContent='✔ '+r;x.after(sp)});
    el.querySelectorAll('.choice[data-a]').forEach(c=>{const o=c.querySelectorAll('.opt')[+c.dataset.a];if(o&&!o.classList.contains('ok'))o.classList.add('eo-should')});
    [...el.querySelectorAll('*')].filter(g=>g.querySelector(':scope > [data-c="1"]')).forEach(g=>{const r=g.querySelector(':scope > [data-c="1"]');if(!OKc.test(r.className))r.classList.add('eo-should')})}
  /* the page's own "Total score: 0 / 86" knows nothing about the restored answers — hide it so it can't mislead */
  function hideTotals(P){document.querySelectorAll('body *').forEach(x=>{if(P.els.some(e=>e.contains(x))||x.querySelector('input,select,textarea,button')||x.closest('#eo-ask'))return;
    const t=(x.textContent||'').trim();if((/score|result|total|points/i.test(t)&&/\d+\s*\/\s*\d+/.test(t)&&t.length<60)||/overall|totalbar|total-bar/i.test((x.id||'')+' '+(typeof x.className==='string'?x.className:'')))x.style.display='none'})}
  function restore(states,label,withAns){const P=partsInfo();if(Object.keys(states||{}).length)hideTotals(P);Object.keys(states||{}).forEach(k=>{const el=P.els[+k],s=states[k];if(!el||!s)return;el.innerHTML=s.html;
    [...el.querySelectorAll('input,select,textarea')].forEach((i,j)=>{if(i.type==='checkbox'||i.type==='radio')i.checked=!!s.vals[j];else if(s.vals[j]!=null)i.value=s.vals[j];i.disabled=true});
    el.querySelectorAll('button').forEach(x=>{x.disabled=true});el.style.pointerEvents='none';
    if(withAns)showRight(el)});
    if(label==='')return;const b0=document.createElement('div');b0.textContent=label||'👁 The student\'s answers';b0.style.cssText='position:fixed;top:8px;right:8px;z-index:50;background:#2d6fe0;color:#fff;font:700 13px system-ui;padding:6px 12px;border-radius:999px';document.body.appendChild(b0)}
  const ctxOf=el=>{const host=el.closest('li')||el.closest('label')||el.closest('p');if(!host)return'';const orig=[...host.querySelectorAll('input,select')];const c=host.cloneNode(true);const oc=[...host.querySelectorAll('.choice')];[...c.querySelectorAll('.choice')].forEach((x,i)=>x.replaceWith(document.createTextNode(oc[i]===el?' _____ ':' … ')));[...c.querySelectorAll('input,select')].forEach((x,i)=>x.replaceWith(document.createTextNode(orig[i]===el?' _____ ':' … ')));return clean(c.textContent).slice(0,160)};
  /* context for "My mistakes": instruction, topic, options, word bank */
  const instrOf=t=>{if(!t||!t.querySelector)return'';const i=t.querySelector('.instr,.rubric');if(i)return clean(i.textContent).slice(0,240);const p=t.querySelector('h2+p,h3+p,h4+p');return p?clean(p.textContent).slice(0,240):''};
  const topicOf=t=>{const x=t&&t.closest&&t.closest('[data-topic]');if(x)return clean(x.dataset.topic);const m=document.querySelector('meta[name="eo-topic"]');return m?clean(m.content):''};
  const bankOf=t=>{const b=t&&t.querySelector&&t.querySelector('.bank,.wordbank,.wbank,.word-bank,.box-words');if(!b)return null;const it=[...b.querySelectorAll('span,b,li,button')].map(x=>clean(x.textContent)).filter(Boolean);return it.length>1?it.slice(0,16):null};
  const ctxAll=(t,title,list)=>{const instr=instrOf(t),topic=topicOf(t),bank=bankOf(t);list.forEach(w=>{w.instr=instr;w.task=title;if(topic)w.topic=topic;if(bank&&!w.opts)w.bank=bank});return list};
  /* ---------- homework "blind" mode: the student saves answers but does not see right/wrong until the homework is sent ---------- */
  let blind=false;const touched=new Set();
  const isChk=b=>b&&(b.dataset.eoChk==='1'||/check|перевір/i.test(b.textContent));
  const isShow=b=>/show|answer|reveal|solution|відповід|підказ|hint/i.test(b.textContent)&&!isChk(b);
  /* Reset / Clear: ask first — it sits right next to Check/Save and is easy to hit by mistake */
  const isReset=b=>b&&b.id!=='eo-add'&&/^\W*(reset|clear|try again|start (again|over)|скинути|очистити|почати знову|спробувати знову)/i.test(b.textContent.trim());
  function askReset(b){if(document.getElementById('eo-ask'))return;const d=document.createElement('div');d.id='eo-ask';
    d.innerHTML='<div style="background:#fff;color:#222;max-width:340px;margin:0 16px;border-radius:14px;padding:18px 18px 14px;box-shadow:0 10px 40px rgba(0,0,0,.3);font:16px/1.4 system-ui,sans-serif"><b style="font-size:17px">Clear your answers?</b><p style="margin:8px 0 14px">Everything you wrote in this exercise will be deleted. You can\'t undo this.</p><div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button type="button" data-k="no" style="font:inherit;font-weight:700;padding:9px 14px;border-radius:10px;border:0;background:#2f5fc4;color:#fff;cursor:pointer">Keep my answers</button><button type="button" data-k="yes" style="font:inherit;padding:9px 14px;border-radius:10px;border:1px solid #ccc;background:#fff;color:#b3261e;cursor:pointer">Yes, clear</button></div></div>';
    d.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center';
    d.addEventListener('click',e=>{const k=e.target.dataset&&e.target.dataset.k;if(e.target===d||k==='no'){d.remove();return}if(k==='yes'){d.remove();b.__eoOk=1;b.click();b.__eoOk=0}});
    document.body.appendChild(d);d.querySelector('[data-k="no"]').focus()}
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button,input[type=button],input[type=reset]');if(!b||b.__eoOk||e.target.closest('#eo-ask'))return;
    if(isReset(b)||(b.matches('input')&&/reset|clear/i.test(b.value))){e.preventDefault();e.stopImmediatePropagation();askReset(b)}},true);
  const FORM='input,select,textarea,button';
  /* before a Check: remember every small piece of text, so whatever Check changes (scores, ✔, "Total") can be hidden afterwards */
  function preSnap(){if(!blind)return null;const pre=new Map();document.querySelectorAll('body *').forEach(el=>{if(el.closest('#eo-add')||el.matches(FORM))return;if(el.children.length===0||!el.querySelector(FORM))pre.set(el,[el.textContent,el.getAttribute('style')||'',el.disabled])});return pre}
  const MARKC=/^(ok|bad|good|mid|low|correct|incorrect|wrong|right|locked|show|revealed|success|error|fail|pass)$/;
  function scrub(box,pre){if(!blind||!pre)return;
    const changed=[];document.querySelectorAll('body *').forEach(el=>{if(el.closest('#eo-add')||el.matches(FORM)||el.querySelector(FORM)||el.classList.contains('eo-canvas'))return;const p=pre&&pre.get(el);
      if(!p){if(el.textContent.trim()||el.children.length===0)changed.push(el);return}if(p[0]!==el.textContent||p[1]!==(el.getAttribute('style')||''))changed.push(el)});
    changed.forEach(el=>el.setAttribute('data-eo-hide','1'));
    (box?[box,...box.querySelectorAll('*')]:[]).forEach(el=>{const had=[...el.classList].filter(c=>MARKC.test(c));if(!had.length)return;
      had.forEach(c=>el.classList.remove(c));if(had.some(c=>/^(ok|bad|correct|incorrect|wrong|right)$/.test(c))&&!el.matches('input,select,textarea'))el.classList.add('sel','eo-picked')});
    if(pre)pre.forEach((v,el)=>{if(el.matches&&el.matches('input,select,textarea,button')&&!v[2])el.disabled=false});
    document.querySelectorAll('input:disabled,select:disabled,textarea:disabled').forEach(i=>{if(box&&box.contains(i))i.disabled=false});
  }
  function blindOn(){blind=true;
    if(!document.getElementById('eo-blind')){const st=document.createElement('style');st.id='eo-blind';st.textContent=`[data-eo-hide]{visibility:hidden!important}.eo-picked{outline:3px solid #3567c9!important;outline-offset:1px}input.eo-picked{outline:none!important}button[data-eo-show]{display:none!important}`;document.head.appendChild(st)}
    document.querySelectorAll('button').forEach(b=>{if(b.id==='eo-add')return;if(isChk(b)){b.dataset.eoChk='1';b.textContent='💾 Save'}else if(isShow(b))b.dataset.eoShow='1'});
    document.addEventListener('input',e=>{const x=exOf(e.target);if(x)touched.add(x)},true);
    document.addEventListener('click',e=>{const b=e.target.closest('button,[data-c],.opt,.choice,label,li');if(!b||isChk(e.target.closest('button')))return;const bt=e.target.closest('button,.opt');if(bt&&bt.parentElement)bt.parentElement.querySelectorAll('.eo-picked').forEach(z=>{if(z!==bt)z.classList.remove('eo-picked','sel')});const x=exOf(e.target);if(x)touched.add(x)},true);
    document.addEventListener('change',e=>{const x=exOf(e.target);if(x)touched.add(x)},true)}
  /* Send: save every exercise the student worked on, so the last answers are the ones sent */
  function saveAll(){const P=exBlocks().filter(x=>x.offsetParent!==null||x.style.display!=='none');let n=0;
    P.forEach(x=>{if(!touched.has(x))return;const b=[...x.querySelectorAll('button')].find(isChk);if(b){b.click();n++}});
    setTimeout(()=>send({type:'saved-all',n}),n?450:50)}
  if(typeof window.check==='function'&&document.querySelector('section.task .g, section.task .choice')){
    /* lessons built on the platform template */
    const orig=window.check;
    window.check=function(task){
      const pre=preSnap();const r=orig.apply(this,arguments);if(!(task instanceof Element))return r;
      let ok=0,total=0;const wrong=[];
      task.querySelectorAll('.g').forEach(el=>{total++;if(el.classList.contains('ok'))ok++;else wrong.push({q:ctxOf(el),given:el.value||'(empty)',right:el.dataset.a.split('|')[0]})});
      task.querySelectorAll('.choice').forEach(c=>{total++;const opts=[...c.querySelectorAll('.opt')],right=+c.dataset.a;const sel=opts.findIndex(o=>o.classList.contains('ok')||o.classList.contains('bad')||o.classList.contains('sel'));
        if(opts[right]&&opts[right].classList.contains('ok'))ok++;else{const li=c.closest('li');wrong.push({q:li?ctxOf(c):clean((task.querySelector('.instr')||{}).textContent),given:sel>-1?clean(opts[sel].textContent):'(no answer)',right:clean(opts[right].textContent),opts:opts.map(o=>clean(o.textContent))})}});
      const ttl=clean((task.querySelector('h3')||{}).textContent);ctxAll(task,ttl,wrong);
      send({type:'lesson-result',task:ttl,ok,total,wrong,blind});snap(task);scrub(task,pre);return r;
    };
  } else {
    /* any other lesson: after a "Check" button, read which answers turned green/red */
    const OK=/(^|\s)(ok|correct|right)(\s|$)/, MARK=/(^|\s)(ok|bad|correct|wrong|right|incorrect)(\s|$)/;
    document.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||!isChk(b))return;const pre=preSnap();
      setTimeout(()=>{
        let c=b.parentElement,d=0;
        c=exOf(b)||c;
        while(c&&d<7&&!c.querySelector('[data-a],[data-ans],[data-c]')&&![...c.querySelectorAll('*')].some(x=>MARK.test(x.className)))  {c=c.parentElement;d++}
        if(!c)return;
        const fields=[...c.querySelectorAll('input[data-a],select[data-a],input[data-ans],select[data-ans],textarea[data-ans]')];let ok=0,total=0;const wrong=[];
        const groups=[...c.querySelectorAll('*')].filter(g=>g.querySelector(':scope > [data-c="1"]'));
        if(fields.length||groups.length){total=fields.length+groups.length;
          fields.forEach(x=>{if(OK.test(x.className))ok++;else wrong.push({q:ctxOf(x),given:x.value||'(empty)',right:(x.dataset.a||x.dataset.ans).split('|')[0],opts:x.tagName==='SELECT'?[...x.options].map(o=>clean(o.textContent)).filter(Boolean):undefined})});
          groups.forEach(g=>{const bs=[...g.children],r=g.querySelector(':scope > [data-c="1"]');if(OK.test(r.className))ok++;else{const sel=bs.find(x=>/(^|\s)(sel|bad|wrong|incorrect)(\s|$)/.test(x.className));
            const host=g.closest('li')||g.closest('p');let q='';if(host){const cl=host.cloneNode(true);const og=[...host.querySelectorAll('*')].filter(z=>z.querySelector(':scope > [data-c="1"]'));[...cl.querySelectorAll('*')].filter(z=>z.querySelector(':scope > [data-c="1"]')).forEach((z,i)=>z.replaceWith(document.createTextNode(og[i]===g?' _____ ':' … ')));cl.querySelectorAll('input').forEach(i=>i.replaceWith(document.createTextNode(' … ')));q=clean(cl.textContent)}
            wrong.push({q,given:sel?clean(sel.textContent):'(no answer)',right:clean(r.textContent),opts:bs.map(x=>clean(x.textContent))})}})}
        else{const marked=[...c.querySelectorAll('*')].filter(x=>typeof x.className==='string'&&MARK.test(x.className));total=marked.length;ok=marked.filter(x=>OK.test(x.className)).length}
        if(!total)return;
        const h=c.querySelector('h2,h3,h4'),tab=document.querySelector('nav .on,nav .active,[role=tab][aria-selected=true]');
        const P0=partsInfo(),bi=P0.kind==='sec'?P0.els.indexOf(c):-1;
        const ttl=(bi>=0?P0.titles[bi]:clean((h&&h.textContent)||(tab&&tab.textContent)||document.title)).slice(0,90);ctxAll(c,ttl,wrong);
        send({type:'lesson-result',task:ttl,ok,total,wrong,blind});snap(c);scrub(c,pre);
      },80);
    },true);
  }

  /* ---------- 1b. parts: the platform can list exercises and show only some of them ---------- */
  /* an exercise block: <section class="task">, or <div class="ex">, <div class="exercise"> … (the innermost ones that have answers) */
  const EXSEL='section.task,section.ex,div.ex,div.task,.exercise,article.ex,article.task';
  const exBlocks=()=>{const old=[...document.querySelectorAll('section.task, section.ex')];if(old.length>=2)return old; /* platform lessons: exactly as before */
    return [...document.querySelectorAll(EXSEL)].filter(x=>!x.querySelector(EXSEL)&&x.querySelector('input,select,textarea,button'))};
  const exOf=el=>{const b=exBlocks();return b.find(x=>x.contains(el))||null};
  /* tab panels and their buttons, for lessons with pages */
  function panelsAndNav(){
    let panels=[...document.querySelectorAll('.panel')];if(!panels.length)panels=[...document.querySelectorAll('section.tab,[role=tabpanel],.tab-pane,.page')];
    const navs=[...document.querySelectorAll('nav button, nav a, [role=tab]')];
    const btnOf=(p,i)=>(p.id&&(document.querySelector(`nav [data-p="${p.id}"]`)||document.querySelector(`nav a[href="#${p.id}"]`)||document.querySelector(`[aria-controls="${p.id}"]`)))||(navs.length===panels.length?navs[i]:null);
    return panels.map((p,i)=>({p,b:btnOf(p,i)}));
  }
  function partsInfo(){
    const secs=exBlocks();
    if(secs.length>=2){const PN=panelsAndNav();return{kind:'sec',els:secs,titles:secs.map((x,i)=>{const t=clean((x.querySelector('h1,h2,h3,h4')||{}).textContent)||('Exercise '+(i+1));const f=PN.length>1&&PN.find(({p})=>p.contains(x));const pt=f&&f.b?clean(f.b.textContent):'';return pt&&!t.toLowerCase().includes(pt.toLowerCase())?pt+' · '+t:t})}}
    const tabs=[...document.querySelectorAll('nav button, nav a')];
    if(tabs.length>=2)return{kind:'tab',els:tabs,titles:tabs.map(t=>clean(t.textContent))};
    return{kind:'none',els:[],titles:[]};
  }
  let keep=null,kind=null,reapplying=false;
  function applyKeep(first){
    if(!keep)return;reapplying=true;
    const P=partsInfo();kind=P.kind;
    P.els.forEach((el,i)=>{el.style.display=keep.includes(i)?'':'none'});
    if(P.kind==='sec'){
      const PN=panelsAndNav();
      PN.forEach(({p,b})=>{const any=P.els.some(x=>p.contains(x)&&x.style.display!=='none');if(b)b.style.display=any?'':'none';
        /* a page with nothing kept: hide its rules/intro too */ if(!any)p.dataset.eoEmpty='1'});
      P.els.forEach(x=>{if(x.id){const a=document.querySelector(`nav a[href="#${x.id}"]`);if(a)a.style.display=x.style.display}});
      if(first){const f=PN.find(({p,b})=>b&&b.style.display!=='none');if(f)f.b.click()}
    } else if(P.kind==='tab'&&first){const t=P.els.find((t,i)=>keep.includes(i));if(t)t.click()}
    setTimeout(()=>{reapplying=false},0);
  }
  new MutationObserver(()=>{if(keep&&kind==='tab'&&!reapplying)applyKeep(false)}).observe(document.documentElement,{childList:true,subtree:true});
  /* teacher picks exercises for homework right inside the lesson */
  let hwSel=new Set();
  function hwPick(on){
    document.querySelectorAll('.eo-hwbtn').forEach(x=>x.remove());document.querySelectorAll('.eo-hwsel').forEach(x=>x.classList.remove('eo-hwsel'));
    if(!document.getElementById('eo-hwst')){const s=document.createElement('style');s.id='eo-hwst';s.textContent=`.eo-hwbtn{position:absolute;top:8px;right:8px;z-index:40;border:2px solid #f08c00;background:#fff;color:#c05d00;border-radius:999px;padding:5px 12px;font:700 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.12)}.eo-hwsel{outline:3px solid #f08c00;outline-offset:4px;border-radius:10px}.eo-hwsel>.eo-hwbtn{background:#f08c00;color:#fff}`;document.head.appendChild(s)}
    if(!on){hwSel=new Set();return}
    const P=partsInfo();
    const PN=panelsAndNav();
    const panelIdx=P.kind==='sec'?P.els.map((x,i)=>{const f=PN.find(({p})=>p.contains(x));return f&&f.b&&/home\s*-?\s*work|home task|\bhw\b/i.test(f.b.textContent)?i:-1}).filter(i=>i>=0):[];
    if(P.kind==='sec')P.els.forEach((x,i)=>{if(getComputedStyle(x).position==='static')x.style.position='relative';const btn=document.createElement('button');btn.type='button';btn.className='eo-hwbtn';
      const upd=()=>{x.classList.toggle('eo-hwsel',hwSel.has(i));btn.textContent=hwSel.has(i)?'✔ Homework':'➕ Homework'};
      btn.onclick=ev=>{ev.preventDefault();ev.stopPropagation();hwSel.has(i)?hwSel.delete(i):hwSel.add(i);upd();send({type:'hw-sel',sel:[...hwSel]})};
      x.appendChild(btn);upd()});
    send({type:'hw-info',titles:P.titles,kind:P.kind,panel:panelIdx,sel:[...hwSel]});
  }
  /* remember the open tab, so a reload (or a page refresh) comes back to the same tab */
  const TK='eo-tab:'+(document.title||location.pathname);
  document.addEventListener('click',e=>{try{const PN=panelsAndNav();const i=PN.findIndex(({b})=>b&&(b===e.target||b.contains(e.target)));if(i>=0)sessionStorage.setItem(TK,String(i))}catch(_){}},true);
  setTimeout(()=>{try{const i=+sessionStorage.getItem(TK);if(!i)return;const f=panelsAndNav()[i];if(f&&f.b&&f.b.style.display!=='none'&&!f.p.dataset.eoEmpty)f.b.click()}catch(_){}},700);
  addEventListener('message',e=>{const d=e.data||{};
    if(d.type==='hw-pick')hwPick(!!d.on);
    if(d.type==='hw-restore')restore(d.states,d.label,d.answers);
    if(d.type==='hw-blind')blindOn();
    if(d.type==='save-all')saveAll();
    if(d.type==='hw-set'){hwSel=new Set(d.sel||[]);hwPick(true)}
    if(d.type==='list-parts')setTimeout(()=>send({type:'parts',titles:partsInfo().titles,probe:d.probe}),350);
    if(d.type==='only-parts'){keep=d.keep;setTimeout(()=>applyKeep(true),350)}
  });

  /* ---------- 2. select a word → add to dictionary ---------- */
  const st=document.createElement('style');
  st.textContent=`#eo-add{position:absolute;z-index:99;display:none;border:0;border-radius:10px;padding:6px 12px;font:700 14px system-ui,sans-serif;background:#c8411a;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer}
  .eo-canvas{position:absolute;inset:0;z-index:30;pointer-events:none;touch-action:none}
  .eo-canvas.on{pointer-events:auto;cursor:crosshair}
  .eo-host{position:relative}`;
  document.head.appendChild(st);
  const btn=document.createElement('button');btn.id='eo-add';btn.type='button';btn.textContent='+ add to vocabulary';document.body.appendChild(btn);
  let pending=null;
  /* the sentence around the selected word: follows the real text (also PDF text layers broken into lines), joins words split by a hyphen at a line end */
  function sentenceAt(sel){
    const n=sel.anchorNode;if(!n)return'';const el=n.nodeType===1?n:n.parentElement;if(!el)return'';
    let block=el.closest('.textLayer')||el.closest('p,li,td,dd,blockquote,.qq,.model,.ideas,.card,section,div');if(!block)return'';
    while(block.parentElement&&block.textContent.replace(/\s+/g,' ').trim().length<40&&!/^(BODY|HTML)$/.test(block.parentElement.tagName))block=block.parentElement;
    const isTL=block.classList.contains('textLayer');let out='',pos=-1;
    const join=()=>{if(/\w-$/.test(out))out=out.slice(0,-1);else if(out&&!/\s$/.test(out))out+=' '};
    const walk=node=>{
      if(node.nodeType===3){if(node===n)pos=out.length+sel.anchorOffset;out+=node.data;return}
      if(node.nodeType!==1)return;const t=node.tagName;
      if(/^(SCRIPT|STYLE|BUTTON|SELECT|TEXTAREA)$/.test(t))return;
      if(t==='INPUT'){if(out&&!/\s$/.test(out))out+=' ';out+='___ ';return}
      if(t==='BR'){join();return}
      if(isTL&&t==='SPAN'&&out&&!/\s$/.test(out)&&node.parentElement===block&&node.previousSibling&&node.previousSibling.nodeName!=='BR'){const pr=node.previousElementSibling;if(pr&&pr.getBoundingClientRect().top!==node.getBoundingClientRect().top)join();else out+=' '}
      const blockish=/^(P|LI|DIV|TR|H[1-6]|DT|DD)$/.test(t);if(blockish&&out&&!/\s$/.test(out))out+=' ';
      node.childNodes.forEach(walk);if(blockish&&out&&!/[\s]$/.test(out))out+=' ';
    };
    walk(block);
    const w=sel.toString().replace(/\s+/g,' ').trim();
    if(pos<0){pos=out.toLowerCase().indexOf(w.toLowerCase());if(pos<0)return''}
    let a=pos;while(a>0&&!/[.!?]/.test(out[a-1]))a--;
    let b=pos+w.length;while(b<out.length&&!/[.!?]/.test(out[b]))b++;b=Math.min(out.length,b+1);
    if(b-a>260){a=Math.max(a,pos-120);b=Math.min(b,pos+w.length+120);while(a>0&&a<pos&&!/\s/.test(out[a-1]))a++;while(b<out.length&&b>pos&&!/\s/.test(out[b]))b--}
    return out.slice(a,b).replace(/\s+/g,' ').replace(/^["“”'‘’\s]+|["“”'‘’\s]+$/g,'').replace(/^(\d{1,2}|[a-h])[.)]\s+/,'').replace(/^\d{1,2}\s+(?=[A-Z])/,'').trim().slice(0,260);
  }
  
  function sentenceAround(sel){try{return sentenceAt(sel)}catch(e){return''}}
  let teacher=false;
  let press=false,selT=null;
  function check(){
    const hide=()=>{if(!press){btn.style.display='none';pending=null}};
    if(!teacher||drawOn)return hide();
    const sel=getSelection();const w=clean(sel.toString());const n=sel.anchorNode;const el=n&&(n.nodeType===1?n:n.parentElement);
    if(!w||w.length>50||w.split(' ').length>5||!/[a-z]/i.test(w)||(el&&el.closest('input,textarea')))return hide();
    const r=sel.getRangeAt(0).getBoundingClientRect();if(!r.width&&!r.height)return hide();
    pending={word:w.replace(/^[^a-z']+|[^a-z']+$/gi,''),context:sentenceAround(sel)};
    const touch=matchMedia('(pointer:coarse)').matches;
    btn.style.fontSize=touch?'17px':'14px';btn.style.padding=touch?'10px 16px':'6px 12px';
    btn.style.left=Math.max(6,Math.min(r.left+scrollX,scrollX+innerWidth-200))+'px';btn.style.top=(r.bottom+scrollY+(touch?34:6))+'px';btn.style.display='block';
  }
  document.addEventListener('mouseup',e=>{if(e.target===btn)return;setTimeout(check,10)});
  document.addEventListener('selectionchange',()=>{clearTimeout(selT);selT=setTimeout(check,300)});
  btn.addEventListener('pointerdown',e=>{e.preventDefault();press=true;setTimeout(()=>press=false,1500)});
  btn.addEventListener('mousedown',e=>e.preventDefault());
  btn.addEventListener('click',()=>{press=false;if(pending)send({type:'add-word',word:pending.word,context:pending.context});btn.style.display='none';pending=null;getSelection().removeAllRanges()});

  /* ---------- 3. drawing ---------- */
  let drawOn=false,color='#e8776b',width=2,alpha=1,shape='free',font=18;
  const hosts=()=>{const p=[...document.querySelectorAll('.panel')];return p.length?p:[document.body]};
  const pads=new Map();
  function padFor(host){
    if(pads.has(host))return pads.get(host);
    host.classList.add('eo-host');
    const cv=document.createElement('canvas');cv.className='eo-canvas';host.appendChild(cv);
    const pad={cv,strokes:[],cur:null};pads.set(host,pad);
    const fit=()=>{const dpr=devicePixelRatio||1,w=host.scrollWidth,h=host.scrollHeight;if(!w||!h)return;cv.width=w*dpr;cv.height=h*dpr;cv.style.width=w+'px';cv.style.height=h+'px';redraw(pad)};
    pad.fit=fit;new ResizeObserver(fit).observe(host);fit();
    const pos=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
    cv.addEventListener('pointerdown',e=>{if(!drawOn)return;if(shape==='text'){e.preventDefault();textAt(pad,host,pos(e));return}cv.setPointerCapture(e.pointerId);pad.cur={color,width,alpha,shape,pts:[pos(e)]};pad.strokes.push(pad.cur)});
    cv.addEventListener('pointermove',e=>{if(!pad.cur)return;const p=pos(e),c=pad.cur;
      if(c.shape==='line'){const a=c.pts[0],dx=p[0]-a[0],dy=p[1]-a[1];let q=p;if(Math.abs(dy)<Math.abs(dx)*.14)q=[p[0],a[1]];else if(Math.abs(dx)<Math.abs(dy)*.14)q=[a[0],p[1]];c.pts=[a,q]}
      else if(c.shape==='oval')c.pts=[c.pts[0],p];else c.pts.push(p);redraw(pad)});
    const end=()=>{pad.cur=null};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
    return pad;
  }
  /* text box: click → type → Enter (Shift+Enter = new line), Esc cancels */
  function textAt(pad,host,p){const old=document.getElementById('eoTxt');if(old)old.remove();
    const ta=document.createElement('textarea');ta.id='eoTxt';ta.rows=1;ta.placeholder='Type…';const col=alpha<1?'#222':color;
    ta.style.cssText=`position:absolute;left:${p[0]}px;top:${p[1]}px;z-index:2147483000;min-width:140px;font:600 ${font}px/1.25 system-ui,sans-serif;color:${col};border:2px dashed #1c2541;border-radius:6px;background:rgba(255,255,255,.92);padding:2px 6px;resize:none;outline:none`;
    host.appendChild(ta);setTimeout(()=>ta.focus(),0);let done=false;
    const fin=ok=>{if(done)return;done=true;const t=ta.value.trim();ta.remove();if(ok&&t){pad.strokes.push({shape:'text',text:t,color:col,font,alpha:1,pts:[[p[0]+8,p[1]+4]]});redraw(pad)}};
    ta.addEventListener('pointerdown',e=>e.stopPropagation());
    ta.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();fin(true)}if(e.key==='Escape'){e.preventDefault();fin(false)}};
    ta.oninput=()=>{ta.rows=Math.max(1,ta.value.split('\n').length)};ta.onblur=()=>fin(true)}
  function redraw(pad){const ctx=pad.cv.getContext('2d'),dpr=devicePixelRatio||1;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,pad.cv.width,pad.cv.height);
    pad.strokes.forEach(s=>{if(s.shape==='text'){ctx.globalAlpha=1;ctx.fillStyle=s.color;ctx.font=`600 ${s.font}px system-ui,sans-serif`;ctx.textBaseline='top';s.text.split('\n').forEach((ln,i)=>ctx.fillText(ln,s.pts[0][0],s.pts[0][1]+i*s.font*1.25));return}ctx.globalAlpha=s.alpha;ctx.strokeStyle=s.color;ctx.lineWidth=s.width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
      if(s.shape==='oval'&&s.pts.length>1){const[a,b]=s.pts,rx=Math.abs(b[0]-a[0])/2,ry=Math.abs(b[1]-a[1])/2;if(rx>1&&ry>1)ctx.ellipse((a[0]+b[0])/2,(a[1]+b[1])/2,rx,ry,0,0,Math.PI*2)}
      else{s.pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(s.pts.length===1)ctx.lineTo(s.pts[0][0]+.1,s.pts[0][1])}ctx.stroke()});ctx.globalAlpha=1}
  function activeHost(){return hosts().find(h=>h.offsetParent!==null||h===document.body)}
  function sync(){const h=activeHost();if(h&&drawOn)padFor(h).fit();pads.forEach(p=>p.cv.classList.toggle('on',drawOn))}
  document.addEventListener('click',e=>{if(e.target.closest('nav button'))setTimeout(sync,30)},true);
  addEventListener('message',e=>{
    const d=e.data||{};
    if(d.type==='draw'){drawOn=!!d.on;if(d.color)color=d.color;width=d.width||2;alpha=d.alpha||1;shape=d.shape||'free';font=d.font||18;btn.style.display='none';const h=activeHost();if(h)padFor(h);sync()}
    if(d.type==='role'){teacher=!!d.teacher}
    if(d.type==='draw-clear'){pads.forEach(p=>{p.strokes=[];redraw(p)})}
    if(d.type==='draw-undo'){const h=activeHost();const p=h&&pads.get(h);if(p){p.strokes.pop();redraw(p)}}
  });
})();
