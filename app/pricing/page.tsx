import PricingHub from "@/components/pricing-hub";
import { localeIds, type Locale } from "@/lib/locales";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ locale?: string }>;
}) {
  const { locale } = await searchParams;
  return (
    <PricingHub
      initialLocale={
        localeIds.includes(locale as Locale) ? (locale as Locale) : "fr-FR"
      }
    />
  );
}
