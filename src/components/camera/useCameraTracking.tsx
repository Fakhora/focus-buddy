import { useCallback, useEffect, useRef, useState } from 'react';
import type { BatteryMode } from '../../types';
import type { FaceObservation } from '../../lib/fairFocus';
import { clamp } from '../../lib/utils';

// Defaults use the public CDN; deployments can self-host these assets by
// setting the matching VITE_ variables (see .env.example).
const WASM_BASE = import.meta.env.VITE_MEDIAPIPE_WASM_URL || 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
const FACE_MODEL = import.meta.env.VITE_FACE_MODEL_URL || 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND_MODEL = import.meta.env.VITE_HAND_MODEL_URL || 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const intervals: Record<BatteryMode, number> = { performance: 40, balanced: 120, battery: 400 };

type Status = 'off' | 'starting' | 'active' | 'error';

export interface HandPointer {
  x: number;
  y: number;
  pinch: boolean;
}

interface Options {
  batteryMode: BatteryMode;
  wantHandTracking: boolean;
  onFace: (observation: FaceObservation) => void;
}

export interface Result {
  status: Status;
  error: string;
  stream: MediaStream | null;
  faceVisible: boolean | null;
  trackingAvailable: boolean;
  hand: HandPointer | null;
  start: () => Promise<void>;
  stop: () => void;
}

/** Camera frames are processed locally and are never stored, recorded or uploaded. */
export function useCameraTracking({ batteryMode, wantHandTracking, onFace }: Options): Result {
  const [status, setStatus] = useState<Status>('off');
  const [error, setError] = useState('');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [faceVisible, setFaceVisible] = useState<boolean | null>(null);
  const [trackingAvailable, setTrackingAvailable] = useState(false);
  const [hand, setHand] = useState<HandPointer | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const faceRef = useRef<import('@mediapipe/tasks-vision').FaceLandmarker | null>(null);
  const handsRef = useRef<import('@mediapipe/tasks-vision').HandLandmarker | null>(null);
  const timerRef = useRef<number | null>(null);
  const generationRef = useRef(0);
  const smoothedRef = useRef({ x: 0.5, y: 0.5 });
  const onFaceRef = useRef(onFace);
  const optionsRef = useRef({ batteryMode, wantHandTracking });
  useEffect(() => { onFaceRef.current = onFace; }, [onFace]);
  useEffect(() => { optionsRef.current = { batteryMode, wantHandTracking }; }, [batteryMode, wantHandTracking]);

  const stop = useCallback(() => {
    generationRef.current += 1;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    faceRef.current?.close();
    handsRef.current?.close();
    faceRef.current = null;
    handsRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) { videoRef.current.srcObject = null; videoRef.current = null; }
    setStream(null);
    setStatus('off');
    setFaceVisible(null);
    setTrackingAvailable(false);
    setHand(null);
    setError('');
  }, []);

  const start = useCallback(async () => {
    if (status === 'starting' || status === 'active') return;
    const generation = generationRef.current + 1;
    generationRef.current = generation;
    setStatus('starting');
    setError('');

    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser does not expose a camera API. Timer-only mode still works.');
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      if (generation !== generationRef.current) { media.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = media;
      setStream(media);

      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      video.srcObject = media;
      await video.play();
      videoRef.current = video;

      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
      faceRef.current = await vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      if (optionsRef.current.wantHandTracking) {
        handsRef.current = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      }
      if (generation !== generationRef.current) return;

      setTrackingAvailable(true);
      setStatus('active');
      let lastVideoTime = -1;
      let lastHandUpdate = 0;
      const tick = () => {
        if (generation !== generationRef.current) return;
        try {
          if (videoRef.current && video.readyState >= 2) {
            const now = Date.now();
            if (video.currentTime !== lastVideoTime) {
              lastVideoTime = video.currentTime;
              const faceResult = faceRef.current?.detectForVideo(video, now);
              const face = !!faceResult?.faceLandmarks.length;
              let yawProxy = 0;
              if (face) {
                const points = faceResult!.faceLandmarks[0];
                const left = points[234]; const right = points[454]; const nose = points[1];
                const half = (right.x - left.x) / 2 || 1;
                yawProxy = clamp((nose.x - (left.x + right.x) / 2) / half, -1, 1);
              }
              setFaceVisible(face);
              onFaceRef.current({ faceVisible: face, trackingAvailable: true, yawProxy });

              const landmarker = handsRef.current;
              if (landmarker && now - lastHandUpdate > 90) {
                lastHandUpdate = now;
                const result = landmarker.detectForVideo(video, now);
                const landmark = result.landmarks[0]?.[8];
                const thumb = result.landmarks[0]?.[4];
                if (landmark && thumb) {
                  const pinch = Math.hypot(landmark.x - thumb.x, landmark.y - thumb.y) < 0.06;
                  const target = { x: 1 - landmark.x, y: landmark.y };
                  const smoothed = {
                    x: smoothedRef.current.x + (target.x - smoothedRef.current.x) * 0.4,
                    y: smoothedRef.current.y + (target.y - smoothedRef.current.y) * 0.4,
                  };
                  smoothedRef.current = smoothed;
                  setHand({ ...smoothed, pinch });
                } else {
                  setHand(null);
                }
              }
            }
          }
        } catch {
          // A dropped frame is not evidence of anything. Stay quiet and try the next frame.
        }
        timerRef.current = window.setTimeout(tick, intervals[optionsRef.current.batteryMode]);
      };
      timerRef.current = window.setTimeout(tick, 0);
    } catch (caught) {
      if (generation !== generationRef.current) return;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setStream(null);
      setStatus('error');
      setError(caught instanceof Error ? caught.message : 'Camera or tracking could not start.');
    }
  }, [status]);

  useEffect(() => () => stop(), [stop]);

  return { status, error, stream, faceVisible, trackingAvailable, hand, start, stop };
}

export function CameraPreview({ stream, label }: { stream: MediaStream | null; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted aria-label={label} className="h-full w-full scale-x-[-1] object-cover" />;
}
