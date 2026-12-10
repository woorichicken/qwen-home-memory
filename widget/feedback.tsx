import { createRoot } from "react-dom/client";
import { buildReport, createLassoAdapter, FeedbackQueue, sharedDiagnostics, uuidv4, type ReportParts } from "@solhun/feedback-kit-core";
import { captureWebScreenshot, createWebStorage, FeedbackKit, webContextProviders, webDiagnosticsOptions } from "@solhun/feedback-kit-web";

type FeedbackConfig = { endpoint: string; token: string };

const currentScreen = () => `${window.location.pathname}${window.location.hash}`;

export function mountFeedback({ endpoint, token }: FeedbackConfig): void {
  if (!endpoint || !token) return;
  sharedDiagnostics.install(webDiagnosticsOptions({ excludeMatcher: (request) => request.url.startsWith(endpoint) || request.url.includes("/api/feedback-config") }));
  const storage = createWebStorage();
  const sessionId = uuidv4();
  const queue = new FeedbackQueue({ storage, adapter: createLassoAdapter({ endpoint, token }) });
  const createReport = (parts: ReportParts) =>
    buildReport(parts, {
      app: "qwen-home-memory",
      platform: "web",
      sessionId,
      storage,
      ...webContextProviders(),
      getDiagnostics: () => sharedDiagnostics.snapshot(),
    });
  const host = document.createElement("div");
  host.id = "feedback-kit-root";
  document.body.appendChild(host);
  createRoot(host).render(
    <FeedbackKit queue={queue} createReport={createReport} capture={captureWebScreenshot} getPathname={currentScreen} defaultMode="pick" />,
  );
}
