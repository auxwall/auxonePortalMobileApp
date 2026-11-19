import type { FetchLike } from "../core/api";
export const transport: FetchLike = async () => {
  throw new Error("Use the synthetic web preview or a native EAS build.");
};
