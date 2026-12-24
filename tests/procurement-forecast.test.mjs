import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=fs.readFileSync('src/production.ts','utf8');
const js=ts.transpile(source,{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022});
const model=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
function state(){const p=model.emptyProduction();p.lines=[1];p.progress={'1':0};p.qualityCycles={'1':0};return p;}
test('Coverage estimate uses the active line cycle and material recipe',()=>{
 const p=state();p.inventory.wafers=10;p.inventory.chemicals=20;
 const c=model.estimateMaterialCoverage(p,{'1':8});
 assert.equal(c.wafers.hours,80);assert.equal(c.chemicals.hours,80);
 assert.equal(c.wafers.ratePerHour,0.125);assert.equal(c.chemicals.ratePerHour,0.25);
});
test('Coverage estimate credits inbound shipments at their ETA',()=>{
 const p=state();p.inventory.wafers=10;p.orders.push({id:1,material:'wafers',quantity:10,hoursLeft:72,cost:1800,delayHours:0});
 const c=model.estimateMaterialCoverage(p,{'1':8});
 assert.equal(c.wafers.hours,160);
});
test('Capacity-blocked inbound orders are flagged but not treated as imminent supply',()=>{
 const p=state();p.orders.push({id:1,material:'chemicals',quantity:200,hoursLeft:0,cost:8000,delayHours:0});
 const c=model.estimateMaterialCoverage(p,{'1':8});
 assert.equal(c.chemicals.hours,0);assert.equal(c.chemicals.blockedOrders,1);
});
test('Workbench-equipped line uses its faster six-hour cycle in the estimate',()=>{
 const p=state();p.inventory.wafers=12;p.inventory.chemicals=24;
 const c=model.estimateMaterialCoverage(p,{'1':6});
 assert.equal(c.wafers.hours,72);assert.equal(c.chemicals.hours,72);
});
