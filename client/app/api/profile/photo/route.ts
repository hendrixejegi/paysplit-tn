import axios from "axios";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { backend, bearer, sessionCookie } from "@/lib/auth-server";
import { expiredKycSession, sameOriginKycRequest } from "@/lib/kyc-server";
import { photoLimit, photoTypes } from "@/lib/profile-settings";

async function update(request: NextRequest) {
  if (!sameOriginKycRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const token = request.cookies.get(sessionCookie)?.value;
  if (!token) return expiredKycSession();
  const headers = bearer(token);
  const path = "/api/v1/users/me/profile-image";
  try {
    if (request.method === "DELETE") {
      await backend.delete(path, { headers });
    } else {
      const input = await request.formData().catch(() => null);
      const image = input?.get("image");
      if (!(image instanceof File) || !image.size || image.size > photoLimit || !photoTypes.includes(image.type)) {
        return NextResponse.json({ error: "Choose a PNG, JPEG, or WebP image up to 4 MB." }, { status: 400 });
      }
      const form = new FormData();
      form.set("image", image);
      await backend.put(path, form, { headers });
    }
    revalidatePath("/profile");
    revalidatePath("/dashboard");
    return NextResponse.json({ ok: true });
  } catch (problem) {
    const status = axios.isAxiosError(problem) ? problem.response?.status : undefined;
    if (status === 401) return expiredKycSession();
    const error = status === 413 || status === 422 ? "Choose a PNG, JPEG, or WebP image up to 4 MB." : "Couldn’t update your photo. Try again.";
    return NextResponse.json({ error }, { status: status === 413 || status === 422 ? status : 503 });
  }
}

export const PUT = update;
export const DELETE = update;
