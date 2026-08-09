"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { LOCALE_COOKIE } from "./locale";
import { isUiLocale } from "./locale";

/**
 * Switches the interface language.
 *
 * A server action so the cookie is set before the next render, and the whole
 * tree — including `<html lang>` and `dir` — comes back in the new language in
 * one pass. Doing this on the client would repaint an English page into an
 * Arabic one in front of the user.
 */
export async function setUiLocale(locale: string): Promise<void> {
  if (!isUiLocale(locale)) return;

  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: false,
  });

  revalidatePath("/", "layout");
}
