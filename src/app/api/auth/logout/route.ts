import { destroySession } from "@/server/auth";
import { handleError, ok } from "@/server/api-helpers";

export async function POST() {
  try {
    await destroySession();
    return ok({ loggedOut: true });
  } catch (err) {
    return handleError(err);
  }
}
