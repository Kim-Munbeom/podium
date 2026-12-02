// Negative fixture: the allowlisted SVG namespace must not hide a direct request to the same URL.
var z="http://www.w3.org/2000/svg";fetch("http://www.w3.org/2000/svg");
