/* Dependency-free DOM contract smoke tests. Not a substitute for real browser
 * visual/accessibility or download testing; exercises the same shipped app.js
 * against a minimal document/event/storage fixture. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=require('../engine.js');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function fixture(initial=null, storageError=false) {
  class Element {
    constructor(id) { this.id=id;this.value='';this.textContent='';this.innerHTML='';this.clientWidth=700;this.clientHeight=250;this.listeners={};this.attrs={};this.dataset={};this.disabled=false;this.classList={toggle:()=>{},add:()=>{},remove:()=>{}}; }
    setAttribute(k,v){this.attrs[k]=String(v);}
    removeAttribute(k){delete this.attrs[k];}
    appendChild(){}
    addEventListener(k,fn){this.listeners[k]=fn;}
    querySelector(){return null;}
    focus(){}
    get valueAsNumber(){return this.value===''?NaN:Number(this.value);}
    fire(event,extra={}){if(this.listeners[event])this.listeners[event]({target:this,...extra});}
  }
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]), els=Object.fromEntries(ids.map(id=>[id,new Element(id)]));
  // Select mock can preserve valid value like a real select.
  const symbols=Array.from({length:4},()=>new Element('symbol'));
  const nav=Array.from({length:3},()=>new Element('nav'));
  let saved=initial,confirmed=true,lastDownload=null;
  const document={
    getElementById:id=>{if(!els[id])throw Error('Unknown HTML element '+id);return els[id];},
    querySelectorAll:q=>q==='.money-symbol'?symbols:q==='.topbar nav a'?nav:[],
    createElement:()=>({click(){lastDownload={download:this.download,href:this.href};},remove(){}}),
    body:{appendChild(){}}
  };
  let lastBlob;
  const context={document,localStorage:{getItem(){if(storageError)throw Error('storage blocked');return saved;},setItem(k,v){if(storageError)throw Error('storage blocked');saved=v;}},
    window:{RunwayEngine:E,ResizeObserver:undefined,addEventListener(){},confirm(){return confirmed;},setTimeout(){}},
    Intl,Blob,URL:{createObjectURL(b){lastBlob=b;return 'blob:fixture';},revokeObjectURL(){}},console};
  vm.runInNewContext(src,context);
  return {els,symbols,getState:()=>JSON.parse(saved),download:()=>lastDownload,blob:()=>lastBlob,setConfirm:v=>confirmed=v,
    choose(i,id='scenario-tabs'){const parent=els[id];parent.fire('click',{target:{closest(){return {dataset:{scenario:String(i)},parentElement:parent}}}});}};
}
test('browser entry point renders sample metrics, scenarios and ledger from real engine',()=>{
  const f=fixture();assert.equal(f.els.runway.textContent,'13');assert.match(f.els.chart.innerHTML,/polyline/);assert.match(f.els['scenario-tabs'].innerHTML,/Upside/);assert.match(f.els['ledger-rows'].innerHTML,/Month 18/);assert.equal(f.getState().cash,240000);
});
test('editing opening cash recomputes and persists',()=>{
  const f=fixture();f.els['opening-cash'].value='10000';f.els['opening-cash'].fire('input');assert.equal(f.getState().cash,10000);assert.equal(f.els.runway.textContent,'1');
});
test('switching scenarios updates editor and computed ledger',()=>{
  const f=fixture();f.choose(2);assert.equal(f.getState().selected,2);assert.equal(f.els.revenue.value,14000);assert.match(f.els['ledger-title'].textContent,/Downside/);assert.equal(f.els.runway.textContent,'8');
});
test('valid scenario edits are local to that scenario',()=>{
  const f=fixture();f.choose(1);f.els.revenue.value='29000';f.els.revenue.fire('input');assert.equal(f.getState().scenarios[1].revenue,29000);assert.equal(f.getState().scenarios[0].revenue,18000);
});
test('invalid input retains last valid number and reports reason',()=>{
  const f=fixture();f.els.revenue.value='-1';f.els.revenue.fire('input');assert.equal(f.getState().scenarios[0].revenue,18000);assert.match(f.els['form-note'].textContent,/Last valid value/);assert.equal(f.els.revenue.attrs['aria-invalid'],'true');f.els.revenue.fire('change');assert.equal(f.els.revenue.value,18000);
});
test('currency changes labels without converting amounts',()=>{
  const f=fixture();f.els.currency.value='INR';f.els.currency.fire('change');assert.equal(f.getState().currency,'INR');assert.equal(f.getState().cash,240000);assert.equal(f.els['cash-symbol'].textContent,'₹');assert.match(f.els['ledger-caption'].textContent,/INR/);
});
test('changing horizon updates all forecast rows',()=>{
  const f=fixture();f.els.horizon.value='6';f.els.horizon.fire('change');assert.equal(f.getState().horizon,6);assert.doesNotMatch(f.els['ledger-rows'].innerHTML,/Month 18/);assert.match(f.els['ledger-rows'].innerHTML,/Month 06/);assert.equal(f.els.runway.textContent,'>6');
});
test('copy base is guarded by confirmation and preserves scenario identity',()=>{
  const f=fixture();f.choose(2);f.setConfirm(false);f.els['copy-base'].fire('click');assert.equal(f.getState().scenarios[2].revenue,14000);f.setConfirm(true);f.els['copy-base'].fire('click');assert.equal(f.getState().scenarios[2].revenue,18000);assert.equal(f.getState().scenarios[2].name,'Downside');
});
test('startup restores a saved scenario and settings',()=>{
  const d=E.defaults();d.cash=75000;d.selected=1;const f=fixture(JSON.stringify(d));assert.equal(f.els['opening-cash'].value,75000);assert.match(f.els['ledger-title'].textContent,/Upside/);
});
test('reset is guarded; restoring sample data updates inputs',()=>{
  const f=fixture();f.els['opening-cash'].value='999';f.els['opening-cash'].fire('input');f.setConfirm(false);f.els.reset.fire('click');assert.equal(f.getState().cash,999);f.setConfirm(true);f.els.reset.fire('click');assert.equal(f.getState().cash,240000);assert.equal(f.els['opening-cash'].value,240000);
});
test('CSV export produces the named file and scenario data',async()=>{
  const f=fixture();f.els.export.fire('click');assert.equal(f.download().download,'runway-lab-cash-scenarios.csv');const csv=await f.blob().text();assert.match(csv,/"Base case","USD","0"/);assert.match(csv,/"Downside","USD","18"/);
});
test('blocked browser storage keeps UI working without claiming saved',()=>{
  const f=fixture(null,true);assert.equal(f.els.runway.textContent,'13');assert.match(f.els['save-state'].textContent,/storage unavailable/);
});
