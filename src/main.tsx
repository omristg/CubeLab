import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { startPwa } from "./pwa";
import { App } from "./ui/App";
import "@fontsource-variable/rubik";
import "./styles.css";

startPwa();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
