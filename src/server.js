const { app } = require("./app");
const { port, getMissingEnvVars } = require("./config/env");
const { logInfo } = require("./utils/logger");

const missingEnvVars = getMissingEnvVars();

if (missingEnvVars.length) {
  logInfo("Server starting with missing environment variables", { missingEnvVars });
}

app.listen(port, () => {
  logInfo("Voice agent server listening", { port });
});
