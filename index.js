const { registerBackgroundHandler } = require("./src/services/push");
registerBackgroundHandler();
require("expo-router/entry");
