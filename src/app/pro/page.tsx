import type { Metadata } from 'next';
import { PremiumWorkspace } from '@/components/PremiumWorkspace';
export const metadata:Metadata={title:'Pro | Laboratório de rentabilidade',robots:{index:false,follow:false}};
export default function ProPage(){return <PremiumWorkspace area="pro"/>;}
