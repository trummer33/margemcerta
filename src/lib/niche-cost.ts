import { nonnegative, roundMoney } from './semijewelry';

export type PerfumeCost = {
  kind: 'perfumaria';
  sourceVolumeMl: number;
  sourceCost: number;
  dilutionMl: number;
  dilutionCost: number;
  bottleVolumeMl: number;
  lossRate: number;
};
export type ClothingCost = {
  kind: 'confeccao';
  fabricMeters: number;
  fabricPricePerMeter: number;
  accessoriesCost: number;
  cutLossRate: number;
};
export type NicheCost = PerfumeCost | ClothingCost;

export const EMPTY_PERFUME: PerfumeCost = {kind:'perfumaria',sourceVolumeMl:0,sourceCost:0,dilutionMl:0,dilutionCost:0,bottleVolumeMl:30,lossRate:0};
export const EMPTY_CLOTHING: ClothingCost = {kind:'confeccao',fabricMeters:0,fabricPricePerMeter:0,accessoriesCost:0,cutLossRate:0};
export const EXAMPLE_PERFUME: PerfumeCost = {kind:'perfumaria',sourceVolumeMl:100,sourceCost:80,dilutionMl:400,dilutionCost:20,bottleVolumeMl:50,lossRate:5};
export const EXAMPLE_CLOTHING: ClothingCost = {kind:'confeccao',fabricMeters:1.2,fabricPricePerMeter:30,accessoriesCost:5,cutLossRate:10};

export function normalizeNicheCost(value: unknown): NicheCost | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string,unknown>;
  if(v.kind==='perfumaria')return {kind:'perfumaria',sourceVolumeMl:nonnegative(v.sourceVolumeMl),sourceCost:nonnegative(v.sourceCost),dilutionMl:nonnegative(v.dilutionMl),dilutionCost:nonnegative(v.dilutionCost),bottleVolumeMl:nonnegative(v.bottleVolumeMl),lossRate:Math.min(99.9,nonnegative(v.lossRate))};
  if(v.kind==='confeccao')return {kind:'confeccao',fabricMeters:nonnegative(v.fabricMeters),fabricPricePerMeter:nonnegative(v.fabricPricePerMeter),accessoriesCost:nonnegative(v.accessoriesCost),cutLossRate:Math.min(100,nonnegative(v.cutLossRate))};
  return null;
}
export function calculateNicheCosts(input: NicheCost, packaging=0, labor=0) {
  const c=normalizeNicheCost(input);
  const materials=c?.kind==='perfumaria' ? (() => {
    const grossVolume=c.sourceVolumeMl+c.dilutionMl;
    const usableVolume=grossVolume*(1-c.lossRate/100);
    const valid=c.sourceVolumeMl>0&&c.bottleVolumeMl>0&&usableVolume>=c.bottleVolumeMl&&Number.isFinite(usableVolume)&&!(c.dilutionMl===0&&c.dilutionCost>0);
    const perMl=valid?(c.sourceCost+c.dilutionCost)/usableVolume:0;
    const liquidCost=perMl*c.bottleVolumeMl;
    return {valid:valid&&Number.isFinite(liquidCost),usableVolume,perMl,base:liquidCost,loss:(valid? liquidCost-(c.sourceCost+c.dilutionCost)/grossVolume*c.bottleVolumeMl:0),cmv:liquidCost};
  })() : c?.kind==='confeccao' ? (() => {
    const base=c.fabricMeters*c.fabricPricePerMeter;
    const loss=base*c.cutLossRate/100;
    return {valid:c.fabricMeters>0&&Number.isFinite(base+loss+c.accessoriesCost),usableVolume:0,perMl:0,base,loss,cmv:base+loss+c.accessoriesCost};
  })() : {valid:false,usableVolume:0,perMl:0,base:0,loss:0,cmv:0};
  const cmv=materials.valid?roundMoney(materials.cmv):0;
  return {...materials,base:materials.valid?roundMoney(materials.base):0,loss:materials.valid?roundMoney(materials.loss):0,cmv,total:roundMoney(cmv+nonnegative(packaging)+nonnegative(labor))};
}

/** Missing input is guidance, not an error. Keep actual inconsistent volumes distinct. */
export function nicheCostGuidance(input: NicheCost): { kind: 'guide' | 'warning'; text: string } | null {
  const result=calculateNicheCosts(input);
  if(result.valid)return null;
  if(input.kind==='confeccao'){
    return input.fabricMeters<=0
      ? {kind:'guide',text:'Para começar, informe a quantidade de tecido usada em uma peça. Os custos serão calculados automaticamente.'}
      : {kind:'warning',text:'Revise os custos informados para calcular esta peça.'};
  }
  if(input.sourceVolumeMl<=0 || input.bottleVolumeMl<=0){
    return {kind:'guide',text:'Para começar, informe o volume comprado e o volume de cada frasco. Os custos serão calculados automaticamente.'};
  }
  if(input.dilutionMl<=0 && input.dilutionCost>0){
    return {kind:'warning',text:'Informe também o volume do diluente, ou deixe seu custo em zero.'};
  }
  if(result.usableVolume<input.bottleVolumeMl){
    return {kind:'warning',text:'O volume disponível após as perdas é menor que o volume de um frasco. Revise as quantidades.'};
  }
  return {kind:'warning',text:'Revise os volumes e os custos informados.'};
}

/** CSV stores the detailed worksheet as quoted JSON; blank cells are general cost. */
export function parseNicheCostCsv(raw: string): NicheCost | null {
  try {
    const obj=JSON.parse(raw) as Record<string,unknown>;
    const normalized=normalizeNicheCost(obj);
    if(!normalized)return null;
    const keys=Object.keys(normalized).filter(k=>k!=='kind');
    if(keys.some(k=>typeof obj[k]!=='number'||!Number.isFinite(obj[k])||Number(obj[k])<0||obj[k]!==(normalized as unknown as Record<string,unknown>)[k]))return null;
    return calculateNicheCosts(normalized).valid?normalized:null;
  } catch {return null;}
}
