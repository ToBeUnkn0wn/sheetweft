// @ts-expect-error The worker bundle provides its own message handler without a declaration.
import { WorkerMessageHandler } from "pdfjs-dist/build/pdf.worker.mjs";
export { WorkerMessageHandler };
