// components/VideoCall.js
"use client";

import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const socket = io('http://localhost:3001');

export default function VideoCall() {
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const peerRef = useRef(null);
  const [room, setRoom] = useState('my-room');

  useEffect(() => {
    socket.emit('join', room);

    navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then((stream) => {
      localVideo.current.srcObject = stream;

      socket.on('user-joined', async (userId) => {
        peerRef.current = createPeer(true, stream);
      });

      socket.on('offer', async (data) => {
        peerRef.current = createPeer(false, stream);
        await peerRef.current.setRemoteDescription(new RTCSessionDescription(data.offer));
        const answer = await peerRef.current.createAnswer();
        await peerRef.current.setLocalDescription(answer);
        socket.emit('answer', { answer, room });
      });

      socket.on('answer', async (data) => {
        await peerRef.current.setRemoteDescription(new RTCSessionDescription(data.answer));
      });

      socket.on('ice-candidate', async (data) => {
        try {
          await peerRef.current.addIceCandidate(new RTCIceCandidate(data.candidate));
        } catch (e) {
          console.error('Error adding received ice candidate', e);
        }
      });
    });
  }, []);

  function createPeer(isInitiator, stream) {
    const peer = new RTCPeerConnection();

    stream.getTracks().forEach(track => peer.addTrack(track, stream));

    peer.ontrack = (event) => {
      remoteVideo.current.srcObject = event.streams[0];
    };

    peer.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('ice-candidate', { candidate: event.candidate, room });
      }
    };

    if (isInitiator) {
      peer.createOffer().then(offer => {
        peer.setLocalDescription(offer);
        socket.emit('offer', { offer, room });
      });
    }

    return peer;
  }

  return (
    <div>
      <h1>Video Call Room: {room}</h1>
      <div style={{ display: 'flex', gap: '20px' }}>
        <video ref={localVideo} autoPlay playsInline muted width="300" />
        <video ref={remoteVideo} autoPlay playsInline width="300" />
      </div>
    </div>
  );
}
