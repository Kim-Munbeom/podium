// Spike fixture. Reads a file:// URL from an extension page with fetch and XHR.
const readWithFetch = async (url) => {
  try {
    const response = await fetch(url);
    const buffer = await response.arrayBuffer();
    return { ok: true, status: response.status, bytes: buffer.byteLength };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
};

const readWithXhr = (url) =>
  new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("GET", url);
    request.responseType = "arraybuffer";
    request.onload = () =>
      resolve({ ok: true, status: request.status, bytes: request.response?.byteLength ?? 0 });
    request.onerror = () => resolve({ ok: false, error: "xhr onerror" });
    request.send();
  });

window.readFile = async (url) => ({
  fetch: await readWithFetch(url),
  xhr: await readWithXhr(url),
});
