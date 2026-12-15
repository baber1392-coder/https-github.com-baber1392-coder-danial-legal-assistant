import { Client } from "appwrite";

export const APPWRITE_ENDPOINT = "https://fra.cloud.appwrite.io/v1";
export const APPWRITE_PROJECT_ID = "6aecfca9001b0d9b00b7";

export const client = new Client()
  .setEndpoint(APPWRITE_ENDPOINT)
  .setProject(APPWRITE_PROJECT_ID);

// The /health endpoint is instance-level, not project-scoped.
// Do not send X-Appwrite-Project here: a custom header causes a browser
// CORS preflight for a simple public health check.
let pingRequest: Promise<void> | undefined;

export function pingAppwrite(): Promise<void> {
  if (!pingRequest) {
    pingRequest = fetch(`${APPWRITE_ENDPOINT}/health`, {
      method: "GET",
      mode: "cors",
      cache: "no-store",
    }).then(async (response) => {
      if (!response.ok) {
        throw new Error(`Appwrite health check failed: HTTP ${response.status}`);
      }
    }).catch((error: unknown) => {
      pingRequest = undefined;
      throw error;
    });
  }

  return pingRequest;
}
