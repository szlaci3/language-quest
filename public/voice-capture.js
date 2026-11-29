// AudioContext resamples the microphone to 16 kHz before this worklet.
class VoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Int16Array(320);
    this.offset = 0;
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (input)
      for (const value of input) {
        this.frame[this.offset++] = Math.max(
          -32768,
          Math.min(32767, Math.round(value * 32768)),
        );
        if (this.offset === this.frame.length) {
          this.port.postMessage(this.frame.buffer, [this.frame.buffer]);
          this.frame = new Int16Array(320);
          this.offset = 0;
        }
      }
    return true;
  }
}
registerProcessor("voice-capture", VoiceCapture);
