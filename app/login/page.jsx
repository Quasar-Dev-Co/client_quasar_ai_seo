import { NoAccess } from "@/components/auth";

// Without a link there is nothing to see: visitors can leave their details. Sign-in is at /sign-in.
export default function Page() {
  return <NoAccess />;
}
