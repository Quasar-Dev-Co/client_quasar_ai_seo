import { Dashboard } from "@/components/dashboard";
import { notFound } from "next/navigation";
import { SITE_PAGES, isUid } from "@/lib/paths";

// /<website id>/results, /<website id>/content, ...
export default async function Page({ params }) {
  const { section: siteKey, page } = await params;
  if (!isUid(siteKey) || !SITE_PAGES.includes(page)) notFound();
  return <Dashboard section={page} siteKey={siteKey.toLowerCase()} />;
}
