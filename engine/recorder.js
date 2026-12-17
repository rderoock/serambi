// One microphone recording at a time. onChange is called when recording starts or stops.
export function createRecorder(onChange, onError) {
  const R = { recording: false, clip: null }; // clip: { blob, url, mime }
  let mr = null;
  R.start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return onError("Recording isn't supported in this browser.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported?.(m)) || "";
      mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || mime || "audio/webm" });
        R.clear();
        R.clip = { blob, url: URL.createObjectURL(blob), mime: blob.type };
        R.recording = false; onChange();
      };
      mr.start(); R.recording = true; onChange();
    } catch (e) { onError(`Microphone blocked. ${e.message}`); }
  };
  R.stop = () => new Promise((res) => {
    if (mr?.state !== "recording") return res();
    const done = mr.onstop; mr.onstop = (e) => { done(e); res(); }; mr.stop();
  });
  R.clear = () => { if (R.clip?.url) URL.revokeObjectURL(R.clip.url); R.clip = null; };
  return R;
}
