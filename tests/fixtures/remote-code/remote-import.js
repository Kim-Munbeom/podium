// Negative fixture: dynamic import of remote code.
import("https://cdn.example.com/plugin.mjs").then((plugin) => plugin.run());
