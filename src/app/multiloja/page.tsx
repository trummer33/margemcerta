import type { Metadata } from 'next';
import { PremiumWorkspace } from '@/components/PremiumWorkspace';
export const metadata:Metadata={title:'Multi-Loja | Central de comando',robots:{index:false,follow:false}};
export default function MultiPage(){return <PremiumWorkspace area="multi"/>;}
