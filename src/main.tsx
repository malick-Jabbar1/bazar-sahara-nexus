import { createRoot } from "react-dom/client";
import { registerPublishedOfflineApp } from "./lib/pwaRegistration";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

registerPublishedOfflineApp().catch(() => { /* Online app remains usable if offline caching is unavailable. */ });
