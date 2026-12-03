import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { startPwa } from "./pwa";
import { startSync } from "./sync";
import { App } from "./ui/App";
import "@fontsource-variable/rubik";
import "./styles.css";

startPwa();
startSync();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
