import { RedeemMission } from "@/components/mission-offer";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const { code } = await searchParams;
  return <RedeemMission initialCode={typeof code === "string" ? code : ""} />;
}
