export type CpuArchitecture = 'accumulator' | 'cisc' | 'risc';
export type CpuWordSize = 4 | 8 | 16;
export type CpuProcess = 10 | 6 | 3;

export interface CpuDesignInput {
  name: string;
  architecture: CpuArchitecture;
  wordSize: CpuWordSize;
  cores: number;
  clockMHz: number;
  processUm: CpuProcess;
}

export interface CpuDesign extends CpuDesignInput {
  transistors: number;
  dieAreaMm2: number;
  performance: number;
  yieldRate: number;
  unitAssemblyCost: number;
}

export interface CpuProductionOrder {
  quantity: number;
  completed: number;
  progressHours: number;
  hoursPerUnit: number;
  unitCost: number;
}

export interface CpuInspectionOrder { quantity: number; completed: number; progressHours: number; hoursPerUnit: number; reservedUnitCost: number; inspectionUnitCost: number; }

export interface CpuProductState {
  id: number;
  productionLineId: number | null;
  inspectionLineId: number | null;
  design: CpuDesign | null;
  order: CpuProductionOrder | null;
  inspectionOrder: CpuInspectionOrder | null;
  gradeA: number;
  gradeB: number;
  inspectionRejected: number;
  inspectionTested: number;
  inventory: number;
  producedTotal: number;
  scrappedTotal: number;
  yieldRemainder: number;
  uninspectedCost: number; gradeACost: number; gradeBCost: number;
  manufacturingLossCost: number; inspectionLossCost: number;
  manufacturingCostTotal: number; inspectionCostTotal: number;
}

export interface CpuState extends Omit<CpuProductState, 'id'> {
  additionalProducts: CpuProductState[];
  selectedProductId: number;
  nextProductId: number;
}

export const emptyCpuProductState = (id: number): CpuProductState => ({
  id, productionLineId: null, inspectionLineId: null, design: null, order: null, inspectionOrder: null, gradeA: 0, gradeB: 0, inspectionRejected: 0, inspectionTested: 0, inventory: 0, producedTotal: 0, scrappedTotal: 0, yieldRemainder: 0, uninspectedCost: 0, gradeACost: 0, gradeBCost: 0, manufacturingLossCost: 0, inspectionLossCost: 0, manufacturingCostTotal: 0, inspectionCostTotal: 0,
});

export const emptyCpuState = (): CpuState => ({
  productionLineId: null,
  inspectionLineId: null,
  design: null,
  order: null,
  inspectionOrder: null,
  gradeA: 0,
  gradeB: 0,
  inspectionRejected: 0,
  inspectionTested: 0,
  inventory: 0,
  producedTotal: 0,
  scrappedTotal: 0,
  yieldRemainder: 0,
  uninspectedCost: 0, gradeACost: 0, gradeBCost: 0, manufacturingLossCost: 0, inspectionLossCost: 0, manufacturingCostTotal: 0, inspectionCostTotal: 0,
  additionalProducts: [],
  selectedProductId: 0,
  nextProductId: 1,
});

export function getActiveCpuProduct(cpu: CpuState): CpuProductState {
  if (cpu.selectedProductId === 0) return cpu as unknown as CpuProductState;
  const product = cpu.additionalProducts.find(p => p.id === cpu.selectedProductId);
  if (!product) return { id: 0, ...cpu };
  return product;
}

export function storeActiveCpuProduct(cpu: CpuState, product: CpuProductState): void {
  if (product.id === 0) { const { id, additionalProducts, selectedProductId, nextProductId, ...legacy } = product as CpuProductState & Partial<CpuState>; Object.assign(cpu, legacy); return; }
  const index = cpu.additionalProducts.findIndex(p => p.id === product.id);
  if (index >= 0) cpu.additionalProducts[index] = product;
}

export function createAdditionalCpuProduct(cpu: CpuState, input: CpuDesignInput) {
  const design = designCpu(input);
  if (cpu.additionalProducts.length >= 99) return { ok: false as const, reason: '製品登録数の上限（100 SKU）に達しています。' };
  if (cpu.design?.name.toLocaleLowerCase() === design.name.toLocaleLowerCase() || cpu.additionalProducts.some(p => p.design?.name.toLocaleLowerCase() === design.name.toLocaleLowerCase())) return { ok: false as const, reason: '同じ製品名のSKUが既に存在します。' };
  const product = emptyCpuProductState(cpu.nextProductId++); product.design = design; cpu.additionalProducts.push(product); cpu.selectedProductId = product.id;
  return { ok: true as const, product };
}

const archFactor: Record<CpuArchitecture, number> = {
  accumulator: 1,
  cisc: 1.28,
  risc: 0.92,
};
const density: Record<CpuProcess, number> = { 10: 250, 6: 700, 3: 2500 };
const processPenalty: Record<CpuProcess, number> = { 10: 0.055, 6: 0.035, 3: 0.02 };

