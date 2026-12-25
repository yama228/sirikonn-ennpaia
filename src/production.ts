export type Material = 'wafers' | 'chemicals';
export interface SupplyOrder { id:number; material:Material; quantity:number; hoursLeft:number; cost:number; delayHours:number }
export interface ProductionState {
 inventory:{wafers:number;chemicals:number;dies:number;qualifiedDies:number;scrapDies:number}; costs:{wafers:number;chemicals:number;dies:number;qualifiedDies:number;scrapDies:number};
 orders:SupplyOrder[]; lines:number[]; progress:Record<string,number>; qualityCycles:Record<string,number>; nextOrderId:number; powerCapacity:number; hoursUntilOutage:number; outageHours:number;
}
export const MATERIALS:Record<Material,{name:string;unitCost:number;label:string}>={
 wafers:{name:'シリコンウェハー',unitCost:180,label:'枚'},
 chemicals:{name:'製造用薬品',unitCost:40,label:'単位'}
};
export const LINE_COST=75_000, LINE_POWER_PER_HOUR=15, INSPECTION_POWER_PER_HOUR=5, LINE_CYCLE_HOURS=8, WORKBENCH_CYCLE_HOURS=6, DEFECT_INTERVAL=10;
export const DEFAULT_POWER_CAPACITY=2, OUTAGE_INTERVAL_HOURS=1440, OUTAGE_DURATION_HOURS=4, LINE_POWER_LOAD=1, WORKBENCH_POWER_LOAD=0.25, INSPECTION_POWER_LOAD=0.5;
export const emptyProduction=():ProductionState=>({inventory:{wafers:0,chemicals:0,dies:0,qualifiedDies:0,scrapDies:0},costs:{wafers:0,chemicals:0,dies:0,qualifiedDies:0,scrapDies:0},orders:[],lines:[],progress:{},qualityCycles:{},nextOrderId:1,powerCapacity:DEFAULT_POWER_CAPACITY,hoursUntilOutage:OUTAGE_INTERVAL_HOURS,outageHours:0});
export function isProductionValid(p:unknown, factoryIds:Set<number>):p is ProductionState {
 if(!p||typeof p!=='object')return false;const x=p as ProductionState;
 if(!x.costs||![x.costs.wafers,x.costs.chemicals,x.costs.dies,x.costs.qualifiedDies,x.costs.scrapDies].every(n=>Number.isFinite(n)&&n>=0)||!x.inventory||![x.inventory.wafers,x.inventory.chemicals,x.inventory.dies,x.inventory.qualifiedDies,x.inventory.scrapDies].every(n=>Number.isInteger(n)&&n>=0)||!Array.isArray(x.orders)||!Array.isArray(x.lines)||!x.lines.every(id=>Number.isInteger(id)&&factoryIds.has(id))||new Set(x.lines).size!==x.lines.length||!x.progress||typeof x.progress!=='object'||!x.qualityCycles||typeof x.qualityCycles!=='object'||!Number.isInteger(x.nextOrderId)||x.nextOrderId<1||!Number.isFinite(x.powerCapacity)||x.powerCapacity<0||x.powerCapacity>100||!Number.isInteger(x.hoursUntilOutage)||x.hoursUntilOutage<1||x.hoursUntilOutage>OUTAGE_INTERVAL_HOURS||!Number.isInteger(x.outageHours)||x.outageHours<0||x.outageHours>=OUTAGE_DURATION_HOURS)return false;
 const orderIds=new Set<number>();
 if(!x.orders.every(o=>{if(!o||!Number.isInteger(o.id)||o.id<=0||orderIds.has(o.id)||(o.material!=='wafers'&&o.material!=='chemicals')||!Number.isInteger(o.quantity)||o.quantity<=0||!Number.isInteger(o.hoursLeft)||o.hoursLeft<0||![0,24].includes(o.delayHours)||!Number.isFinite(o.cost)||o.cost!==MATERIALS[o.material].unitCost*o.quantity)return false;orderIds.add(o.id);return true}))return false;
 const progressKeys=Object.keys(x.progress),qualityKeys=Object.keys(x.qualityCycles);
 return qualityKeys.length===x.lines.length&&x.lines.every(id=>Object.hasOwn(x.qualityCycles,String(id))&&Number.isInteger(x.qualityCycles[String(id)])&&x.qualityCycles[String(id)]>=0&&x.qualityCycles[String(id)]<DEFECT_INTERVAL)&&x.nextOrderId>Math.max(0,...orderIds)&&progressKeys.length===x.lines.length&&x.lines.every(id=>Object.hasOwn(x.progress,String(id))&&Number.isInteger(x.progress[String(id)])&&x.progress[String(id)]>=0&&x.progress[String(id)]<=LINE_CYCLE_HOURS);
}
export function placeOrder(p:ProductionState,material:Material,quantity:number,cash:number,capacity:number){
 const cost=MATERIALS[material].unitCost*quantity;
 const occupied=p.inventory.wafers+p.inventory.chemicals+p.inventory.dies+p.inventory.qualifiedDies+p.inventory.scrapDies+p.orders.reduce((n,o)=>n+o.quantity,0);
 if(!Number.isInteger(quantity)||quantity<=0)return {ok:false as const,reason:'数量が不正です。'};
 if(cash<cost)return {ok:false as const,reason:'資金不足です。'};
 if(occupied+quantity>capacity)return {ok:false as const,reason:'保管容量が不足しています。'};
 const id=p.nextOrderId++,delayHours=id%3===0?24:0;p.orders.push({id,material,quantity,hoursLeft:72+delayHours,cost,delayHours});return {ok:true as const,cost,delayHours};
}
export interface MaterialCoverage { hours:number|null; blockedOrders:number; ratePerHour:number }
export function estimateMaterialCoverage(p:ProductionState,lineCycles:Record<string,number>={},horizon=720):Record<Material,MaterialCoverage>{
 const lineCount=p.lines.reduce((n,id)=>n+1/Math.max(1,Math.floor(lineCycles[String(id)]??LINE_CYCLE_HOURS)),0);
 const result={} as Record<Material,MaterialCoverage>;
 for(const material of ['wafers','chemicals'] as Material[]){
  const rate=lineCount*(material==='wafers'?1:2),blockedOrders=p.orders.filter(o=>o.material===material&&o.hoursLeft===0).length;
  if(rate===0){result[material]={hours:null,blockedOrders,ratePerHour:0};continue}
  let stock=p.inventory[material],shortage:number|null=null;
  const arrivals=p.orders.filter(o=>o.material===material&&o.hoursLeft>0);
  for(let hour=1;hour<=horizon;hour++){
   for(const order of arrivals)if(order.hoursLeft===hour)stock+=order.quantity;
   if(stock+1e-9<rate){shortage=hour-1;break}
   stock-=rate;
  }
  result[material]={hours:shortage,blockedOrders,ratePerHour:rate};
 }
 return result;
}
export function advanceProductionHour(p:ProductionState,capacity:number,lineCycles:Record<string,number>={},lineInspection:Record<string,boolean>={},lineWorkbench:Record<string,boolean>={},powerCapacity=p.powerCapacity){
 let outageActive=false,outageStarted=false,outageEnded=false;if(p.outageHours>0){outageActive=true;p.outageHours--;if(p.outageHours===0)outageEnded=true}else{p.hoursUntilOutage--;if(p.hoursUntilOutage<=0){outageActive=true;outageStarted=true;p.outageHours=OUTAGE_DURATION_HOURS-1;p.hoursUntilOutage=OUTAGE_INTERVAL_HOURS}}
 const arrived:SupplyOrder[]=[];let capacityBlocked=false;for(const o of [...p.orders]){if(o.hoursLeft>0)o.hoursLeft--;const occupied=p.inventory.wafers+p.inventory.chemicals+p.inventory.dies+p.inventory.qualifiedDies+p.inventory.scrapDies;if(o.hoursLeft<=0){if(capacityBlocked||occupied+o.quantity>capacity){capacityBlocked=true;o.hoursLeft=0}else{p.inventory[o.material]+=o.quantity;p.costs[o.material]=Number((p.costs[o.material]+o.cost).toFixed(2));p.orders=p.orders.filter(x=>x.id!==o.id);arrived.push(o)}}}
 let electricity=0,produced=0,qualified=0,rejected=0,powerDemand=0;const poweredLines:number[]=[],unpoweredLines:number[]=[];
 for(const id of p.lines){const key=String(id),inspecting=!!lineInspection[key],bench=!!lineWorkbench[key],load=LINE_POWER_LOAD+(bench?WORKBENCH_POWER_LOAD:0)+(inspecting?INSPECTION_POWER_LOAD:0);powerDemand+=load;const allocated=poweredLines.reduce((n,poweredId)=>n+LINE_POWER_LOAD+(lineWorkbench[String(poweredId)]?WORKBENCH_POWER_LOAD:0)+(lineInspection[String(poweredId)]?INSPECTION_POWER_LOAD:0),0);if(!outageActive&&allocated+load<=powerCapacity+1e-9)poweredLines.push(id);else unpoweredLines.push(id)}
 for(const id of poweredLines){const key=String(id),inspecting=!!lineInspection[key];electricity+=LINE_POWER_PER_HOUR+(inspecting?INSPECTION_POWER_PER_HOUR:0);const cycle=Math.max(1,Math.min(LINE_CYCLE_HOURS,Math.floor(lineCycles[key]??LINE_CYCLE_HOURS))),next=(p.progress[key]??0)+1;if(next>=cycle&&p.inventory.wafers>=1&&p.inventory.chemicals>=2&&(p.inventory.wafers+p.inventory.chemicals+p.inventory.dies+p.inventory.qualifiedDies+p.inventory.scrapDies)<capacity){const waferUnitCost=p.costs.wafers/p.inventory.wafers,chemicalUnitCost=p.costs.chemicals/p.inventory.chemicals;const dieCost=waferUnitCost+2*chemicalUnitCost;p.inventory.wafers--;p.costs.wafers=Number(Math.max(0,p.inventory.wafers===0?0:p.costs.wafers-waferUnitCost).toFixed(2));p.inventory.chemicals-=2;p.costs.chemicals=Number(Math.max(0,p.inventory.chemicals===0?0:p.costs.chemicals-2*chemicalUnitCost).toFixed(2));produced++;if(inspecting){const q=(p.qualityCycles[key]??0)+1;if(q>=DEFECT_INTERVAL){p.inventory.scrapDies++;p.costs.scrapDies=Number((p.costs.scrapDies+dieCost).toFixed(2));rejected++}else{p.inventory.qualifiedDies++;p.costs.qualifiedDies=Number((p.costs.qualifiedDies+dieCost).toFixed(2));qualified++}p.qualityCycles[key]=q%DEFECT_INTERVAL}else{p.inventory.dies++;p.costs.dies=Number((p.costs.dies+dieCost).toFixed(2))}p.progress[key]=0}else p.progress[key]=Math.min(next,cycle)}
 return {arrived,electricity,produced,qualified,rejected,powerDemand,poweredLines,unpoweredLines,outageActive,outageStarted,outageEnded};
}

