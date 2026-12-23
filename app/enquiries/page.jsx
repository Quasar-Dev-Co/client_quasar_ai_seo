import { NoAccess } from "@/components/auth";

// For everyone without a working link (/, /login and /sign-in come here): nothing to see yet,
// and a form to leave their details for the team. `?ended=1`: their link stopped working.
export default function Page() {
  return <NoAccess />;
}
