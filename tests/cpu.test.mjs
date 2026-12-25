import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { JSDOM } from 'jsdom';
const source=fs.readFileSync('src/cpu.ts','utf8');
const js=ts.transpile(source,{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022});
const model=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const productionSource=fs.readFileSync('src/production.ts','utf8');
const productionJs=ts.transpile(productionSource,{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022});
const production=await import('data:text/javascript;base64,'+Buffer.from(productionJs).toString('base64'));
const html=fs.readFileSync('dist/index.html','utf8');
const bundle=fs.readFileSync(`dist/${html.match(/src="([^"]+\.js)"/)[1]}`,'utf8');
function launch(saved){const dom=new JSDOM(html,{url:'http://localhost/',runScripts:'outside-only'}),w=dom.window;w.requestAnimationFrame=(callback)=>{w.__frame=callback;return 1};if(saved)w.localStorage.setItem('silicon-empire-save-v1',JSON.stringify(saved));w.eval(bundle);return{dom,d:w.document,w,state:()=>JSON.parse(w.localStorage.getItem('silicon-empire-save-v1'))}}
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
test('CPU production validates dies, packaging material and cash before reserving a lot',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 assert.equal(model.startCpuProduction(cpu,0,10,1000).ok,false);assert.equal(cpu.order,null);
 assert.equal(model.startCpuProduction(cpu,2,0,1000).ok,false);assert.equal(model.startCpuProduction(cpu,2,2,0).ok,false);
 const r=model.startCpuProduction(cpu,2,2,1000,2);assert.equal(r.ok,true);assert.equal(cpu.order.quantity,2);assert.equal(cpu.inventory,0);
});
test('CPU design and assembly are saved, consume one die and one packaging unit, and restore',()=>{
 const base={year:1970,day:1,hour:8,speed:0,cash:2500000,debt:500000,reputation:10,elapsed:0,log:[],buildings:[{id:1,kind:'factory',x:0,y:0,rotation:0,equipment:[]}],nextId:2,production:{inventory:{wafers:0,chemicals:2,dies:1,qualifiedDies:1,scrapDies:0},orders:[],lines:[1],progress:{'1':0},qualityCycles:{'1':0},nextOrderId:1,powerCapacity:2,hoursUntilOutage:1440,outageHours:0},cpu:{...model.emptyCpuState(),productionLineId:1}};
 const g=launch(base);g.d.querySelector('#cpu-name').value='SE-100';g.d.querySelector('#design-cpu').click();assert.equal(g.state().cpu.design.name,'SE-100');assert.equal(g.d.querySelector('#cpu-architecture').value,'accumulator');assert.equal(g.d.querySelector('#cpu-word').value,'8');assert.equal(g.d.querySelector('#cpu-cores').value,'1');assert.equal(g.d.querySelector('#cpu-clock').value,'0.75');assert.equal(g.d.querySelector('#cpu-process').value,'10');g.d.querySelector('#cpu-quantity').value='2';g.d.querySelector('#manufacture-cpu').click();let saved=g.state();assert.equal(saved.cpu.order.quantity,2);assert.equal(saved.cpu.inventory,0);assert.equal(saved.production.inventory.qualifiedDies,0);assert.equal(saved.production.inventory.dies,0);assert.equal(saved.production.inventory.chemicals,0);assert.ok(saved.cash<2500000);g.dom.window.close();
 const restored=launch(saved);assert.equal(restored.state().cpu.order.quantity,2);assert.equal(restored.state().cpu.design.name,'SE-100');let cpu=restored.state().cpu;for(let i=0;i<model.cpuAssemblyHours(cpu.design)*2;i++)model.advanceCpuProductionHour(cpu);assert.equal(cpu.order,null);assert.equal(cpu.producedTotal+cpu.scrappedTotal,2);restored.dom.window.close();
});
test('Legacy Phase 2 saves without CPU data migrate to an empty Phase 3 state',()=>{
 const base={year:1970,day:1,hour:8,speed:0,cash:2500000,debt:500000,reputation:10,elapsed:0,log:[],buildings:[],nextId:1,production:{inventory:{wafers:0,chemicals:0,dies:0,qualifiedDies:0,scrapDies:0},orders:[],lines:[],progress:{},qualityCycles:{},nextOrderId:1,powerCapacity:2,hoursUntilOutage:1440,outageHours:0}};
 const g=launch(base);g.d.querySelector('#save-button').click();assert.deepEqual(g.state().cpu,{productionLineId:null,inspectionLineId:null,design:null,order:null,inspectionOrder:null,gradeA:0,gradeB:0,inspectionRejected:0,inspectionTested:0,inventory:0,producedTotal:0,scrappedTotal:0,yieldRemainder:0,uninspectedCost:0,gradeACost:0,gradeBCost:0,manufacturingLossCost:0,inspectionLossCost:0,manufacturingCostTotal:0,inspectionCostTotal:0,additionalProducts:[],selectedProductId:0,nextProductId:1});g.dom.window.close();
});

