import type { QueryClient } from "@tanstack/react-query";
import axios from "axios";

export function expireClientSession(client: QueryClient) {
  client.clear();
  window.location.replace("/api/auth/expired");
}

export async function readQuery<T>(path: string, client: QueryClient, signal: AbortSignal) {
  try {
    const { data } = await axios.get<T>(path, { signal });
    return data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      expireClientSession(client);
    }
    throw error;
  }
}
