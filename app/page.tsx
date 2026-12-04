import { cookies } from "next/headers";
import StudioLogin from "@/components/studio/StudioLogin";
import StudioWorkspace from "@/components/studio/StudioWorkspace";
import { SESSION_COOKIE, sessionUserFromToken } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const cookieStore = await cookies();
  const user = await sessionUserFromToken(cookieStore.get(SESSION_COOKIE)?.value);

  // Studio privé : seuls les comptes connectés y accèdent.
  return user ? <StudioWorkspace /> : <StudioLogin />;
}
