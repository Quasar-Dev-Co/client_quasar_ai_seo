import { Dashboard } from "@/components/dashboard";
import { notFound } from "next/navigation";
import { OTHER_PAGES, SITE_PAGES, isUid } from "@/lib/paths";

export function generateStaticParams() {
  return [...SITE_PAGES, ...OTHER_PAGES].map(section => ({ section }));
}

// /<website id> is that website's overview. /results etc. (old links) move to the chosen website's address.
export default async function Page({ params }) {
  const { section } = await params;
  if (isUid(section)) return <Dashboard section="overview" siteKey={section.toLowerCase()} />;
  if (![...SITE_PAGES, ...OTHER_PAGES].includes(section)) notFound();
  return <Dashboard section={section} />;
}
