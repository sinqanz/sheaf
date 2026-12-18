// PDF.js reads PDFs in a background worker. This starts it with the same stand-ins as the window.
// It also hands on WorkerMessageHandler, which PDF.js needs if it has to run the worker in the window instead.
import "./polyfills.mjs";

export { WorkerMessageHandler } from "../vendor/pdfjs/pdf.worker.mjs";