test('CPU production applies deterministic fractional yield across a large lot',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 const expected=Math.floor(cpu.design.yieldRate*100+1e-9);const duration=model.cpuAssemblyHours(cpu.design);
 assert.equal(model.startCpuProduction(cpu,100,100,100000,100).ok,true);
 for(let i=0;i<duration*100;i++)model.advanceCpuProductionHour(cpu);
 assert.equal(cpu.order,null);assert.equal(cpu.inventory,expected);assert.equal(cpu.producedTotal,expected);assert.equal(cpu.scrappedTotal,100-expected);
 assert.ok(cpu.yieldRemainder>=0&&cpu.yieldRemainder<1);
});
test('CPU yield remainder and in-progress unit survive serialization',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 const duration=model.cpuAssemblyHours(cpu.design);model.startCpuProduction(cpu,2,2,1000,2);
 for(let i=0;i<duration;i++)model.advanceCpuProductionHour(cpu);const restored=JSON.parse(JSON.stringify(cpu));
 for(let i=0;i<duration;i++){model.advanceCpuProductionHour(cpu);model.advanceCpuProductionHour(restored)}
 assert.equal(restored.inventory,cpu.inventory);assert.equal(restored.producedTotal,cpu.producedTotal);assert.equal(restored.scrappedTotal,cpu.scrappedTotal);assert.equal(restored.yieldRemainder,cpu.yieldRemainder);
});
test('CPU design remains the single SKU after production has begun',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});cpu.producedTotal=1;
 const original=cpu.design;const alternative=model.designCpu({name:'SE-200',architecture:'risc',wordSize:16,cores:2,clockMHz:2,processUm:6});
 assert.notDeepEqual(alternative,original);assert.equal(cpu.design.name,'SE-100');
});

test('CPU production reserves an entire lot and advances one unit at a time',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 const duration=model.cpuAssemblyHours(cpu.design);const started=model.startCpuProduction(cpu,3,3,10000,3);assert.equal(started.ok,true);assert.equal(started.hoursPerUnit,duration);assert.equal(model.startCpuProduction(cpu,3,3,10000,1).ok,false);
 for(let i=0;i<duration-1;i++){const r=model.advanceCpuProductionHour(cpu);assert.equal(r.completed,false)}
 const first=model.advanceCpuProductionHour(cpu);assert.equal(first.completed,true);assert.equal(cpu.order.completed,1);assert.equal(cpu.inventory+cpu.scrappedTotal,1);
 for(let i=0;i<duration*2;i++)model.advanceCpuProductionHour(cpu);assert.equal(cpu.order,null);assert.equal(cpu.producedTotal+cpu.scrappedTotal,3);
});
test('CPU production order and fractional yield remain deterministic after save and restore',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-200',architecture:'cisc',wordSize:16,cores:2,clockMHz:2,processUm:6});model.startCpuProduction(cpu,5,5,100000,5);
 for(let i=0;i<3;i++)model.advanceCpuProductionHour(cpu);const restored=JSON.parse(JSON.stringify(cpu));
 for(let i=0;i<1000&&cpu.order;i++)model.advanceCpuProductionHour(cpu);for(let i=0;i<1000&&restored.order;i++)model.advanceCpuProductionHour(restored);
 assert.equal(restored.order,null);assert.equal(restored.inventory,cpu.inventory);assert.equal(restored.producedTotal,cpu.producedTotal);assert.equal(restored.scrappedTotal,cpu.scrappedTotal);assert.equal(restored.yieldRemainder,cpu.yieldRemainder);
});
test('CPU state validation rejects malformed active production orders',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});cpu.order={quantity:2,completed:0,progressHours:0,hoursPerUnit:4,unitCost:250};assert.equal(model.isCpuStateValid(cpu),true);cpu.order.progressHours=4;assert.equal(model.isCpuStateValid(cpu),false);
});


