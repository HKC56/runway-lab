(function () {
  'use strict';
  const E = window.RunwayEngine;
  const $ = id => document.getElementById(id);
  const storageKey = 'runway-lab-v1';
  const symbols = {USD:'$', INR:'₹', EUR:'€', GBP:'£', AED:'د.إ'};
  const colors = ['#344bd0','#a47011','#b44942'];
  const dash = ['','5 3','2 4'];
  const scenarioNotes = ['Current plan','Faster receipts','Stress test'];
  let storageAvailable = true;
  let state;
  try { state = E.normalize(JSON.parse(localStorage.getItem(storageKey) || 'null')); }
  catch { state = E.defaults(); storageAvailable = false; }
  function save() {
    try {
      localStorage.setItem(storageKey,JSON.stringify(state));
      storageAvailable = true;
    } catch { storageAvailable = false; }
    $('save-state').textContent = storageAvailable ? '● Saved on device' : 'Not saved · storage unavailable';
  }
  function full(v) {
    const text = new Intl.NumberFormat('en-US',{style:'currency',currency:state.currency,currencyDisplay:'narrowSymbol',minimumFractionDigits:0,maximumFractionDigits:2}).format(v);
    return text;
  }
  function compact(v) {
    return new Intl.NumberFormat('en-US',{style:'currency',currency:state.currency,currencyDisplay:'narrowSymbol',notation:'compact',maximumFractionDigits:1}).format(v);
  }
  const valueText = (v) => new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(v);
  function runway(s) {
    if(s.depletion === null) return '>'+state.horizon;
    return String(s.depletion);
  }
  function detail(s) {
    if(s.depletion === 0) return 'Opening cash is zero.';
    if(s.depletion === null) return 'No depletion in this '+state.horizon+'-month model.';
    return 'First non-positive closing cash: month '+s.depletion+'.';
  }
  function guidance(s) {
    if(s.depletion === 0) return 'The model starts without cash. Consider the timing of actual receipts and payments before relying on these projections.';
    if(s.depletion !== null && s.ending > 0) return 'A later recovery hides an earlier shortfall. Review the cash gap at month '+s.depletion+' even though the ending balance is positive.';
    if(s.depletion !== null) return 'This scenario crosses zero in month '+s.depletion+'. Try a smaller one-off payment, delayed discretionary cost, or different receipt timing to explore alternatives.';
    if(s.firstMonthBurn <= 0) return 'Month 1 recurring receipts cover recurring payments. Compare the downside assumptions; one-offs and slower receipts may still change the outcome.';
    return 'This scenario maintains positive month-end cash within the horizon. Stress-test slower receipts and unexpected payments instead of treating the forecast as certainty.';
  }
  function syncInputs() {
    $('opening-cash').value=state.cash;
    $('horizon').value=state.horizon;
    if(!$('horizon').value) {
      const o=document.createElement('option'); o.value=state.horizon; o.textContent=state.horizon+' months'; $('horizon').appendChild(o); $('horizon').value=state.horizon;
    }
    $('currency').value=state.currency;
    $('cash-symbol').textContent=symbols[state.currency];
    document.querySelectorAll('.money-symbol').forEach(e=>e.textContent=symbols[state.currency]);
    Object.keys(E.fields).forEach(k=>$(k).value=state.scenarios[state.selected][k]);
    $('form-note').textContent='';
  }
  function axisNumber(value) {
    let abs=Math.abs(value); let n; let suffix='';
    if(abs>=1e12){n=value/1e12;suffix='T';}
    else if(abs>=1e9){n=value/1e9;suffix='B';}
    else if(abs>=1e6){n=value/1e6;suffix='M';}
    else if(abs>=1000){n=value/1000;suffix='k';}
    else n=value;
    return Number(n.toFixed(1))+suffix;
  }
  function niceStep(n) {
    const pow = Math.pow(10,Math.floor(Math.log10(n)));
    const scaled = n/pow;
    return ([1,2,2.5,5,10].find(x=>x>=scaled)||10)*pow;
  }
  function renderChart(results) {
    const holder=$('chart'), W=Math.max(296,holder.clientWidth||720), H=Math.max(200,holder.clientHeight||250);
    const pad={left: W<390?39:51,right:15,top:13,bottom:29};
    const values=results.flatMap(s=>s.rows.map(r=>r.closing));
    const max=Math.max(0,...values), min=Math.min(0,...values), span=Math.max(max-min,1);
    const step=niceStep(span/4), low=Math.floor(min/step)*step, high=Math.max(Math.ceil(max/step)*step,low+step);
    const xp=m=>pad.left+(W-pad.left-pad.right)*(m/state.horizon);
    const yp=v=>pad.top+(H-pad.top-pad.bottom)*(high-v)/(high-low);
    let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">';
    for(let i=0;i<=Math.min(20,Math.round((high-low)/step));i++){
      const val=low+i*step,y=yp(val),zero=Math.abs(val)<step*1e-6;
      svg+='<line x1="'+pad.left+'" y1="'+y+'" x2="'+(W-pad.right)+'" y2="'+y+'" class="'+(zero?'zero':'grid')+'"/>';
      svg+='<text x="'+(pad.left-8)+'" y="'+(y+3)+'" class="axis" text-anchor="end">'+axisNumber(val)+'</text>';
    }
    const interval = state.horizon <= 6 ? 1 : state.horizon<=12 ? 3 : state.horizon<=24 ? (W<450?6:3) : 6;
    const xs=new Set([0,state.horizon]); for(let i=interval;i<state.horizon;i+=interval) xs.add(i);
    [...xs].sort((a,b)=>a-b).forEach(m=>{
      if(m>0&&m<state.horizon&&state.horizon-m<interval*.5) return;
      svg+='<text x="'+xp(m)+'" y="'+(H-6)+'" class="axis" text-anchor="'+(m===0?'start':m===state.horizon?'end':'middle')+'">'+(m===0?'Now':'M'+m)+'</text>';
    });
    const active=results[state.selected];
    const coords=active.rows.map(r=>xp(r.month).toFixed(2)+' '+yp(r.closing).toFixed(2));
    svg+='<path d="M'+coords.join(' L')+' L'+xp(state.horizon)+' '+yp(0)+' L'+xp(0)+' '+yp(0)+' Z" fill="'+colors[state.selected]+'" fill-opacity=".075"/>';
    const order=[0,1,2].filter(i=>i!==state.selected).concat(state.selected);
    order.forEach(i=>{
      const r=results[i], pts=r.rows.map(row=>xp(row.month).toFixed(2)+','+yp(row.closing).toFixed(2)).join(' ');
      svg+='<polyline class="series" points="'+pts+'" fill="none" stroke="'+colors[i]+'" stroke-width="'+(i===state.selected?2.8:1.7)+'" stroke-dasharray="'+dash[i]+'" opacity="'+(i===state.selected?1:.78)+'"/>';
      const end=r.rows[r.rows.length-1];
      svg+='<circle cx="'+xp(end.month)+'" cy="'+yp(end.closing)+'" r="'+(i===state.selected?4:3)+'" fill="'+colors[i]+'" stroke="#ffffff" stroke-width="1.5"/>';
    });
    if(active.depletion!==null&&active.depletion>0){
      const row=active.rows[active.depletion],x=xp(row.month),y=yp(row.closing);
      svg+='<circle cx="'+x+'" cy="'+y+'" r="5.2" fill="#ffffff" stroke="'+colors[state.selected]+'" stroke-width="2"/>';
    }
    holder.innerHTML=svg+'</svg>';
    holder.setAttribute('aria-label',results.map(r=>r.name+': '+compact(r.ending)+' at forecast end; '+detail(r)).join(' '));
  }
  function renderChoices(results) {
    $('legend').innerHTML=results.map((r,i)=>'<button type="button" data-scenario="'+i+'" aria-pressed="'+(i===state.selected)+'"><span class="legend-swatch" style="background:'+colors[i]+'"></span>'+r.name+'</button>').join('')+'<span class="legend-key">Dashed baseline = zero</span>';
    $('scenario-tabs').innerHTML=results.map((r,i)=>'<button type="button" class="scenario-tab" data-scenario="'+i+'" aria-pressed="'+(i===state.selected)+'"><span><span class="tab-name"><i style="background:'+colors[i]+'"></i>'+r.name+'</span><small>'+scenarioNotes[i]+'</small></span><span class="tab-value">'+runway(r)+' mo.</span></button>').join('');
  }
  function renderLedger(s) {
    $('ledger-title').textContent=s.name+' · month by month';
    $('ledger-caption').textContent=state.currency+' · '+state.horizon+' months';
    const cells = ['opening','revenue','costs','oneOff','funding','net','closing'];
    $('ledger-rows').innerHTML=s.rows.map(r=>{
      return '<tr '+(r.closing<=0?'class="deficit"':'')+'><td>'+(r.month===0?'Opening':'Month '+String(r.month).padStart(2,'0'))+'</td>'+
      cells.map(k=>'<td class="'+(k==='closing'?'closing ':'')+(r[k]<0?'negative':'')+'">'+valueText(r[k])+'</td>').join('')+'</tr>';
    }).join('');
  }
  function render() {
    const results=E.compare(state), selected=results[state.selected];
    $('runway-label').textContent=selected.name.toUpperCase()+' · RUNWAY';
    $('runway').textContent=runway(selected); $('runway-unit').textContent=selected.depletion===1?'month':'months';
    $('runway-detail').textContent=detail(selected);
    $('insight-kicker').textContent='A closer look at the '+selected.name.toLowerCase()+'.';
    $('insight-title').textContent=selected.depletion!==null?'A cash gap to watch.':'Room to keep going.';
    $('burn').textContent=compact(Math.abs(selected.firstMonthBurn));
    $('burn').classList.toggle('negative',selected.firstMonthBurn>0);
    $('burn-detail').textContent=selected.firstMonthBurn>0?'Recurring payments exceed receipts.':selected.firstMonthBurn===0?'Recurring receipts equal payments.':'Recurring receipts exceed payments (surplus).';
    $('end-cash').textContent=compact(selected.ending);
    $('end-cash').classList.toggle('negative',selected.ending<=0);
    $('end-detail').textContent='At month '+state.horizon+' · '+full(selected.ending);
    $('break-even').textContent=selected.breakEven===null?'Not in view':'M'+selected.breakEven;
    $('insight-note').textContent=guidance(selected);
    $('editor-kicker').textContent='MODEL 0'+(state.selected+1)+' / '+selected.name.toUpperCase();
    $('editor-title').textContent=selected.name+' assumptions';
    $('copy-base').disabled=state.selected===0;
    renderChoices(results);
    renderChart(results);
    renderLedger(selected);
  }
  function setState(next, sync) {
    state=E.normalize(next);
    if(sync) syncInputs();
    save();render();
  }
  function selectScenario(e) {
    const button=e.target.closest('[data-scenario]');
    if(!button)return;
    const i=Number(button.dataset.scenario), parent=button.parentElement;
    if(state.selected===i)return;
    setState({...state,selected:i},true);
    const next=parent.querySelector('[data-scenario="'+i+'"]');
    if(next)next.focus({preventScroll:true});
  }
  $('legend').addEventListener('click',selectScenario);
  $('scenario-tabs').addEventListener('click',selectScenario);
  function bindField(id,read,write,min,max,integer) {
    const el=$(id);
    const update=()=>{
      const v=el.valueAsNumber;
      if(!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v))){
        el.setAttribute('aria-invalid','true');
        $('form-note').textContent='Enter a '+(integer?'whole ':'')+'number from '+min+' to '+max+'. Last valid value is retained.';
        return false;
      }
      el.removeAttribute('aria-invalid'); $('form-note').textContent='';
      const next=E.clone(state);
      write(next,v);
      setState(next,false);
      return true;
    };
    el.addEventListener('input',update);
    el.addEventListener('change',()=>{
      if(!update()){ el.value=read(); el.removeAttribute('aria-invalid'); $('form-note').textContent='Invalid value restored to the last valid assumption.'; }
      else el.value=read();
    });
  }
  bindField('opening-cash',()=>state.cash,(s,v)=>s.cash=v,0,1e9,false);
  Object.keys(E.fields).forEach(id=>{
    const [min,max]=E.fields[id];
    bindField(id,()=>state.scenarios[state.selected][id],(s,v)=>s.scenarios[s.selected][id]=v,min,max,id.endsWith('Month'));
  });
  $('horizon').addEventListener('change',e=>setState({...state,horizon:Number(e.target.value)},false));
  $('currency').addEventListener('change',e=>setState({...state,currency:e.target.value},true));
  $('reset').addEventListener('click',()=>{
    if(window.confirm('Reset all assumptions to fictional sample data? Your current local edits will be replaced. Export CSV first if needed.'))setState(E.defaults(),true);
  });
  $('copy-base').addEventListener('click',()=>{
    if(state.selected===0)return;
    if(!window.confirm('Replace this scenario’s assumptions with the base case?'))return;
    const next=E.clone(state), old=next.scenarios[next.selected];
    next.scenarios[next.selected]={...next.scenarios[0],name:old.name};
    setState(next,true);
  });
  $('restore-scenario').addEventListener('click',()=>{
    if(!window.confirm('Restore the selected scenario’s original fictional assumptions?'))return;
    const next=E.clone(state);next.scenarios[next.selected]=E.defaults().scenarios[next.selected];setState(next,true);
  });
  $('export').addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob(['\uFEFF',E.csv(state)],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='runway-lab-cash-scenarios.csv';document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  document.querySelectorAll('.topbar nav a').forEach(a=>a.addEventListener('click',()=>{document.querySelectorAll('.topbar nav a').forEach(b=>b.classList.remove('nav-active'));a.classList.add('nav-active');}));
  syncInputs();save();render();
  if(window.ResizeObserver)new ResizeObserver(()=>renderChart(E.compare(state))).observe($('chart'));
  else window.addEventListener('resize',()=>renderChart(E.compare(state)));
})();
