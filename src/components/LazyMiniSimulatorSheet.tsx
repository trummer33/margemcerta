'use client';

import dynamic from 'next/dynamic';
import {useEffect,useState} from 'react';
import type {MiniSimulatorSheetProps} from './MiniSimulatorSheet';

const LoadedSheet=dynamic(()=>import('./MiniSimulatorSheet').then(m=>m.MiniSimulatorSheet),{ssr:false,loading:()=>null});
/** Carregue a ficha apenas quando solicitada; preserve a edição ao fechar. */
export function LazyMiniSimulatorSheet(props:MiniSimulatorSheetProps){
  const [hasOpened,setHasOpened]=useState(false);
  useEffect(()=>{if(props.open)setHasOpened(true)},[props.open]);
  return props.open||hasOpened?<LoadedSheet {...props}/>:null;
}
