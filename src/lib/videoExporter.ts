export function downloadHtmlFile(html: string, filenameBase: string): void {
  const safeName = filenameBase.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'animation';
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

function waitFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    let left = count;
    const step = () => {
      left -= 1;
      if (left <= 0) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

export interface ExportVideoOptions {
  iframe: HTMLIFrameElement;
  duration: number;
  fps?: number;
  filenameBase: string;
  seekFrame: (time: number) => void;
  onProgress: (fraction: number) => void;
}

export async function exportIframeCanvasToWebM(options: ExportVideoOptions): Promise<void> {
  const { iframe, duration, fps = 30, filenameBase, seekFrame, onProgress } = options;
  const win = iframe.contentWindow;
  const doc = iframe.contentDocument;
  if (!win || !doc) {
    throw new Error('Preview frame is not ready yet.');
  }

  const canvas = doc.querySelector('canvas');
  if (!canvas || typeof canvas.captureStream !== 'function') {
    throw new Error(
      'This style renders with HTML/SVG rather than a canvas. Use "Download HTML" or switch to Code mode to export WebM video directly.',
    );
  }

  const mimeType = getSupportedMimeType();
  if (!mimeType) {
    throw new Error('Your browser does not support WebM video recording (MediaRecorder).');
  }

  const stream = canvas.captureStream(0);
  const videoTrack = stream.getVideoTracks()[0] as MediaStreamTrack & {
    requestFrame?: () => void;
  };
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 6_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    recorder.onerror = () => reject(new Error('Video recording failed.'));
  });

  recorder.start();
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const frameIntervalMs = 1000 / fps;

  for (let i = 0; i <= totalFrames; i++) {
    const t = Math.min(duration, i / fps);
    seekFrame(t);
    await waitFrames(1);
    if (typeof videoTrack?.requestFrame === 'function') {
      videoTrack.requestFrame();
    }
    await new Promise((r) => setTimeout(r, Math.max(10, frameIntervalMs * 0.6)));
    onProgress(i / totalFrames);
  }

  recorder.stop();
  const blob = await stopPromise;
  stream.getTracks().forEach((tr) => tr.stop());

  const safeName =
    filenameBase.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'animation';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.webm`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