export function estimateCpuInputUnitCost(p:ProductionState,count:number):number {
 let remaining=count,dieCost=0;
 const takeQualified=Math.min(remaining,p.inventory.qualifiedDies);
 if(takeQualified>0){dieCost+=p.costs.qualifiedDies/p.inventory.qualifiedDies*takeQualified;remaining-=takeQualified}
 const takeRaw=Math.min(remaining,p.inventory.dies);
 if(takeRaw>0){dieCost+=p.costs.dies/p.inventory.dies*takeRaw;remaining-=takeRaw}
 if(remaining>0||p.inventory.chemicals<count)return Number.POSITIVE_INFINITY;
 return Number((dieCost/count+p.costs.chemicals/p.inventory.chemicals).toFixed(2));
}
export function reserveCpuInputs(p:ProductionState,count:number) {
 if(!Number.isInteger(count)||count<1||p.inventory.qualifiedDies+p.inventory.dies<count||p.inventory.chemicals<count)throw new Error('CPU input reservation exceeds available inventory');
 let remaining=count,dieCost=0;
 const takeQualified=Math.min(remaining,p.inventory.qualifiedDies);
 if(takeQualified>0){const unit=p.costs.qualifiedDies/p.inventory.qualifiedDies;dieCost+=unit*takeQualified;p.inventory.qualifiedDies-=takeQualified;p.costs.qualifiedDies=Number(Math.max(0,p.inventory.qualifiedDies===0?0:p.costs.qualifiedDies-unit*takeQualified).toFixed(2));remaining-=takeQualified}
 const takeRaw=Math.min(remaining,p.inventory.dies);
 if(takeRaw>0){const unit=p.costs.dies/p.inventory.dies;dieCost+=unit*takeRaw;p.inventory.dies-=takeRaw;p.costs.dies=Number(Math.max(0,p.inventory.dies===0?0:p.costs.dies-unit*takeRaw).toFixed(2));remaining-=takeRaw}
 if(remaining>0||p.inventory.chemicals<count)throw new Error('CPU input reservation exceeds available inventory');
 const packagingUnit=p.costs.chemicals/p.inventory.chemicals;
 p.inventory.chemicals-=count;p.costs.chemicals=Number(Math.max(0,p.inventory.chemicals===0?0:p.costs.chemicals-packagingUnit*count).toFixed(2));
 return {dieCost:Number(dieCost.toFixed(2)),packagingCost:Number((packagingUnit*count).toFixed(2)),totalCost:Number((dieCost+packagingUnit*count).toFixed(2))};
}
