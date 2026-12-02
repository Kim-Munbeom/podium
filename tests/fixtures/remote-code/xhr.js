// Negative fixture: XMLHttpRequest opening a remote URL.
const request = new XMLHttpRequest();
request.open("GET", "https://example.com/data.json");
request.send();