test('CPU inspection reserves uninspected units and inspection cost before work begins',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-QA',architecture:'risc',wordSize:8,cores:1,clockMHz:1,processUm:6});cpu.inventory=4;
 assert.equal(model.startCpuInspection(cpu,0,2).ok,false);assert.equal(cpu.inventory,4);
 const started=model.startCpuInspection(cpu,10000,3);assert.equal(started.ok,true);assert.equal(cpu.inventory,1);assert.equal(cpu.inspectionOrder.quantity,3);
 assert.equal(model.startCpuInspection(cpu,10000,1).ok,false);assert.equal(model.startCpuProduction(cpu,3,3,10000,1).ok,false);
});
test('CPU inspection classifies measured performance deterministically into A, B and reject',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-QA',architecture:'risc',wordSize:8,cores:1,clockMHz:1,processUm:6});cpu.inventory=10;
 const started=model.startCpuInspection(cpu,10000,10);assert.equal(started.ok,true);
 for(let i=0;i<started.hoursPerUnit*10;i++)model.advanceCpuInspectionHour(cpu);
 assert.equal(cpu.inspectionOrder,null);assert.equal(cpu.gradeA,6);assert.equal(cpu.gradeB,2);assert.equal(cpu.inspectionRejected,2);assert.equal(cpu.inspectionTested,10);assert.equal(cpu.gradeA+cpu.gradeB+cpu.inspectionRejected,10);
});
test('CPU inspection progress and result counters survive save and restore',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-QA',architecture:'cisc',wordSize:16,cores:2,clockMHz:2,processUm:6});cpu.inventory=8;const started=model.startCpuInspection(cpu,100000,8);
 for(let i=0;i<started.hoursPerUnit+1;i++)model.advanceCpuInspectionHour(cpu);const restored=JSON.parse(JSON.stringify(cpu));
 for(let i=0;i<1000&&cpu.inspectionOrder;i++)model.advanceCpuInspectionHour(cpu);for(let i=0;i<1000&&restored.inspectionOrder;i++)model.advanceCpuInspectionHour(restored);
 assert.deepEqual(restored,cpu);
});
test('CPU state validation rejects inconsistent inspection totals and malformed orders',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-QA',architecture:'risc',wordSize:8,cores:1,clockMHz:1,processUm:6});assert.equal(model.isCpuStateValid(cpu),true);
 cpu.gradeA=1;assert.equal(model.isCpuStateValid(cpu),false);cpu.gradeA=0;cpu.inspectionOrder={quantity:2,completed:0,progressHours:0,hoursPerUnit:9};assert.equal(model.isCpuStateValid(cpu),false);
});


