import { App } from "./App";
import "./ui/theme.css";
import "./ui/screens/screens.css";

new App(document.getElementById("game") as HTMLCanvasElement).start();
