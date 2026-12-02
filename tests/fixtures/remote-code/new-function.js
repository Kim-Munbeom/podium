// Negative fixture: the Function constructor runs code built from a string.
const run = new Function("payload", "return payload.code");