export function designCpu(input: CpuDesignInput): CpuDesign {
  if (!input.name.trim() || input.name.length > 32) {
    throw new Error('CPU名は1〜32文字で入力してください。');
  }
  if (
    !['accumulator', 'cisc', 'risc'].includes(input.architecture) ||
    ![4, 8, 16].includes(input.wordSize) ||
    ![1, 2, 4].includes(input.cores) ||
    !Number.isFinite(input.clockMHz) ||
    input.clockMHz < 0.25 ||
    input.clockMHz > 10 ||
    ![10, 6, 3].includes(input.processUm)
  ) {
    throw new Error('CPU仕様に不正な値があります。');
  }

  const transistors = Math.round(
    1800 *
      (input.wordSize / 8) *
      input.cores *
      Math.pow(input.clockMHz / 0.75, 0.35) *
      archFactor[input.architecture],
  );
  const dieAreaMm2 = Number((2.5 + transistors / density[input.processUm]).toFixed(2));
  const performance = Number(
    (
      input.clockMHz *
      input.cores *
      (input.wordSize / 8) *
      (input.architecture === 'risc' ? 1.15 : input.architecture === 'cisc' ? 1.05 : 0.8)
    ).toFixed(2),
  );
  const yieldRate = Number(
    Math.max(0.45, Math.min(0.99, 0.99 - processPenalty[input.processUm] - dieAreaMm2 * 0.003)).toFixed(4),
  );
  const unitAssemblyCost = Math.ceil(20 + dieAreaMm2 * 2 + transistors / 1000);

  return {
    ...input,
    name: input.name.trim(),
    transistors,
    dieAreaMm2,
    performance,
    yieldRate,
    unitAssemblyCost,
  };
}

function isCpuProductValid(value: unknown): value is CpuProductState {
  if (!value || typeof value !== 'object') return false;
  const x = value as CpuProductState;
  if ((x.productionLineId !== null && (!Number.isInteger(x.productionLineId) || x.productionLineId < 1)) || (x.inspectionLineId !== null && (!Number.isInteger(x.inspectionLineId) || x.inspectionLineId < 1))) return false;
  if (x.order !== null && x.inspectionOrder !== null) return false;
  if (x.inspectionOrder !== null && (!x.inspectionOrder || !Number.isInteger(x.inspectionOrder.quantity) || x.inspectionOrder.quantity < 1 || x.inspectionOrder.quantity > 1000 || !Number.isInteger(x.inspectionOrder.completed) || x.inspectionOrder.completed < 0 || x.inspectionOrder.completed >= x.inspectionOrder.quantity || !Number.isInteger(x.inspectionOrder.progressHours) || x.inspectionOrder.progressHours < 0 || !Number.isInteger(x.inspectionOrder.hoursPerUnit) || x.inspectionOrder.hoursPerUnit < 1 || x.inspectionOrder.hoursPerUnit > 8 || x.inspectionOrder.progressHours >= x.inspectionOrder.hoursPerUnit || !Number.isFinite(x.inspectionOrder.reservedUnitCost) || x.inspectionOrder.reservedUnitCost < 0 || !Number.isFinite(x.inspectionOrder.inspectionUnitCost) || x.inspectionOrder.inspectionUnitCost < 0)) return false;
  if (![x.gradeA, x.gradeB, x.inspectionRejected, x.inspectionTested].every(v => Number.isInteger(v) && v >= 0) || x.gradeA + x.gradeB + x.inspectionRejected !== x.inspectionTested) return false;
  if (x.order !== null && (!x.order || !Number.isInteger(x.order.quantity) || x.order.quantity < 1 || x.order.quantity > 1000 || !Number.isInteger(x.order.completed) || x.order.completed < 0 || x.order.completed >= x.order.quantity || !Number.isInteger(x.order.progressHours) || x.order.progressHours < 0 || !Number.isInteger(x.order.hoursPerUnit) || x.order.hoursPerUnit < 1 || x.order.hoursPerUnit > 24 || x.order.progressHours >= x.order.hoursPerUnit || !Number.isFinite(x.order.unitCost) || x.order.unitCost < 0)) return false;
  if (
    !Number.isInteger(x.inventory) ||
    x.inventory < 0 ||
    !Number.isInteger(x.producedTotal) ||
    x.producedTotal < 0 ||
    !Number.isInteger(x.scrappedTotal) ||
    x.scrappedTotal < 0 ||
    !Number.isFinite(x.yieldRemainder) ||
    x.yieldRemainder < 0 ||
    x.yieldRemainder >= 1 ||
    ![x.uninspectedCost, x.gradeACost, x.gradeBCost, x.manufacturingLossCost, x.inspectionLossCost, x.manufacturingCostTotal, x.inspectionCostTotal].every(v => Number.isFinite(v) && v >= 0)
  ) {
    return false;
  }
  if (x.design === null) return x.order === null && x.inspectionOrder === null && x.inventory === 0 && x.inspectionTested === 0;
  try {
    const d = designCpu(x.design);
    return (
      d.name === x.design.name &&
      d.transistors === x.design.transistors &&
      d.dieAreaMm2 === x.design.dieAreaMm2 &&
      d.performance === x.design.performance &&
      d.yieldRate === x.design.yieldRate &&
      d.unitAssemblyCost === x.design.unitAssemblyCost
    );
  } catch {
    return false;
  }
}

