import axios from "axios";
import { NextRequest, NextResponse } from "next/server";
import { authInputs, isIncompleteSetup, loginDestination } from "@/lib/auth";
import { backend, bearer, cookieOptions, responseData, sessionCookie, setupCookie } from "@/lib/auth-server";
import { isVerifiedUser } from "@/lib/onboarding-server";

const paths = {
  signup: "signup", verify: "email/verify", resend: "email/resend",
  setup: "password/set", login: "login", forgot: "password/forgot",
  verifyReset: "password/verify-code", reset: "password/reset",
} as const;

const invalid = (message: string, status: number, code?: string) =>
  NextResponse.json({ message, code }, { status });

export async function GET(request: NextRequest, { params }: RouteContext<"/api/auth/[action]">) {
  if ((await params).action !== "expired") return invalid("Not found.", 404);
  if (request.headers.get("sec-fetch-site") === "cross-site") return invalid("This request must come from PaySplit.", 403);
  const response = NextResponse.redirect(new URL("/?auth=login", request.url));
  response.cookies.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
  return response;
}

export async function POST(request: NextRequest, { params }: RouteContext<"/api/auth/[action]">) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  // Next can use the bound server address for nextUrl when accessed through loopback.
  const requestOrigin = host ? `${request.nextUrl.protocol}//${host}` : undefined;
  if (!origin || (origin !== request.nextUrl.origin && origin !== requestOrigin)) {
    return invalid("This request must come from PaySplit.", 403);
  }
  const { action } = await params;
  if (!Object.hasOwn(paths, action)) return invalid("Not found.", 404);
  const operation = action as keyof typeof paths;
  const body: unknown = await request.json().catch(() => null);
  const input = authInputs[operation].safeParse(body);
  if (!input.success) {
    return NextResponse.json({
      message: "Check the highlighted fields.",
      fields: input.error.flatten().fieldErrors,
    }, { status: 400 });
  }

  const setupToken = request.cookies.get(setupCookie)?.value;
  if (operation === "setup" && !setupToken) return invalid("Verify your email again to continue.", 401);

  try {
    const upstream = await backend.post(`/api/v1/auth/${paths[operation]}`, input.data, {
      headers: operation === "setup" && setupToken ? bearer(setupToken) : undefined,
    });
    const data = responseData(upstream.data);
    if (operation === "verify") {
      if (typeof data.setupToken !== "string") return invalid("Verification returned an unexpected response.", 502);
      const response = NextResponse.json({ ok: true });
      response.cookies.set(setupCookie, data.setupToken, { ...cookieOptions, maxAge: 600 });
      return response;
    }
    if (operation === "login" || operation === "setup") {
      const token = data.accessToken ?? data.token;
      if (typeof token !== "string") return invalid("Sign-in returned an unexpected response.", 502);
      const user = responseData(data.user);
      const onboarding = data.onboarding ?? user.onboarding;
      const verified = operation === "login" && await isVerifiedUser(token, onboarding);
      const response = NextResponse.json({
        firstName: typeof user.firstName === "string" ? user.firstName : "",
        destination: verified ? "/dashboard" : loginDestination(onboarding),
      });
      const remember = operation === "login" && "rememberMe" in input.data && input.data.rememberMe;
      response.cookies.set(sessionCookie, token, { ...cookieOptions, ...(remember ? { maxAge: 30 * 86400 } : {}) });
      response.cookies.set(setupCookie, "", { ...cookieOptions, maxAge: 0 });
      return response;
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (!axios.isAxiosError(error) || !error.response) return invalid("PaySplit is temporarily unavailable. Try again.", 503);
    const { status, data: upstreamError } = error.response;
    const data = responseData(upstreamError);
    if (operation === "login" && isIncompleteSetup(status, data.code)) {
      return invalid("Verify your email to finish setting up your account.", 401, "ACCOUNT_SETUP_INCOMPLETE");
    }
    if (status === 401) {
      const messages = {
        login: "The email or password is incorrect.", setup: "Your setup session expired. Verify your email again.",
        verify: "That code is invalid or expired.", verifyReset: "That code is invalid or expired.",
        reset: "Verify your reset code again.",
      };
      return invalid(messages[operation as keyof typeof messages] ?? "Please try again.", 401);
    }
    if (status === 409) return invalid(operation === "signup" ? "An account already exists for this email." : "A password is already set. Please sign in.", 409);
    if (status === 429) return invalid("Too many attempts. Wait a moment and try again.", 429);
    if (status === 400 || status === 422) {
      const fieldNames = Object.keys(input.data);
      const fields = Object.fromEntries(fieldNames.flatMap((name) => {
        const messages = responseData(data.fields ?? data.errors)[name];
        const message = Array.isArray(messages) ? messages[0] : messages;
        return typeof message === "string" ? [[name, [message]]] : [];
      }));
      return NextResponse.json({ message: "Check your details and try again.", fields }, { status });
    }
    return invalid("PaySplit is temporarily unavailable. Try again.", 502);
  }
}