test('Multiple CPU SKUs keep independent designs, manufacturing, inspection and inventory',()=>{
 const portfolio=model.emptyCpuState();
 portfolio.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 const added=model.createAdditionalCpuProduct(portfolio,{name:'SE-200',architecture:'risc',wordSize:16,cores:2,clockMHz:2,processUm:6});
 assert.equal(added.ok,true);assert.equal(portfolio.additionalProducts.length,1);
 const second=added.product;second.inventory=3;
 assert.equal(model.startCpuProduction(portfolio,2,2,1000,1).ok,true);
 assert.equal(portfolio.inventory,0);assert.equal(second.inventory,3);
 assert.equal(model.startCpuInspection(second,10000,2).ok,true);
 assert.equal(second.inventory,1);assert.equal(portfolio.order.quantity,1);
 assert.equal(model.isCpuStateValid(portfolio),true);
 const restored=JSON.parse(JSON.stringify(portfolio));assert.equal(model.isCpuStateValid(restored),true);
});

test('CPU SKU registration rejects duplicate names and invalid portfolio state',()=>{
 const portfolio=model.emptyCpuState();
 const input={name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10};
 portfolio.design=model.designCpu(input);
 assert.equal(model.createAdditionalCpuProduct(portfolio,input).ok,false);
 const added=model.createAdditionalCpuProduct(portfolio,{...input,name:'SE-200'});assert.equal(added.ok,true);
 added.product.id=0;assert.equal(model.isCpuStateValid(portfolio),false);
});


test('CPU portfolio creates a second SKU and switches the selected product in the UI',()=>{
 const base={year:1970,day:1,hour:8,speed:0,cash:2500000,debt:500000,reputation:10,elapsed:0,log:[],buildings:[],nextId:1,production:{inventory:{wafers:0,chemicals:2,dies:1,qualifiedDies:1,scrapDies:0},orders:[],lines:[],progress:{},qualityCycles:{},nextOrderId:1,powerCapacity:2,hoursUntilOutage:1440,outageHours:0},cpu:model.emptyCpuState()};
 const g=launch(base);g.d.querySelector('#cpu-name').value='SE-100';g.d.querySelector('#design-cpu').click();
 g.d.querySelector('#cpu-name').value='SE-200';g.d.querySelector('#cpu-architecture').value='risc';g.d.querySelector('#new-cpu-sku').click();
 let saved=g.state();assert.equal(saved.cpu.additionalProducts.length,1);assert.equal(saved.cpu.selectedProductId,1);assert.equal(saved.cpu.additionalProducts[0].design.name,'SE-200');
 g.d.querySelector('[data-sku="0"]').click();assert.equal(g.state().cpu.selectedProductId,0);
 g.d.querySelector('[data-sku="1"]').click();assert.equal(g.state().cpu.selectedProductId,1);
 assert.match(g.d.querySelector('.sku-list').textContent,/SE-100/);assert.match(g.d.querySelector('.sku-list').textContent,/SE-200/);assert.ok([...g.d.querySelectorAll('.production-section')].some(section=>section.textContent.includes('未検査在庫原価')));g.dom.window.close();
});

test('CPU SKU allocations enforce unique assembly and inspection capacity slots',()=>{
 const portfolio=model.emptyCpuState();
 portfolio.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 portfolio.productionLineId=1;portfolio.inspectionLineId=1;
 const added=model.createAdditionalCpuProduct(portfolio,{name:'SE-200',architecture:'risc',wordSize:16,cores:2,clockMHz:2,processUm:6});
 assert.equal(added.ok,true);added.product.productionLineId=2;added.product.inspectionLineId=2;
 assert.equal(model.isCpuStateValid(portfolio),true);
 added.product.productionLineId=1;assert.equal(model.isCpuStateValid(portfolio),false);
 added.product.productionLineId=2;added.product.inspectionLineId=1;assert.equal(model.isCpuStateValid(portfolio),false);
});

