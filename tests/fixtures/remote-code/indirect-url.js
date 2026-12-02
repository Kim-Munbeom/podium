// Negative fixture: esbuild hoists string literals into variables, so the URL is not inside the call.
var e="https://example.com/collect";fetch(e,{method:"POST"});
