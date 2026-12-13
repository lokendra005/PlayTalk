import MissionOffer from '@/components/mission-offer';
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;return <MissionOffer slug={slug} welcome/>}
