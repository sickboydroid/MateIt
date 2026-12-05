import { AnalysisApp } from "./app.js";
import { loadSettings } from "./services/settings.js";
import "./styles.css";

loadSettings().then((settings) => new AnalysisApp(settings));
