import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../docs/piano-simulator/design/tokens.css";
import { AppShell } from "./ui/index.ts";
import "./ui/styles/base.css";
import "./ui/styles/desktop-title-bar.css";
import "./ui/styles/keyboard.css";
import "./ui/styles/panels.css";
import "./ui/styles/panels-forms.css";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("找不到应用挂载节点 #root");
}

createRoot(container).render(
  <StrictMode>
    <AppShell />
  </StrictMode>,
);