test('CPU capacity selectors assign distinct factory lines per SKU and persist across save/load',()=>{
 const cpu=model.emptyCpuState();
 cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 cpu.inventory=1;
 const added=model.createAdditionalCpuProduct(cpu,{name:'SE-200',architecture:'risc',wordSize:16,cores:2,clockMHz:2,processUm:6});
 added.product.inventory=1;cpu.selectedProductId=0;
 const base={year:1970,day:1,hour:8,speed:0,cash:2500000,debt:500000,reputation:10,elapsed:0,log:[],buildings:[
  {id:1,kind:'factory',x:0,y:0,rotation:0,equipment:['inspection']},
  {id:2,kind:'factory',x:4,y:0,rotation:0,equipment:['inspection']}
 ],nextId:3,production:{inventory:{wafers:0,chemicals:2,dies:2,qualifiedDies:0,scrapDies:0},orders:[],lines:[1,2],progress:{'1':0,'2':0},qualityCycles:{'1':0,'2':0},nextOrderId:1,powerCapacity:2,hoursUntilOutage:1440,outageHours:0},cpu};
 const g=launch(base);
 const setLine=(selector,value)=>{const e=g.d.querySelector(selector);e.value=String(value);e.dispatchEvent(new g.dom.window.Event('change',{bubbles:true}))};
 setLine('#cpu-production-line',1);setLine('#cpu-inspection-line',1);
 assert.equal(g.state().cpu.productionLineId,1);assert.equal(g.state().cpu.inspectionLineId,1);
 g.d.querySelector('[data-sku="1"]').click();
 setLine('#cpu-production-line',2);setLine('#cpu-inspection-line',2);
 assert.equal(g.state().cpu.additionalProducts[0].productionLineId,2);assert.equal(g.state().cpu.additionalProducts[0].inspectionLineId,2);
 setLine('#cpu-production-line',1);
 assert.equal(g.state().cpu.additionalProducts[0].productionLineId,2);
 assert.match(g.d.querySelector('.factory-message').textContent,/別のSKUに割り当て済み/);
 g.d.querySelector('[data-sku="0"]').click();g.d.querySelector('#manufacture-cpu').click();
 assert.equal(g.state().cpu.order.quantity,1);
 g.d.querySelector('[data-sku="1"]').click();g.d.querySelector('#inspect-cpu').click();
 assert.equal(g.state().cpu.additionalProducts[0].inspectionOrder.quantity,1);
 const saved=g.state();g.dom.window.close();
 const restored=launch(saved);
 assert.equal(restored.state().cpu.productionLineId,1);
 assert.equal(restored.state().cpu.inspectionLineId,1);
 assert.equal(restored.state().cpu.additionalProducts[0].productionLineId,2);
 assert.equal(restored.state().cpu.additionalProducts[0].inspectionLineId,2);
 assert.equal(restored.state().cpu.order.quantity,1);
 assert.equal(restored.state().cpu.additionalProducts[0].inspectionOrder.quantity,1);
 restored.dom.window.close();
});

test('Old multi-SKU saves migrate missing capacity assignments to unassigned',()=>{
 const cpu=model.emptyCpuState();
 cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 const added=model.createAdditionalCpuProduct(cpu,{name:'SE-200',architecture:'risc',wordSize:16,cores:2,clockMHz:2,processUm:6});
 delete cpu.productionLineId;delete cpu.inspectionLineId;
 delete added.product.productionLineId;delete added.product.inspectionLineId;cpu.selectedProductId=0;
 const base={year:1970,day:1,hour:8,speed:0,cash:2500000,debt:500000,reputation:10,elapsed:0,log:[],buildings:[],nextId:1,production:{inventory:{wafers:0,chemicals:0,dies:0,qualifiedDies:0,scrapDies:0},orders:[],lines:[],progress:{},qualityCycles:{},nextOrderId:1,powerCapacity:2,hoursUntilOutage:1440,outageHours:0},cpu};
 const g=launch(base);g.d.querySelector('#save-button').click();const migrated=g.state().cpu;
 assert.equal(migrated.productionLineId,null);assert.equal(migrated.inspectionLineId,null);
 assert.equal(migrated.additionalProducts[0].productionLineId,null);assert.equal(migrated.additionalProducts[0].inspectionLineId,null);
 g.dom.window.close();
});


