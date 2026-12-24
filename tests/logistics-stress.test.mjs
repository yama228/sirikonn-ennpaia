import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const source=fs.readFileSync('src/production.ts','utf8');
const js=ts.transpile(source,{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022});
const model=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));

function initial(){
  const p=model.emptyProduction();
  p.lines=[1,2]; p.progress={'1':0,'2':0}; p.qualityCycles={'1':0,'2':0}; p.powerCapacity=4;
  return p;
}
function runHours(p,start,end){
  let accepted=0,arrived=0;
  for(let h=start;h<end;h++){
    if(h%400===0){
      for(const [material,quantity] of [['wafers',100],['chemicals',200]]){
        const result=model.placeOrder(p,material,quantity,10_000_000,2200);
        assert.equal(result.ok,true,'order rejected at hour '+h+': '+material); accepted++;
      }
    }
    const result=model.advanceProductionHour(p,2200,{'1':8,'2':8},{'1':false,'2':true},{'1':false,'2':false},4);
    arrived+=result.arrived.length;
    const inventory=Object.values(p.inventory);
    assert.ok(inventory.every(n=>Number.isInteger(n)&&n>=0),'invalid inventory at hour '+h);
    const occupied=inventory.reduce((a,b)=>a+b,0),reserved=p.orders.reduce((a,o)=>a+o.quantity,0);
    assert.ok(occupied+reserved<=2200,'warehouse over-reserved at hour '+h+': '+occupied+'+'+reserved);
    assert.ok(p.orders.every(o=>o.hoursLeft>=0),'negative ETA at hour '+h);
    assert.equal(new Set(p.orders.map(o=>o.id)).size,p.orders.length);
  }
  return {accepted,arrived};
}

test('180-day logistics stress run preserves inventory, reservations, outages and save/load determinism',()=>{
  const hours=180*24,mid=90*24,uninterrupted=initial();
  const first=runHours(uninterrupted,0,mid);
  const resumed=JSON.parse(JSON.stringify(uninterrupted));
  const second=runHours(resumed,mid,hours);
  const whole=initial(),all=runHours(whole,0,hours);
  assert.deepEqual(resumed,whole,'save/load at day 90 must match uninterrupted simulation');
  assert.equal(first.accepted+second.accepted,all.accepted);
  assert.equal(first.arrived+second.arrived,all.arrived);
  assert.equal(all.accepted,22);
  assert.equal(all.arrived,all.accepted,'every accepted shipment must eventually arrive');
  assert.ok(whole.inventory.qualifiedDies>0);
  assert.ok(whole.inventory.scrapDies>0);
  assert.equal(whole.outageHours,0);
  assert.ok(whole.hoursUntilOutage>=1&&whole.hoursUntilOutage<=1440);
});
