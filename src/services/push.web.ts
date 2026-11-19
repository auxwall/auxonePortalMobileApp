import type { Api, Row } from "../core/types";
export function registerBackgroundHandler() {}
export class PhoneAlerts {
  status =
    "Phone push is available in native EAS builds. The web preview uses synthetic data.";
  active = false;
  busy = false;
  constructor(
    _api: Api,
    _open: (d: Row) => void,
    _received: () => void,
    private changed: () => void,
  ) {}
  async start(_request = false) {
    this.changed();
  }
  async stop(_explicit = false) {
    this.active = false;
    this.changed();
  }
  dispose() {}
}
export async function requestInitialPermission() {}
