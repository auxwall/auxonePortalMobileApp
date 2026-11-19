import type { Workspace } from "../core/connection";
import type { Row } from "../core/types";
let choice = false;
export const readUsageChoice = async () => choice;
export const saveUsageChoice = async (value: boolean) => {
  choice = value;
};
export const setUsageAccount = async (
  _workspace?: Workspace | null,
  _user?: Row | null,
) => {};
