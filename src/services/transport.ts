import { fetch as expoFetch } from "expo/fetch";
import type { FetchLike } from "../core/api";
// Expo's native fetch exposes Set-Cookie and supports redirect:'error'.
export const transport: FetchLike = expoFetch as unknown as FetchLike;