export function isCpuStateValid(value: unknown): value is CpuState {
  if (!value || typeof value !== 'object') return false;
  const x = value as CpuState;
  if (!Array.isArray(x.additionalProducts) || x.additionalProducts.length > 99 || !Number.isInteger(x.selectedProductId) || x.selectedProductId < 0 || !Number.isInteger(x.nextProductId) || x.nextProductId < 1) return false;
  if (!isCpuProductValid({ id: 0, productionLineId: x.productionLineId, inspectionLineId: x.inspectionLineId, design: x.design, order: x.order, inspectionOrder: x.inspectionOrder, gradeA: x.gradeA, gradeB: x.gradeB, inspectionRejected: x.inspectionRejected, inspectionTested: x.inspectionTested, inventory: x.inventory, producedTotal: x.producedTotal, scrappedTotal: x.scrappedTotal, yieldRemainder: x.yieldRemainder, uninspectedCost: x.uninspectedCost, gradeACost: x.gradeACost, gradeBCost: x.gradeBCost, manufacturingLossCost: x.manufacturingLossCost, inspectionLossCost: x.inspectionLossCost, manufacturingCostTotal: x.manufacturingCostTotal, inspectionCostTotal: x.inspectionCostTotal })) return false;
  const ids = new Set<number>(); const names = new Set<string>(x.design ? [x.design.name.toLocaleLowerCase()] : []);
  const productionSlots = new Set<number>(x.productionLineId === null ? [] : [x.productionLineId]);
  const inspectionSlots = new Set<number>(x.inspectionLineId === null ? [] : [x.inspectionLineId]);
  for (const p of x.additionalProducts) {
    if (!isCpuProductValid(p) || p.id < 1 || ids.has(p.id) || !p.design || names.has(p.design.name.toLocaleLowerCase())) return false;
    if (p.productionLineId !== null && productionSlots.has(p.productionLineId)) return false;
    if (p.inspectionLineId !== null && inspectionSlots.has(p.inspectionLineId)) return false;
    if (p.productionLineId !== null) productionSlots.add(p.productionLineId);
    if (p.inspectionLineId !== null) inspectionSlots.add(p.inspectionLineId);
    ids.add(p.id); names.add(p.design.name.toLocaleLowerCase());
  }
  return x.nextProductId > Math.max(0, ...ids) && (x.selectedProductId === 0 || ids.has(x.selectedProductId));
}

export function cpuAssemblyHours(design: CpuDesign): number {
  return Math.max(2, Math.min(24, Math.ceil(2 + design.transistors / 900)));
}

export function startCpuProduction(cpu: CpuProductState | CpuState, availableDies: number, chemicals: number, cash: number, count = 1, materialUnitCost = 220) {
  if (!cpu.design) return { ok: false as const, reason: '先にCPUを設計してください。' };
  if (cpu.order) return { ok: false as const, reason: '現在の製造ロットが完了していません。' };
  if (cpu.inspectionOrder) return { ok: false as const, reason: '検査ロットの完了後に製造してください。' };
  if (!Number.isInteger(count) || count < 1 || count > 1000) return { ok: false as const, reason: '製造数は1〜1,000個で指定してください。' };
  if (availableDies < count) return { ok: false as const, reason: '製造可能なシリコンダイが不足しています。' };
  if (chemicals < count) return { ok: false as const, reason: 'パッケージ用薬品が不足しています。' };
  const cost = cpu.design.unitAssemblyCost * count;
  if (!Number.isFinite(materialUnitCost) || materialUnitCost < 0) return { ok: false as const, reason: '材料原価が不正です。' };
  const unitCost = materialUnitCost + cpu.design.unitAssemblyCost;
  if (cash < cost) return { ok: false as const, reason: '組立費用が不足しています。' };
  cpu.order = { quantity: count, completed: 0, progressHours: 0, hoursPerUnit: cpuAssemblyHours(cpu.design), unitCost };
  return { ok: true as const, cost, count, unitCost, hoursPerUnit: cpu.order.hoursPerUnit };
}

