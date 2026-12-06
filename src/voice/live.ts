export function openLiveSocket(token: string) {
  const socket = new WebSocket(
    "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" +
    encodeURIComponent(token),
  );
  socket.binaryType = "arraybuffer";
  return socket;
}

export function readLiveMessage(data: string | ArrayBuffer) {
  return JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
}

export function pcmSampleRate(mimeType: string) {
  return Number(/rate=(\d+)/.exec(mimeType)?.[1] ?? 24000);
}
