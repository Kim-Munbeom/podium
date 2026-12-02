// Negative fixture: only the exact namespace literal is allowlisted, not URLs that start with it.
var z="http://www.w3.org/2000/svg/../../evil.js";document.createElementNS(z,"svg");