export function advanceCpuProductionHour(cpu: CpuProductState | CpuState) {
  if (!cpu.order || !cpu.design) return { active: false, completed: false, good: 0, scrapped: 0, finished: false };
  cpu.order.progressHours++;
  let good = 0, scrapped = 0;
  if (cpu.order.progressHours >= cpu.order.hoursPerUnit) {
    const expectedGood = cpu.yieldRemainder + cpu.design.yieldRate;
    good = Math.floor(expectedGood + 1e-9);
    scrapped = 1 - good;
    cpu.yieldRemainder = Number((expectedGood - good).toFixed(8));
    cpu.inventory += good;
    cpu.uninspectedCost = Number((cpu.uninspectedCost + good * cpu.order.unitCost).toFixed(2));
    cpu.manufacturingCostTotal = Number((cpu.manufacturingCostTotal + cpu.order.unitCost).toFixed(2));
    cpu.manufacturingLossCost = Number((cpu.manufacturingLossCost + scrapped * cpu.order.unitCost).toFixed(2));
    cpu.producedTotal += good;
    cpu.scrappedTotal += scrapped;
    cpu.order.completed++;
    cpu.order.progressHours = 0;
  }
  const finished = cpu.order.completed >= cpu.order.quantity;
  if (finished) cpu.order = null;
  return { active: true, completed: good + scrapped > 0, good, scrapped, finished };
}


export function cpuInspectionHours(design: CpuDesign): number { return Math.max(1, Math.min(8, Math.ceil(1 + design.transistors / 5000))); }
export function cpuInspectionCost(design: CpuDesign): number { return Math.max(5, Math.ceil(5 + design.dieAreaMm2 * 0.8 + design.transistors / 2000)); }
export function startCpuInspection(cpu: CpuProductState | CpuState, cash: number, count = cpu.inventory) {
  if (!cpu.design) return { ok: false as const, reason: '先にCPUを設計してください。' };
  if (cpu.order) return { ok: false as const, reason: '製造ロットの完了後に検査してください。' };
  if (cpu.inspectionOrder) return { ok: false as const, reason: '現在の検査ロットが完了していません。' };
  if (!Number.isInteger(count) || count < 1 || count > 1000) return { ok: false as const, reason: '検査数は1〜1,000個で指定してください。' };
  if (cpu.inventory < count) return { ok: false as const, reason: '未検査CPUの在庫が不足しています。' };
  const cost = cpuInspectionCost(cpu.design) * count;
  if (!Number.isFinite(cash) || cash < cost) return { ok: false as const, reason: '検査費用が不足しています。' };
  const reservedUnitCost = cpu.uninspectedCost / cpu.inventory;
  cpu.uninspectedCost = Number((cpu.uninspectedCost - reservedUnitCost * count).toFixed(2));
  const inspectionUnitCost = cpuInspectionCost(cpu.design);
  cpu.inventory -= count; cpu.inspectionOrder = { quantity: count, completed: 0, progressHours: 0, hoursPerUnit: cpuInspectionHours(cpu.design), reservedUnitCost, inspectionUnitCost };
  return { ok: true as const, cost, count, reservedUnitCost, inspectionUnitCost, hoursPerUnit: cpu.inspectionOrder.hoursPerUnit };
}
export function advanceCpuInspectionHour(cpu: CpuProductState | CpuState) {
  if (!cpu.inspectionOrder || !cpu.design) return { active: false, completed: false, gradeA: 0, gradeB: 0, rejected: 0, finished: false };
  cpu.inspectionOrder.progressHours++; let gradeA=0, gradeB=0, rejected=0;
  if (cpu.inspectionOrder.progressHours >= cpu.inspectionOrder.hoursPerUnit) {
    const sample=cpu.inspectionTested % 5; const ratio=1+(sample-2)*0.01;
    const unitCost = cpu.inspectionOrder.reservedUnitCost + cpu.inspectionOrder.inspectionUnitCost;
    cpu.inspectionCostTotal = Number((cpu.inspectionCostTotal + cpu.inspectionOrder.inspectionUnitCost).toFixed(2));
    if (ratio >= 1) { gradeA=1; cpu.gradeA++; cpu.gradeACost = Number((cpu.gradeACost + unitCost).toFixed(2)); } else if (ratio >= 0.99) { gradeB=1; cpu.gradeB++; cpu.gradeBCost = Number((cpu.gradeBCost + unitCost).toFixed(2)); } else { rejected=1; cpu.inspectionRejected++; cpu.inspectionLossCost = Number((cpu.inspectionLossCost + unitCost).toFixed(2)); }
    cpu.inspectionTested++; cpu.inspectionOrder.completed++; cpu.inspectionOrder.progressHours=0;
  }
  const finished=cpu.inspectionOrder.completed >= cpu.inspectionOrder.quantity; if(finished) cpu.inspectionOrder=null;
  return { active:true, completed:gradeA+gradeB+rejected>0, gradeA, gradeB, rejected, finished };
}
