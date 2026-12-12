// Sales call practice: passes microphone samples from the audio thread to the page (see web/components/partner/AgentCall.ts).
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch && ch.length) this.port.postMessage(ch.slice(0));
    return true;
  }
}
registerProcessor("dsp-tap", Tap);
