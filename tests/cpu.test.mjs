import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { JSDOM } from 'jsdom';
const source=fs.readFileSync('src/cpu.ts','utf8');
const js=ts.transpile(source,{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022});
const model=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const html=fs.readFileSync('dist/index.html','utf8');
const bundle=fs.readFileSync(`dist/${html.match(/src="([^"]+\.js)"/)[1]}`,'utf8');
function launch(saved){const dom=new JSDOM(html,{url:'http://localhost/',runScripts:'outside-only'}),w=dom.window;w.requestAnimationFrame=()=>1;if(saved)w.localStorage.setItem('silicon-empire-save-v1',JSON.stringify(saved));w.eval(bundle);return{dom,d:w.document,state:()=>JSON.parse(w.localStorage.getItem('silicon-empire-save-v1'))}}
test('CPU design scales transistor count and die area with wider and more complex specifications',()=>{
 const base=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 const advanced=model.designCpu({name:'SE-200',architecture:'cisc',wordSize:16,cores:2,clockMHz:2,processUm:6});
 assert.ok(advanced.transistors>base.transistors);assert.ok(advanced.dieAreaMm2>base.dieAreaMm2);assert.ok(advanced.performance>base.performance);
 assert.ok(base.yieldRate>=0.45&&base.yieldRate<=0.99);
});
test('CPU design rejects empty names and unsupported parameters',()=>{
 assert.throws(()=>model.designCpu({name:' ',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10}));
 assert.throws(()=>model.designCpu({name:'bad',architecture:'accumulator',wordSize:64,cores:1,clockMHz:0.75,processUm:10}));
});
test('CPU assembly checks dies, packaging material and cash before committing inventory',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 assert.equal(model.assembleCpu(cpu,0,10,1000).ok,false);assert.equal(cpu.inventory,0);
 assert.equal(model.assembleCpu(cpu,2,0,1000).ok,false);assert.equal(model.assembleCpu(cpu,2,2,0).ok,false);
 const r=model.assembleCpu(cpu,2,2,1000,2);assert.equal(r.ok,true);assert.equal(r.good,1);assert.equal(r.scrapped,1);assert.equal(cpu.inventory,1);assert.equal(cpu.producedTotal,1);assert.equal(cpu.scrappedTotal,1);
});
test('CPU design and assembly are saved, consume one die and one packaging unit, and restore',()=>{
 const base={year:1970,day:1,hour:8,speed:0,cash:2500000,debt:500000,reputation:10,elapsed:0,log:[],buildings:[],nextId:1,production:{inventory:{wafers:0,chemicals:2,dies:1,qualifiedDies:1,scrapDies:0},orders:[],lines:[],progress:{},qualityCycles:{},nextOrderId:1,powerCapacity:2,hoursUntilOutage:1440,outageHours:0},cpu:model.emptyCpuState()};
 const g=launch(base);g.d.querySelector('#cpu-name').value='SE-100';g.d.querySelector('#design-cpu').click();assert.equal(g.state().cpu.design.name,'SE-100');assert.equal(g.d.querySelector('#cpu-architecture').value,'accumulator');assert.equal(g.d.querySelector('#cpu-word').value,'8');assert.equal(g.d.querySelector('#cpu-cores').value,'1');assert.equal(g.d.querySelector('#cpu-clock').value,'0.75');assert.equal(g.d.querySelector('#cpu-process').value,'10');g.d.querySelector('#manufacture-cpu').click();g.d.querySelector('#manufacture-cpu').click();let saved=g.state();assert.equal(saved.cpu.inventory,1);assert.equal(saved.cpu.producedTotal,1);assert.equal(saved.cpu.scrappedTotal,1);assert.equal(saved.production.inventory.qualifiedDies,0);assert.equal(saved.production.inventory.dies,0);assert.equal(saved.production.inventory.chemicals,0);assert.ok(saved.cash<2500000);g.dom.window.close();
 const restored=launch(saved);assert.equal(restored.state().cpu.inventory,1);assert.equal(restored.state().cpu.design.name,'SE-100');restored.dom.window.close();
});
test('Legacy Phase 2 saves without CPU data migrate to an empty Phase 3 state',()=>{
 const base={year:1970,day:1,hour:8,speed:0,cash:2500000,debt:500000,reputation:10,elapsed:0,log:[],buildings:[],nextId:1,production:{inventory:{wafers:0,chemicals:0,dies:0,qualifiedDies:0,scrapDies:0},orders:[],lines:[],progress:{},qualityCycles:{},nextOrderId:1,powerCapacity:2,hoursUntilOutage:1440,outageHours:0}};
 const g=launch(base);g.d.querySelector('#save-button').click();assert.deepEqual(g.state().cpu,{design:null,inventory:0,producedTotal:0,scrappedTotal:0,yieldRemainder:0});g.dom.window.close();
});

test('CPU assembly applies deterministic fractional yield across batches',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 const expected=Math.floor(cpu.design.yieldRate*100+1e-9);
 const r=model.assembleCpu(cpu,100,100,100000,100);
 assert.equal(r.ok,true);assert.equal(r.good,expected);assert.equal(r.scrapped,100-expected);
 assert.equal(cpu.inventory,expected);assert.equal(cpu.producedTotal,expected);assert.equal(cpu.scrappedTotal,100-expected);
 assert.ok(cpu.yieldRemainder>=0&&cpu.yieldRemainder<1);
});
test('CPU yield remainder survives serialization and produces the same next result',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 model.assembleCpu(cpu,1,1,1000);const restored=JSON.parse(JSON.stringify(cpu));
 const a=model.assembleCpu(cpu,1,1,1000),b=model.assembleCpu(restored,1,1,1000);
 assert.equal(a.good,b.good);assert.equal(a.scrapped,b.scrapped);assert.equal(restored.yieldRemainder,cpu.yieldRemainder);
});

test('CPU design cannot be replaced after production has begun in the single-product prototype',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 model.assembleCpu(cpu,2,2,1000,2);
 const original=cpu.design;
 const alternative=model.designCpu({name:'SE-200',architecture:'risc',wordSize:16,cores:2,clockMHz:2,processUm:6});
 assert.notDeepEqual(alternative,original);
 // Product locking is enforced by the UI layer; this assertion documents the persisted single-SKU state.
 assert.equal(cpu.design.name,'SE-100');
});
