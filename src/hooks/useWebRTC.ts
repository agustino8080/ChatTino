import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useBackgroundBlur } from './useBackgroundBlur';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useWebRTC(roomId: string) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [isJoined, setIsJoined] = useState(false);
  const [isRoomFull, setIsRoomFull] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Array<{ message: string; senderId: string; timestamp: string; isMe: boolean }>>([]);

  const socketRef = useRef<Socket | null>(null);
  const pcs = useRef<Record<string, RTCPeerConnection>>({});
  const localStreamRef = useRef<MediaStream | null>(null);
  const iceQueues = useRef<Record<string, RTCIceCandidateInit[]>>({});

  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Background Blur Integration
  const { 
    blurredStream, 
    isEnabled: isBlurEnabled, 
    setIsEnabled: setIsBlurEnabled,
    isLoading: isBlurLoading 
  } = useBackgroundBlur(localStream);

  const activeStream = isScreenSharing 
    ? screenStreamRef.current 
    : (isBlurEnabled && blurredStream ? blurredStream : localStream);

  useEffect(() => {
    if (activeStream && isJoined) {
      const videoTrack = activeStream.getVideoTracks()[0];
      if (videoTrack) {
        (Object.values(pcs.current) as RTCPeerConnection[]).forEach(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video');
          if (sender) {
            sender.replaceTrack(videoTrack);
          }
        });
      }
    }
  }, [activeStream, isJoined, isBlurEnabled, blurredStream]);

  const cleanup = useCallback(() => {
    (Object.values(pcs.current) as RTCPeerConnection[]).forEach(pc => pc.close());
    pcs.current = {};
    
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(track => track.stop());
      screenStreamRef.current = null;
    }
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setLocalStream(null);
    setRemoteStreams({});
    setIsJoined(false);
    setIsScreenSharing(false);
    iceQueues.current = {};
  }, []);

  const sendMessage = (message: string) => {
    if (socketRef.current && roomId) {
      const data = {
        message,
        roomId,
        senderId: socketRef.current.id,
        timestamp: new Date().toISOString(),
      };
      socketRef.current.emit('chat-message', data);
      setMessages((prev) => [...prev, { ...data, isMe: true }]);
    }
  };

  const createPeerConnection = useCallback((targetId: string) => {
    if (pcs.current[targetId]) {
      pcs.current[targetId].close();
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('ice-candidate', {
          candidate: event.candidate,
          targetId,
          roomId,
        });
      }
    };

    pc.ontrack = (event) => {
      setRemoteStreams(prev => ({
        ...prev,
        [targetId]: event.streams[0]
      }));
    };

    const streamToShare = isScreenSharing ? screenStreamRef.current : localStreamRef.current;
    if (streamToShare) {
      streamToShare.getTracks().forEach((track) => {
        pc.addTrack(track, streamToShare);
      });
    }

    pcs.current[targetId] = pc;
    return pc;
  }, [roomId, isScreenSharing]);

  const processIceQueue = useCallback(async (targetId: string) => {
    const pc = pcs.current[targetId];
    if (!pc || !pc.remoteDescription) return;
    
    const queue = iceQueues.current[targetId] || [];
    while (queue.length > 0) {
      const candidate = queue.shift();
      if (candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (e) {
          console.error(`Error adding queued ice candidate for ${targetId}`, e);
        }
      }
    }
  }, []);

  const joinRoom = useCallback(async () => {
    try {
      setError(null);
      
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
          audio: true,
        });
      } catch (initialErr) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      socketRef.current = io();

      socketRef.current.on('connect', () => {
        socketRef.current?.emit('join-room', roomId);
      });

      socketRef.current.on('room-full', () => {
        setIsRoomFull(true);
        cleanup();
      });

      socketRef.current.on('all-users', async (users: string[]) => {
        for (const targetId of users) {
          const pc = createPeerConnection(targetId);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socketRef.current?.emit('offer', { offer, targetId, roomId });
        }
      });

      socketRef.current.on('user-joined', (userId: string) => {
        console.log('User joined:', userId);
      });

      socketRef.current.on('offer', async ({ offer, senderId }) => {
        const pc = createPeerConnection(senderId);
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        await processIceQueue(senderId);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socketRef.current?.emit('answer', { answer, targetId: senderId, roomId });
      });

      socketRef.current.on('answer', async ({ answer, senderId }) => {
        const pc = pcs.current[senderId];
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
          await processIceQueue(senderId);
        }
      });

      socketRef.current.on('ice-candidate', async ({ candidate, senderId }) => {
        const pc = pcs.current[senderId];
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (e) {
            console.error(`Error adding ice candidate from ${senderId}`, e);
          }
        } else {
          if (!iceQueues.current[senderId]) iceQueues.current[senderId] = [];
          iceQueues.current[senderId].push(candidate);
        }
      });

      socketRef.current.on('user-left', (userId: string) => {
        setRemoteStreams(prev => {
          const next = { ...prev };
          delete next[userId];
          return next;
        });
        if (pcs.current[userId]) {
          pcs.current[userId].close();
          delete pcs.current[userId];
        }
        delete iceQueues.current[userId];
      });

      socketRef.current.on('chat-message', (data) => {
        setMessages((prev) => [...prev, { ...data, isMe: false }]);
      });

      setIsJoined(true);
    } catch (err) {
      console.error('Error joining room:', err);
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError' || err.message.includes('Permission denied')) {
          setError('Permiso denegado: Por favor, permite el acceso a la cámara y el micrófono.');
        } else {
          setError(`Error al unirse: ${err.message}`);
        }
      } else {
        setError('Error desconocido al intentar acceder a los dispositivos.');
      }
    }
  }, [roomId, createPeerConnection, cleanup, processIceQueue]);

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) videoTrack.enabled = !videoTrack.enabled;
    }
  };

  const toggleAudio = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) audioTrack.enabled = !audioTrack.enabled;
    }
  };

  const stopScreenSharing = useCallback(() => {
    if (!localStreamRef.current) return;

    const videoTrack = localStreamRef.current.getVideoTracks()[0];
    
    (Object.values(pcs.current) as RTCPeerConnection[]).forEach(pc => {
      const sender = pc.getSenders().find(s => s.track?.kind === 'video');
      if (sender && videoTrack) sender.replaceTrack(videoTrack);
    });

    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(track => track.stop());
      screenStreamRef.current = null;
    }

    setIsScreenSharing(false);
  }, []);

  const toggleScreenSharing = async () => {
    if (!isScreenSharing) {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
          throw new Error("Tu navegador no soporta el uso compartido de pantalla o la función está desactivada.");
        }
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = stream;
        const screenTrack = stream.getVideoTracks()[0];

        (Object.values(pcs.current) as RTCPeerConnection[]).forEach(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video');
          if (sender) sender.replaceTrack(screenTrack);
        });

        screenTrack.onended = () => stopScreenSharing();
        setIsScreenSharing(true);
      } catch (err) {
        console.error('Error starting screen share:', err);
        const errorMessage = err instanceof Error ? err.message : String(err);
        if (errorMessage.includes("Permission denied") || errorMessage.includes("NotAllowedError")) {
          setError("Permiso denegado para compartir pantalla. Asegúrate de permitir el acceso en tu navegador.");
        } else {
          setError(errorMessage);
        }
        // Clear error after 5 seconds
        setTimeout(() => setError(null), 5000);
      }
    } else {
      stopScreenSharing();
    }
  };

  return {
    localStream: activeStream,
    remoteStreams,
    isJoined,
    isRoomFull,
    isScreenSharing,
    isBlurEnabled,
    isBlurLoading,
    messages,
    error,
    joinRoom,
    leaveRoom: cleanup,
    toggleVideo,
    toggleAudio,
    toggleScreenSharing,
    toggleBlur: () => setIsBlurEnabled(!isBlurEnabled),
    sendMessage,
  };
}
