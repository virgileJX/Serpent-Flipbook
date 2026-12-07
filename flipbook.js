(() => {
  'use strict';
  const panel=document.createElement('section');
  panel.id='vir-flipbook';
  panel.innerHTML=`<label><input type="checkbox" data-k="enabled"> 序列帧播放 <span  class="vf-version">V 0.1.2</span ></label>
  <div class="vf-settings" hidden>
    <div class="vf-presets"><button>2×2</button><button>4×4</button><button>8×8</button></div>
    <label>行数<input type="number" data-k="rows" min="1"></label>
    <label>列数<input type="number" data-k="cols" min="1"></label>
    <label>帧率<input type="number" data-k="fps" min="1" max="120"></label>
    <label>起始帧<input type="number" data-k="first" min="1"></label>
    <label>结束帧<input type="number" data-k="last" min="1"></label>
    <label>背景<select data-k="bg"><option value="grid">棋盘格</option><option value="black">黑色</option><option value="white">白色</option></select></label>
    <label class="vf-auto"><input type="checkbox" data-k="auto"> 自动播放</label><div class="vf-controls"><button title="上一帧">◀</button><button>暂停</button><button title="下一帧">▶</button></div>
    <input aria-label="当前帧" type="range"><output></output><small role="status"></small>
  </div>`;
  const style=document.createElement('style');
  style.textContent=`#vir-flipbook{padding:10px 4px;color:inherit;font:inherit;border-top:1px solid #8883}#vir-flipbook label{display:flex;align-items:center;gap:6px}.vf-settings:not([hidden]){display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:10px}.vf-settings input[type=number],.vf-settings select{width:100%;min-width:0}.vf-settings label{white-space:nowrap}.vf-settings button,.vf-settings input,.vf-settings select{color:inherit;font:inherit;border:1px solid #8885;border-radius:4px;background:var(--ui-surface-pane,#303438)}.vf-presets,.vf-controls,.vf-settings small{grid-column:1/-1}.vf-presets,.vf-controls{display:flex;gap:6px}.vf-settings small{color:#cf9758}.vf-settings output{text-align:right}.vf-canvas{position:absolute;inset:0;pointer-events:none;width:100%;height:100%;object-fit:contain}.vf-active{position:relative}.vf-active>.preview-image{opacity:0!important}`;
  style.textContent += `
  #vir-flipbook{box-sizing:border-box;width:100%;min-width:0;padding:12px 0;font-family:inherit;font-weight:400;text-align:left}
  #vir-flipbook .vf-settings:not([hidden]){display:flex;flex-direction:column;align-items:stretch;gap:7px}
  #vir-flipbook .vf-settings label:not(.vf-auto){display:grid;grid-template-columns:4.5em minmax(0,1fr);gap:6px;align-items:center}
  #vir-flipbook input,#vir-flipbook select,#vir-flipbook button{box-sizing:border-box;font-family:inherit;font-size:inherit;font-weight:400}
  #vir-flipbook .vf-settings input[type=range]{min-width:0;width:100%;margin:0}
  #vir-flipbook .vf-settings :is(input[type=number],select){width:100%;max-width:100%;height:26px;padding:2px 5px}
  #vir-flipbook .vf-settings :is(output,small){white-space:normal}
  #vir-flipbook .vf-controls button{min-width:32px;min-height:24px}
  .vf-canvas{position:fixed;inset:auto;z-index:1;pointer-events:none;box-sizing:border-box;object-fit:contain;max-width:none;max-height:none}
  `;
  // The viewer owns viewport positioning. Preserve its absolute layout.
  style.textContent=style.textContent.replace('.vf-active{position:relative}','');
  style.textContent += `
  #vir-flipbook .vf-version{margin-left:auto;color:var(--ui-content-tertiary);font-size:.85em}
  #vir-flipbook .vf-settings :is(button,input[type=number],select){color:var(--ui-content-primary);background:var(--ui-surface-pane);border-color:var(--ui-border-control)}
  #vir-flipbook{border-color:var(--ui-border-control)}
  #vir-flipbook input{accent-color:var(--ui-action-accent)}
  #vir-flipbook small[role=status]{color:var(--ui-content-secondary)}
  #vir-flipbook :focus-visible{outline-color:var(--ui-action-accent)}
  `;
  document.head.append(style);
  const inputs=Object.fromEntries([...panel.querySelectorAll('[data-k]')].map(n=>[n.dataset.k,n]));
  const details=panel.querySelector('.vf-settings'), status=panel.querySelector('small');
  const controls=panel.querySelector('.vf-controls').children, seek=panel.querySelector('[type=range]');
  const canvas=document.createElement('canvas');
  canvas.className='vf-canvas';
  const ctx=canvas.getContext('2d');
  const defaults={enabled:false,auto:false,rows:4,cols:4,first:1,last:16,fps:24,bg:'grid'};
  let image,key='',state={...defaults},frame=1,playing=false,previous=0,request=0;
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(state));}catch{status.textContent='本次设置无法保存。';}};
  function stop(){
    cancelAnimationFrame(request);request=0;previous=0;
    image?.parentElement?.classList.remove('vf-active');canvas.remove();
  }
  function advance(count){
    const length=state.last-state.first+1;
    frame=state.first+((frame-state.first+count)%length+length)%length;
  }
  function positionCanvas(){
    const bounds=image.parentElement.getBoundingClientRect();
    Object.assign(canvas.style,{left:bounds.left+'px',top:bounds.top+'px',width:bounds.width+'px',height:bounds.height+'px'});
  }
  function draw(){
    const col=(frame-1)%state.cols,row=Math.floor((frame-1)/state.cols);
    const edge=(index,size,count)=>Math.round(index*size/count);
    const left=edge(col,image.naturalWidth,state.cols),top=edge(row,image.naturalHeight,state.rows);
    const w=edge(col+1,image.naturalWidth,state.cols)-left;
    const h=edge(row+1,image.naturalHeight,state.rows)-top;
    const width=Math.round(image.naturalWidth/state.cols),height=Math.round(image.naturalHeight/state.rows);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(image,left,top,w,h,0,0,width,height);
    positionCanvas();
    seek.value=frame;panel.querySelector('output').value=frame+' / '+state.last;
  }
  function tick(now){
    if(!canvas.isConnected)return;
    if(playing){
      const ms=1000/state.fps;
      if(!previous)previous=now;
      const n=Math.floor((now-previous)/ms);
      if(n){
        if(!state.auto && frame+n>state.last){
          playing=false;frame=state.first;controls[1].textContent='播放';
        }else advance(n);
        previous+=n*ms;draw();
      }
    }
    positionCanvas();
    request=requestAnimationFrame(tick);
  }
  function refresh(){
    stop();details.hidden=!state.enabled;
    for(const k of Object.keys(inputs)){
      if(inputs[k].type==='checkbox')inputs[k].checked=state[k];
      else inputs[k].value=state[k];
    }
    controls[1].textContent=playing?'暂停':'播放';
    status.textContent='';
    if(!state.enabled||!image?.naturalWidth)return;
    const {rows,cols,first,last,fps,bg}=state;
    const validGrid=[rows,cols].every(n=>Number.isInteger(n)&&n>0)&&cols<=image.naturalWidth&&rows<=image.naturalHeight;
    if(!validGrid||![first,last,fps].every(Number.isInteger)||first<1||last<first||last>rows*cols||fps<1||fps>120){
      status.textContent='请检查行列是否超过原图像素尺寸、起止帧和帧率（1–120）。';return;
    }
    frame=Math.max(first,Math.min(frame,last));seek.min=first;seek.max=last;
    const layer=image.closest('[role=dialog]')||document.body;layer.append(canvas);
    canvas.style.background=bg==='grid'?'repeating-conic-gradient(#43464a 0 25%,#323438 0 50%) 0/20px 20px':bg;
    draw();image.parentElement.classList.add('vf-active');request=requestAnimationFrame(tick);
  }
  function changeGrid(rows,cols){Object.assign(state,{rows,cols,first:1,last:rows*cols});}
  for(const k of Object.keys(inputs))inputs[k].onchange=()=>{
    const n=inputs[k];
    if(k==='rows'||k==='cols')changeGrid(Number(inputs.rows.value),Number(inputs.cols.value));
    else state[k]=n.type==='checkbox'?n.checked:k==='bg'?n.value:Number(n.value);
    if(k==='enabled'||k==='auto'){playing=state.enabled&&state.auto;frame=state.first;}
    refresh();save();
  };
  for(const button of panel.querySelector('.vf-presets').children)button.onclick=()=>{
    const n=parseInt(button.textContent,10);changeGrid(n,n);refresh();save();
  };
  [...controls].forEach((button,i)=>button.onclick=()=>{
    if(!canvas.isConnected)return;
    if(i===1)playing=!playing;else{playing=false;advance(i===0?-1:1);}
    refresh();
  });
  seek.oninput=()=>{if(canvas.isConnected){playing=false;frame=Number(seek.value);refresh();}};
  function sync(){
    const next=[...document.querySelectorAll('.preview-image-viewport img.preview-image')].find(el=>el.getClientRects().length&&/\.png$/i.test(el.alt));
    const source=next?.currentSrc||next?.src||'';
    const id=source.startsWith('serpent://source/')?'vir.flipbook.'+new URL(source).pathname:'';
    if(!id){if(image){stop();image=null;key='';}panel.remove();return;}
    const meta=[...document.querySelectorAll('.inspector-tech-bar')].find(el=>el.getClientRects().length);
    if(meta&&meta.nextElementSibling!==panel){
      meta.after(panel);
      const label=meta.querySelector('.inspector-raw-tech-label')||meta;
      const font=getComputedStyle(label);
      Object.assign(panel.style,{fontFamily:font.fontFamily,fontSize:font.fontSize,fontWeight:font.fontWeight,lineHeight:font.lineHeight,color:"var(--ui-content-tertiary)"});
    }
    if(image===next&&key===id)return;
    stop();image=next;key=id;
    try{state={...defaults,...JSON.parse(localStorage.getItem(key))};}catch{state={...defaults};}
    playing=Boolean(state.enabled&&state.auto);frame=state.first;refresh();
  }
  let queued=false;
  function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;sync();});}}
  new MutationObserver(changes=>{if(changes.some(c=>!panel.contains(c.target)&&c.target!==canvas))schedule();}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src','alt','hidden']});
  document.addEventListener('load',e=>{if(e.target.matches?.('img.preview-image')){sync();if(image===e.target)refresh();}},true);
  sync();
})();
