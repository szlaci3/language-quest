export function createAudio() {
  const context = new AudioContext({
    sampleRate: 16000,
    latencyHint: "interactive",
  });
  const ready = context.resume();
  void ready.catch(() => {});
  let stream: MediaStream | undefined,
    node: AudioWorkletNode | undefined,
    closed = false,
    next = 0;
  const speakers = new Set<AudioBufferSourceNode>();
  function interrupt() {
    for (const source of speakers) source.stop();
    speakers.clear();
    next = 0;
  }
  return {
    resume() {
      return context.resume();
    },
    async capture(send: (data: string) => void, lost: () => void) {
      await ready;
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error("Microphone access requires HTTPS or localhost.");
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (closed) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = mic;
      mic.getAudioTracks()[0].onended = lost;
      await context.audioWorklet.addModule("/voice-capture.js");
      if (closed) return;
      node = new AudioWorkletNode(context, "voice-capture");
      node.port.onmessage = ({ data }: { data: ArrayBuffer }) => {
        if (!closed) send(btoa(String.fromCharCode(...new Uint8Array(data))));
      };
      context.createMediaStreamSource(mic).connect(node);
      const silent = context.createGain();
      silent.gain.value = 0;
      node.connect(silent).connect(context.destination);
    },
    play(data: string, rate: number) {
      if (closed) return;
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
        pcm = new DataView(bytes.buffer);
      const audio = context.createBuffer(1, Math.floor(bytes.length / 2), rate),
        channel = audio.getChannelData(0);
      for (let i = 0; i < channel.length; i++)
        channel[i] = pcm.getInt16(i * 2, true) / 32768;
      const source = context.createBufferSource();
      source.buffer = audio;
      source.connect(context.destination);
      source.onended = () => {
        speakers.delete(source);
        source.disconnect();
      };
      speakers.add(source);
      next = Math.max(context.currentTime, next);
      source.start(next);
      next += audio.duration;
    },
    interrupt,
    close() {
      closed = true;
      interrupt();
      node?.disconnect();
      stream?.getTracks().forEach((t) => t.stop());
      void context.close().catch(() => {});
    },
  };
}
