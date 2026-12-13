type Callbacks = {
  onReady: () => void;
  onProcessing: () => void;
  onResult: (text: string) => void;
  onLevel: (level: number) => void;
  onError: (message: string) => void;
  onFinish: () => void;
};
export function recordLocally(locale: string, callbacks: Callbacks) {
  const controller = new AbortController();
  let stream: MediaStream | undefined, recorder: MediaRecorder | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let levelTimer: ReturnType<typeof setInterval> | undefined;
  let audioContext: AudioContext | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let cancelled = false,
    finished = false,
    stopping = false;
  const chunks: Blob[] = [];
  function stopLevel() {
    clearInterval(levelTimer);
    source?.disconnect();
    if (audioContext && audioContext.state !== "closed")
      void audioContext.close().catch(() => {});
  }
  function cleanup() {
    clearTimeout(timer);
    stopLevel();
    if (recorder) {
      recorder.onstart = null;
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      try {
        if (recorder.state !== "inactive") recorder.stop();
      } catch {}
    }
    stream?.getTracks().forEach((track) => track.stop());
    chunks.length = 0;
  }
  function fail(message: string) {
    if (cancelled || finished) return;
    finished = true;
    controller.abort();
    cleanup();
    callbacks.onError(message);
    callbacks.onFinish();
  }
  function processing() {
    if (stopping) return;
    stopping = true;
    stopLevel();
    clearTimeout(timer);
    callbacks.onProcessing();
    timer = setTimeout(
      () =>
        fail(
          "Transcription timed out. Your typed response is preserved; try again.",
        ),
      80000,
    );
  }
  function stop() {
    if (cancelled || finished || stopping) return;
    if (!recorder || recorder.state === "inactive") return;
    processing();
    try {
      recorder.stop();
    } catch {
      fail("The microphone could not stop cleanly. Please try again.");
    }
  }
  timer = setTimeout(
    () =>
      fail(
        "The microphone did not start. Check browser permission and your input device.",
      ),
    30000,
  );
  void (async () => {
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    )
      throw new Error("unsupported");
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    if (cancelled || finished) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    try {
      audioContext = new AudioContext();
      void audioContext.resume().catch(() => {});
      source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      levelTimer = setInterval(() => {
        if (
          cancelled ||
          finished ||
          stopping ||
          audioContext?.state !== "running"
        )
          return;
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(
          samples.reduce((sum, v) => sum + v * v, 0) / samples.length,
        );
        callbacks.onLevel(Math.min(1, rms * 10));
      }, 100);
    } catch {
      // Input metering is optional; recording still works without Web Audio.
      if (audioContext && audioContext.state !== "closed")
        void audioContext.close().catch(() => {});
    }
    const mimeType = [
      "audio/webm;codecs=opus",
      "audio/mp4",
      "audio/ogg;codecs=opus",
    ].find((type) => MediaRecorder.isTypeSupported(type));
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorder.onstart = () => {
      if (cancelled || finished || stopping) return;
      clearTimeout(timer);
      callbacks.onReady();
      timer = setTimeout(stop, 20000);
    };
    recorder.ondataavailable = (event) => {
      if (!cancelled && !finished && event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () =>
      fail(
        "The microphone recording failed. Check your input device and try again.",
      );
    recorder.onstop = () => {
      stream?.getTracks().forEach((track) => track.stop());
      if (cancelled || finished) return;
      processing();
      const blob = new Blob(chunks, {
        type: recorder?.mimeType || mimeType || "audio/webm",
      });
      chunks.length = 0;
      if (blob.size < 44) {
        fail("No audio was recorded. Check your microphone and try again.");
        return;
      }
      void fetch(
        `/api/speech/transcribe?locale=${encodeURIComponent(locale)}`,
        {
          method: "POST",
          headers: { "Content-Type": blob.type },
          body: blob,
          signal: controller.signal,
        },
      )
        .then((r) => r.json())
        .then((result) => {
          if (cancelled || finished) return;
          if (!result.ok || typeof result.data?.text !== "string")
            throw new Error(
              result.error?.message ||
                "Transcription failed. Please try again.",
            );
          finished = true;
          cleanup();
          callbacks.onResult(result.data.text);
          callbacks.onFinish();
        })
        .catch((error) => {
          if (!cancelled)
            fail(
              error instanceof Error
                ? error.message
                : "Transcription failed. Please try again.",
            );
        });
    };
    recorder.start();
  })().catch((error) => {
    const name = error instanceof Error ? error.name : "";
    fail(
      name === "NotAllowedError"
        ? "Microphone access was denied. Allow it in this browser’s site settings and try again."
        : name === "NotFoundError"
          ? "No microphone was found. Check your input device."
          : "The microphone could not start. Try Google Chrome and allow microphone access.",
    );
  });
  return {
    stop,
    cancel() {
      cancelled = true;
      controller.abort();
      cleanup();
    },
  };
}