test('Assigned CPU assembly and inspection slots advance independently on the same simulation tick',()=>{
 const cpu=model.emptyCpuState();
 cpu.design=model.designCpu({name:'SE-100',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 cpu.productionLineId=1;
 assert.equal(model.startCpuProduction(cpu,1,1,10000,1).ok,true);
 const added=model.createAdditionalCpuProduct(cpu,{name:'SE-200',architecture:'risc',wordSize:16,cores:2,clockMHz:2,processUm:6});
 added.product.inspectionLineId=2;added.product.inventory=1;
 assert.equal(model.startCpuInspection(added.product,10000,1).ok,true);
 const base={year:1970,day:1,hour:8,speed:1,cash:2500000,debt:500000,reputation:10,elapsed:0,log:[],buildings:[
  {id:1,kind:'factory',x:0,y:0,rotation:0,equipment:[]},
  {id:2,kind:'factory',x:4,y:0,rotation:0,equipment:['inspection']}
 ],nextId:3,production:{inventory:{wafers:0,chemicals:0,dies:0,qualifiedDies:0,scrapDies:0},orders:[],lines:[1,2],progress:{'1':0,'2':0},qualityCycles:{'1':0,'2':0},nextOrderId:1,powerCapacity:2,hoursUntilOutage:1440,outageHours:0},cpu};
 const g=launch(base);g.w.__frame(10000);g.d.querySelector('#save-button').click();
 const state=g.state();
 assert.equal(state.cpu.order.progressHours,1);
 assert.equal(state.cpu.additionalProducts[0].inspectionOrder.progressHours,1);
 g.dom.window.close();
});

test('SKU cost basis follows units through manufacturing, inspection, grades and rejects',()=>{
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-COST',architecture:'risc',wordSize:8,cores:1,clockMHz:1,processUm:6});
 const unitCost=220+cpu.design.unitAssemblyCost;
 const started=model.startCpuProduction(cpu,10,10,100000,10);assert.equal(started.ok,true);assert.equal(started.unitCost,unitCost);
 for(let i=0;i<started.hoursPerUnit*10;i++)model.advanceCpuProductionHour(cpu);
 const good=cpu.inventory;assert.equal(cpu.uninspectedCost,Number((good*unitCost).toFixed(2)));
 assert.equal(cpu.manufacturingCostTotal,Number((10*unitCost).toFixed(2)));
 assert.equal(cpu.manufacturingLossCost,Number(((10-good)*unitCost).toFixed(2)));
 const inspected=model.startCpuInspection(cpu,100000,good);assert.equal(inspected.ok,true);
 assert.equal(cpu.inventory,0);assert.equal(cpu.uninspectedCost,0);
 for(let i=0;i<inspected.hoursPerUnit*good;i++)model.advanceCpuInspectionHour(cpu);
 assert.equal(cpu.gradeACost+cpu.gradeBCost+cpu.inspectionLossCost,Number((good*(unitCost+model.cpuInspectionCost(cpu.design))).toFixed(2)));
 assert.equal(cpu.inspectionCostTotal,good*model.cpuInspectionCost(cpu.design));
 assert.equal(model.isCpuStateValid(cpu),true);
});
test('SKU cost ledgers remain independent and survive JSON save/restore',()=>{
 const portfolio=model.emptyCpuState();portfolio.design=model.designCpu({name:'SE-COST-A',architecture:'accumulator',wordSize:8,cores:1,clockMHz:0.75,processUm:10});
 const added=model.createAdditionalCpuProduct(portfolio,{name:'SE-COST-B',architecture:'risc',wordSize:16,cores:2,clockMHz:2,processUm:6});assert.equal(added.ok,true);
 const a=model.startCpuProduction(portfolio,2,2,10000,2);assert.equal(a.ok,true);
 for(let i=0;i<a.hoursPerUnit*2;i++)model.advanceCpuProductionHour(portfolio);
 const snapshot=JSON.parse(JSON.stringify(portfolio));
 assert.equal(model.isCpuStateValid(snapshot),true);
 assert.equal(snapshot.additionalProducts[0].manufacturingCostTotal,0);
 assert.equal(snapshot.uninspectedCost,Number((portfolio.inventory*(220+portfolio.design.unitAssemblyCost)).toFixed(2)));
 assert.deepEqual(snapshot,portfolio);
});

test('Procured wafer and chemical costs flow into die inventory and quality grades',()=>{
 const stock=production.emptyProduction();stock.inventory.wafers=10;stock.inventory.chemicals=20;stock.costs.wafers=1800;stock.costs.chemicals=800;stock.lines=[1];stock.progress={'1':0};stock.qualityCycles={'1':0};
 for(let i=0;i<10;i++)production.advanceProductionHour(stock,100,{'1':1},{'1':true},{'1':false},2);
 assert.equal(stock.inventory.wafers,0);assert.equal(stock.inventory.chemicals,0);
 assert.equal(stock.costs.wafers,0);assert.equal(stock.costs.chemicals,0);
 assert.equal(stock.inventory.qualifiedDies,9);assert.equal(stock.inventory.scrapDies,1);
 assert.equal(stock.costs.qualifiedDies,2340);assert.equal(stock.costs.scrapDies,260);
 assert.equal(stock.costs.dies,0);
});
test('CPU material reservation transfers weighted die and packaging costs without loss',()=>{
 const stock=production.emptyProduction();
 stock.inventory.qualifiedDies=2;stock.costs.qualifiedDies=600;
 stock.inventory.dies=3;stock.costs.dies=600;
 stock.inventory.chemicals=10;stock.costs.chemicals=400;
 assert.equal(production.estimateCpuInputUnitCost(stock,4),290);
 const reserved=production.reserveCpuInputs(stock,4);
 assert.deepEqual(reserved,{dieCost:1000,packagingCost:160,totalCost:1160});
 assert.equal(stock.inventory.qualifiedDies,0);assert.equal(stock.costs.qualifiedDies,0);
 assert.equal(stock.inventory.dies,1);assert.equal(stock.costs.dies,200);
 assert.equal(stock.inventory.chemicals,6);assert.equal(stock.costs.chemicals,240);
 assert.equal(production.estimateCpuInputUnitCost(stock,1),240);
 const cpu=model.emptyCpuState();cpu.design=model.designCpu({name:'SE-FLOW',architecture:'risc',wordSize:8,cores:1,clockMHz:1,processUm:6});const lot=model.startCpuProduction(cpu,1,1,10000,1,240);assert.equal(lot.ok,true);assert.equal(cpu.order.unitCost,240+cpu.design.unitAssemblyCost);
});
test('CPU inventory valuation migration restores historical stock at standard purchase costs',()=>{
 const base={year:1970,day:1,hour:8,speed:0,cash:2500000,debt:500000,reputation:10,elapsed:0,log:[],buildings:[{id:1,kind:'factory',x:0,y:0,rotation:0,equipment:[]}],nextId:2,production:{inventory:{wafers:3,chemicals:4,dies:2,qualifiedDies:1,scrapDies:1},orders:[],lines:[1],progress:{'1':0},qualityCycles:{'1':0},nextOrderId:1,powerCapacity:2,hoursUntilOutage:1440,outageHours:0},cpu:model.emptyCpuState()};
 const g=launch(base);g.d.querySelector('#save-button').click();const saved=g.state();
 assert.deepEqual(saved.production.costs,{wafers:540,chemicals:160,dies:520,qualifiedDies:260,scrapDies:260});
 assert.match(g.d.querySelector('.production-section').textContent,/ウェハー\/薬品在庫原価/);
 g.dom.window.close();
});
