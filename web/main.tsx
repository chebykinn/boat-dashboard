import { createRoot } from "react-dom/client";
import "uplot/dist/uPlot.min.css";
import { App } from "./app.tsx";
import { watchTheme } from "./theme.ts";

watchTheme();
createRoot(document.getElementById("root")!).render(<App />);
