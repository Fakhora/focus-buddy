import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  api, type ScreenEvent, type ScreenShareState, type ScreenSignal,
} from '../../lib/api';

/**
 * Browser-native screen capture with authenticated WebRTC signaling.
 * Host candidates only by default: no third-party STUN/TURN is contacted and no
 * frame is uploaded, recorded or stored. Cross-network reliability needs a
 * separately configured TURN service; this app never guesses one.
 */
export function useScreenShare(roomId: string | null, userId: string | undefined) {
  const [share, setShare] = useState<ScreenShareState | null>(null);
  const [sharing, setSharing] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [warningOpen, setWarningOpen] = useState(false);
  const [error, setError] = useState('');

  const shareRef = useRef<ScreenShareState | null>(null);
  const sharingRef = useRef(false);
  const viewingRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const ownerPcsRef = useRef(new Map<string, RTCPeerConnection>());
  const viewerPcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef(new Map<string, Record<string, unknown>[]>());
  const stopSharingRef = useRef<() => Promise<void>>(async () => {});

  const updateShare = useCallback((next: ScreenShareState | null) => {
    shareRef.current = next;
    setShare(next);
  }, []);

  const stopAll = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    sharingRef.current = false;
    setSharing(false);
    for (const pc of ownerPcsRef.current.values()) pc.close();
    ownerPcsRef.current.clear();
    viewerPcRef.current?.close();
    viewerPcRef.current = null;
    viewingRef.current = false;
    setViewing(false);
    setRemoteStream(null);
    pendingIceRef.current.clear();
  }, []);

  useEffect(() => () => {
    if (sharingRef.current && roomId) void api.stopScreenShare(roomId);
    stopAll();
  }, [roomId, stopAll]);

  const startSharing = useCallback(async () => {
    setWarningOpen(false);
    setError('');
    if (!roomId || !navigator.mediaDevices?.getDisplayMedia) {
      setError('Screen sharing is not available in this browser.');
      return;
    }
    try {
      // Must run directly from the user's click for the native picker.
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const result = await api.startScreenShare(roomId);
      if (!result.ok || !result.data?.share) {
        stream.getTracks().forEach((track) => track.stop());
        setError(result.error || 'Could not start screen sharing.');
        return;
      }
      localStreamRef.current = stream;
      sharingRef.current = true;
      setSharing(true);
      updateShare(result.data.share);
      const track = stream.getVideoTracks()[0];
      if (track) track.onended = () => { void stopSharingRef.current(); };
    } catch {
      setError('Screen sharing was cancelled or permission was denied.');
    }
  }, [roomId, updateShare]);

  const stopSharing = useCallback(async () => {
    if (roomId && (sharingRef.current || shareRef.current?.ownerId === userId)) {
      await api.stopScreenShare(roomId);
    }
    stopAll();
    updateShare(null);
    setError('');
  }, [roomId, userId, stopAll, updateShare]);
  stopSharingRef.current = stopSharing;

  const signal = useCallback(async (to: string, type: 'offer' | 'answer' | 'ice', payload: Record<string, unknown>) => {
    if (!roomId) return;
    const result = await api.signalScreenShare(roomId, to, type, payload);
    if (!result.ok) setError(result.error || 'Could not deliver a signaling message.');
  }, [roomId]);

  const flushIce = useCallback(async (peerId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(peerId) ?? [];
    pendingIceRef.current.delete(peerId);
    for (const candidate of queued) {
      try { await pc.addIceCandidate(candidate as RTCIceCandidateInit); } catch { /* candidate may be stale */ }
    }
  }, []);

  const createPc = useCallback((peerId: string) => {
    const pc = new RTCPeerConnection({ iceServers: [] });
    pc.onicecandidate = (event) => {
      if (event.candidate) void signal(peerId, 'ice', { candidate: event.candidate.toJSON() });
    };
    return pc;
  }, [signal]);

  const viewShare = useCallback(async () => {
    const owner = shareRef.current;
    if (!owner || !userId) return;
    setError('');
    viewingRef.current = true;
    setViewing(true);
    const pc = createPc(owner.ownerId);
    viewerPcRef.current = pc;
    pc.ontrack = (event) => setRemoteStream(event.streams[0] ?? new MediaStream([event.track]));
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        viewerPcRef.current?.close();
        viewerPcRef.current = null;
        viewingRef.current = false;
        setViewing(false);
        setRemoteStream(null);
      }
    };
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await signal(owner.ownerId, 'offer', { type: offer.type, sdp: offer.sdp });
    } catch {
      pc.close();
      viewerPcRef.current = null;
      viewingRef.current = false;
      setViewing(false);
      setError('Could not view the shared screen.');
    }
  }, [createPc, signal, userId]);

  const dismissView = useCallback(() => {
    viewerPcRef.current?.close();
    viewerPcRef.current = null;
    viewingRef.current = false;
    setViewing(false);
    setRemoteStream(null);
    pendingIceRef.current.delete(shareRef.current?.ownerId ?? '');
  }, []);

  const handleSignal = useCallback(async (incoming: ScreenSignal) => {
    // Defense in depth: even if a malformed event arrives, it is not ours.
    if (incoming.to !== userId) return;
    const peerId = incoming.from;

    if (sharingRef.current || shareRef.current?.ownerId === userId) {
      const stream = localStreamRef.current;
      if (!stream) return;
      if (incoming.type === 'offer') {
        ownerPcsRef.current.get(peerId)?.close();
        pendingIceRef.current.delete(peerId);
        const pc = createPc(peerId);
        for (const track of stream.getTracks()) pc.addTrack(track, stream);
        ownerPcsRef.current.set(peerId, pc);
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
            ownerPcsRef.current.delete(peerId);
            pc.close();
          }
        };
        await pc.setRemoteDescription(incoming.payload as unknown as RTCSessionDescriptionInit);
        await flushIce(peerId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await signal(peerId, 'answer', { type: answer.type, sdp: answer.sdp });
        return;
      }
      const pc = ownerPcsRef.current.get(peerId);
      if (!pc) return;
      if (incoming.type === 'ice') {
        if (pc.remoteDescription) {
          try { await pc.addIceCandidate(incoming.payload.candidate as RTCIceCandidateInit); } catch { /* stale */ }
        } else {
          pendingIceRef.current.set(peerId, [...(pendingIceRef.current.get(peerId) ?? []), incoming.payload]);
        }
      }
      return;
    }

    const pc = viewerPcRef.current;
    if (!pc || peerId !== shareRef.current?.ownerId) return;
    if (incoming.type === 'answer') {
      await pc.setRemoteDescription(incoming.payload as unknown as RTCSessionDescriptionInit);
      await flushIce(peerId, pc);
    } else if (incoming.type === 'ice') {
      if (pc.remoteDescription) {
        try { await pc.addIceCandidate(incoming.payload.candidate as RTCIceCandidateInit); } catch { /* stale */ }
      } else {
        pendingIceRef.current.set(peerId, [...(pendingIceRef.current.get(peerId) ?? []), incoming.payload]);
      }
    }
  }, [createPc, flushIce, signal, userId]);

  const handleScreenEvent = useCallback((event: ScreenEvent) => {
    if (event.type === 'start' && event.ownerId) {
      updateShare({
        ownerId: event.ownerId,
        displayName: event.displayName ?? 'Buddy',
        startedAt: event.at,
      });
      return;
    }
    stopAll();
    updateShare(null);
    setWarningOpen(false);
  }, [stopAll, updateShare]);

  const restoreShare = useCallback(async () => {
    if (!roomId) return;
    const result = await api.screenShare(roomId);
    if (result.ok && result.data?.share) updateShare(result.data.share);
  }, [roomId, updateShare]);

  const openWarning = useCallback(() => setWarningOpen(true), []);
  const closeWarning = useCallback(() => setWarningOpen(false), []);
  const clearError = useCallback(() => setError(''), []);

  // A stable object matters: room loading and SSE subscriptions depend on it.
  return useMemo(() => ({
    share, sharing, viewing, remoteStream, warningOpen, error,
    openWarning, closeWarning, startSharing, stopSharing, viewShare, dismissView,
    handleSignal, handleScreenEvent, restoreShare, clearError,
  }), [
    share, sharing, viewing, remoteStream, warningOpen, error,
    openWarning, closeWarning, startSharing, stopSharing, viewShare, dismissView,
    handleSignal, handleScreenEvent, restoreShare, clearError,
  ]);
}
