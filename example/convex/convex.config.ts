import { defineApp } from "convex/server";
import elevenlabs from "convex-elevenlabs/convex.config.js";

const app = defineApp();
app.use(elevenlabs);

export default app;
