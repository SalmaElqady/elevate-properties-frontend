import { useEffect, useRef, useState } from 'react';

export default function CallMedia({ callId, channel, isCaller, sendSignal }) {
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const [status, setStatus] = useState('Waiting for camera and microphone…');
  const [error, setError] = useState('');

  useEffect(() => {
    let stopped = false;
    let localStream;
    let readyTimer;
    let attempts = 0;
    let signalQueue = Promise.resolve();
    const pendingCandidates = [];
    const peer = new RTCPeerConnection();

    function reportError(error) {
      if (!stopped) setError(error.message || 'Could not connect the video call.');
    }

    async function setRemoteDescription(signal) {
      const sdp = signal.sdp.endsWith('\r\n') ? signal.sdp : `${signal.sdp}\r\n`;
      await peer.setRemoteDescription({ type: signal.type, sdp });

      for (const candidate of pendingCandidates.splice(0)) {
        await peer.addIceCandidate(candidate);
      }
    }

    async function sendDescription(description) {
      await peer.setLocalDescription(description);
      await sendSignal(callId, {
        type: peer.localDescription.type,
        sdp: peer.localDescription.sdp,
      });
    }

    async function receiveSignal({ call_id, signal }) {
      if (stopped || String(call_id) !== String(callId)) return;

      switch (signal.type) {
        case 'ready':
          if (isCaller && localStream && !peer.localDescription) {
            await sendDescription(await peer.createOffer());
          }
          break;
        case 'offer':
          if (!isCaller && !peer.remoteDescription) {
            window.clearInterval(readyTimer);
            await setRemoteDescription(signal);
            await sendDescription(await peer.createAnswer());
          }
          break;
        case 'answer':
          if (isCaller && !peer.remoteDescription) {
            await setRemoteDescription(signal);
          }
          break;
        case 'ice':
          if (peer.remoteDescription) {
            await peer.addIceCandidate(signal.candidate);
          } else {
            pendingCandidates.push(signal.candidate);
          }
          break;
        default:
          break;
      }
    }

    function sendReady() {
      if (++attempts > 20) {
        window.clearInterval(readyTimer);
        reportError(new Error('Could not connect. End the call and try again.'));
        return;
      }

      void sendSignal(callId, { type: 'ready' }).catch(reportError);
    }

    channel.listen('.video-call.signal', (message) => {
      signalQueue = signalQueue.then(() => receiveSignal(message)).catch(reportError);
    });

    peer.onicecandidate = ({ candidate }) => {
      if (!stopped && candidate?.candidate) {
        void sendSignal(callId, {
          type: 'ice',
          candidate: candidate.toJSON(),
        }).catch(reportError);
      }
    };

    peer.ontrack = ({ streams }) => {
      if (remoteVideo.current && streams[0]) {
        remoteVideo.current.srcObject = streams[0];
      }
    };

    peer.onconnectionstatechange = () => {
      if (stopped) return;
      if (peer.connectionState === 'connected') {
        setStatus('Connected');
        setError('');
      }
      if (peer.connectionState === 'disconnected') {
        setStatus('Connection interrupted');
      }
      if (peer.connectionState === 'failed') {
        reportError(new Error('Connection failed. End the call and try again.'));
      }
    };

    async function startMedia() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (stopped) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        localStream = stream;
        localVideo.current.srcObject = stream;
        stream.getTracks().forEach((track) => peer.addTrack(track, stream));
        setStatus('Connecting…');

        if (!isCaller) {
          readyTimer = window.setInterval(sendReady, 1500);
          sendReady();
        }
      } catch (error) {
        reportError(error);
      }
    }

    void startMedia();

    return () => {
      stopped = true;
      window.clearInterval(readyTimer);
      channel.stopListening('.video-call.signal');
      localStream?.getTracks().forEach((track) => track.stop());
      peer.close();
    };
  }, [callId, channel, isCaller, sendSignal]);

  
  return (
    <div className="video-call-media">
      <p className="video-call-status" role="status">{status}</p>

      <div className="video-call-stage">
        <video
          className="video-call-remote"
          ref={remoteVideo}
          autoPlay
          playsInline
          controls
          aria-label="Remote video"
        />
        <video
          className="video-call-preview"
          ref={localVideo}
          autoPlay
          playsInline
          muted
          aria-label="Your camera"
        />
      </div>

      {error && <p className="login-error" role="alert">{error}</p>}
    </div>
  );
}