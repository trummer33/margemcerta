import React from 'react';
interface TiltGlassCardProps { children:React.ReactNode; className?:string; glowColor?:string; glowColorDark?:string }
/** Estilo compartilhado sem pointer listeners, animações de spring ou blur. */
export function TiltGlassCard({children,className=''}:TiltGlassCardProps){
 return <div className={`glass-card-ios group h-full transition-colors hover:border-[#087E73] dark:hover:border-[#32D5B0] ${className}`}>{children}</div>;
}
