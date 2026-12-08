import { createApp } from "./api/app";
import { loadContext } from "./api/context";

const parsed = Number(process.env.PORT);
const port = Number.isInteger(parsed) && parsed > 0 ? parsed : 3001;

const ctx = await loadContext();
createApp(ctx).listen(port, () => {
  console.log(`Kagaz API listening on http://localhost:${port}`);
});
