/**
 * Hybrid Two-Device Partitioned Swarm Coordinator for ULTRON-OS.
 * Adapted from Colin-Brain-Trader-Sync `swarmCoordinator.ts`.
 *
 * Modes:
 *  - standalone : Offline single-device execution (default).
 *  - lan_ws     : Server-relayed LAN/Cloud WebSocket room sync.
 *  - p2p_webrtc : Server-free direct P2P via RTCDataChannel & base64url SDP handshake.
 *
 * Enforces:
 *  1. Proportional RAM sharding based on each device's MemoryBudget ceiling.
 *  2. Delta-only quantized Int8/Float16 neural weight sync (`ultron-intent-v1`).
 *  3. Idempotent deduplication by `lineageHash` so duplicate syncs never loop.
 */

import {
  computeShardedAllocation,
  detectMemoryBudget,
  MemoryBudget,
  ShardedAllocation,
} from './memoryBudget';

export type SwarmMode = 'standalone' | 'lan_ws' | 'p2p_webrtc';
export type SwarmStatus = 'offline' | 'connecting' | 'waiting_peer' | 'connected' | 'error';

export interface PeerNodeInfo {
  peerId: string;
  label: string;
  deviceClass: MemoryBudget['deviceClass'];
  ramCeilingMb: number;
  cpuCores: number;
  lastSeenTs: number;
}

export interface NeuralDeltaPacket {
  type: 'neural_delta';
  lineageHash: string;
  weightFormat: 'i8' | 'f16';
  scale: number;
  deltaValues: number[];
  samplesSeen: number;
  fromPeerId: string;
  ts: number;
}

export interface SwarmSnapshot {
  mode: SwarmMode;
  status: SwarmStatus;
  roomId: string;
  wsUrl: string;
  localPeerId: string;
  peer: PeerNodeInfo | null;
  allocation: ShardedAllocation;
  packetsSent: number;
  packetsReceived: number;
  duplicatesDropped: number;
  lastError: string | null;
}

function makePeerId(): string {
  return `ULN-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

function encodeSdpToken(desc: RTCSessionDescriptionInit): string {
  const json = JSON.stringify(desc);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeSdpToken(token: string): RTCSessionDescriptionInit {
  const clean = token.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const parsed = JSON.parse(new TextDecoder().decode(bytes)) as RTCSessionDescriptionInit;
  if (!parsed || !parsed.type || !parsed.sdp) {
    throw new Error('Invalid SDP handshake token.');
  }
  return parsed;
}

function waitForIceComplete(pc: RTCPeerConnection, timeoutMs = 4500): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    const onState = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

export class UltronSwarmCoordinator {
  public mode: SwarmMode = 'standalone';
  public status: SwarmStatus = 'offline';
  public roomId = 'ultron-main';
  public wsUrl = '';
  public readonly localPeerId = makePeerId();
  public peer: PeerNodeInfo | null = null;
  public packetsSent = 0;
  public packetsReceived = 0;
  public duplicatesDropped = 0;
  public lastError: string | null = null;

  private seenLineages = new Set<string>();
  private channel: BroadcastChannel | null = null;
  private ws: WebSocket | null = null;
  private rtcPeer: RTCPeerConnection | null = null;
  private rtcChannel: RTCDataChannel | null = null;
  private onDeltaCallback: ((pkt: NeuralDeltaPacket) => void) | null = null;
  private onChangeCallback: ((snap: SwarmSnapshot) => void) | null = null;

  constructor(
    onDelta?: (pkt: NeuralDeltaPacket) => void,
    onChange?: (snap: SwarmSnapshot) => void
  ) {
    this.onDeltaCallback = onDelta ?? null;
    this.onChangeCallback = onChange ?? null;
    this.attachBroadcastChannel();
  }

  private emit(): void {
    this.onChangeCallback?.(this.getSnapshot());
  }

  private attachBroadcastChannel(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.channel = new BroadcastChannel('ultron_swarm_bus');
      this.channel.onmessage = (event) => {
        const msg = event.data as { type?: string; payload?: unknown };
        if (msg?.type === 'peer_announce' && msg.payload) {
          const info = msg.payload as PeerNodeInfo;
          if (info.peerId !== this.localPeerId) {
            this.peer = info;
            if (this.status !== 'connected') this.status = 'connected';
            this.emit();
          }
        } else if (msg?.type === 'neural_delta' && msg.payload) {
          this.handleIncomingDelta(msg.payload as NeuralDeltaPacket);
        }
      };
    } catch {
      this.channel = null;
    }
  }

  private handleIncomingDelta(pkt: NeuralDeltaPacket): void {
    if (!pkt || pkt.fromPeerId === this.localPeerId) return;
    if (this.seenLineages.has(pkt.lineageHash)) {
      this.duplicatesDropped += 1;
      this.emit();
      return;
    }
    this.seenLineages.add(pkt.lineageHash);
    this.packetsReceived += 1;
    this.onDeltaCallback?.(pkt);
    this.emit();
  }

  public setMode(mode: SwarmMode, roomId?: string, wsUrl?: string): void {
    if (roomId) this.roomId = roomId.trim() || 'ultron-main';
    if (wsUrl !== undefined) this.wsUrl = wsUrl.trim();
    this.disconnectWs();
    if (mode !== 'p2p_webrtc') this.disconnectRtc();
    this.mode = mode;
    this.lastError = null;

    if (mode === 'standalone') {
      this.status = 'offline';
      this.peer = null;
      this.emit();
      return;
    }

    if (mode === 'p2p_webrtc') {
      this.status = 'waiting_peer';
      this.announceLocalPeer();
      this.emit();
      return;
    }

    if (mode === 'lan_ws') {
      this.connectWs();
    }
  }

  private buildLocalPeerInfo(): PeerNodeInfo {
    const budget = detectMemoryBudget();
    return {
      peerId: this.localPeerId,
      label: budget.deviceClass.toUpperCase(),
      deviceClass: budget.deviceClass,
      ramCeilingMb: budget.ramCeilingMb,
      cpuCores: budget.cpuCores,
      lastSeenTs: Date.now(),
    };
  }

  private announceLocalPeer(): void {
    const msg = { type: 'peer_announce', payload: this.buildLocalPeerInfo() };
    this.channel?.postMessage(msg);
    if (this.rtcChannel && this.rtcChannel.readyState === 'open') {
      this.rtcChannel.send(JSON.stringify(msg));
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private attachDataChannel(dc: RTCDataChannel): void {
    this.rtcChannel = dc;
    dc.onopen = () => {
      this.status = 'connected';
      this.lastError = null;
      this.announceLocalPeer();
      this.emit();
    };
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { type?: string; payload?: unknown };
        if (msg.type === 'neural_delta' && msg.payload) {
          this.handleIncomingDelta(msg.payload as NeuralDeltaPacket);
        } else if (msg.type === 'peer_announce' && msg.payload) {
          const p = msg.payload as PeerNodeInfo;
          if (p.peerId !== this.localPeerId) {
            this.peer = p;
            this.emit();
          }
        }
      } catch {
        // Ignore malformed packets
      }
    };
    dc.onclose = () => {
      if (this.mode === 'p2p_webrtc') {
        this.status = 'waiting_peer';
        this.emit();
      }
    };
  }

  private createRtcPeer(): RTCPeerConnection {
    this.disconnectRtc();
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        this.status = 'connected';
        this.lastError = null;
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        if (this.mode === 'p2p_webrtc') {
          this.status = 'waiting_peer';
        }
      }
      this.emit();
    };
    this.rtcPeer = pc;
    return pc;
  }

  public async createWebRtcOfferToken(): Promise<string> {
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC is not supported in this browser.');
    }
    this.mode = 'p2p_webrtc';
    this.status = 'connecting';
    this.lastError = null;
    this.emit();
    const pc = this.createRtcPeer();
    const dc = pc.createDataChannel(`ultron-${this.roomId}`, { ordered: true });
    this.attachDataChannel(dc);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIceComplete(pc);
    this.status = 'waiting_peer';
    this.emit();
    if (!pc.localDescription) throw new Error('Failed to generate local WebRTC offer.');
    return encodeSdpToken(pc.localDescription);
  }

  public async acceptWebRtcOfferAndCreateAnswer(offerToken: string): Promise<string> {
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC is not supported in this browser.');
    }
    const remoteOffer = decodeSdpToken(offerToken);
    if (remoteOffer.type !== 'offer') {
      throw new Error('Expected a WebRTC offer token.');
    }
    this.mode = 'p2p_webrtc';
    this.status = 'connecting';
    this.lastError = null;
    this.emit();
    const pc = this.createRtcPeer();
    pc.ondatachannel = (ev) => this.attachDataChannel(ev.channel);
    await pc.setRemoteDescription(remoteOffer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitForIceComplete(pc);
    this.emit();
    if (!pc.localDescription) throw new Error('Failed to generate local WebRTC answer.');
    return encodeSdpToken(pc.localDescription);
  }

  public async acceptWebRtcAnswer(answerToken: string): Promise<void> {
    if (!this.rtcPeer) {
      throw new Error('Generate an Offer token first before accepting an Answer.');
    }
    const remoteAnswer = decodeSdpToken(answerToken);
    if (remoteAnswer.type !== 'answer') {
      throw new Error('Expected a WebRTC answer token.');
    }
    await this.rtcPeer.setRemoteDescription(remoteAnswer);
    this.lastError = null;
    this.emit();
  }

  private disconnectRtc(): void {
    if (this.rtcChannel) {
      try {
        this.rtcChannel.close();
      } catch {
        // Ignore close errors
      }
      this.rtcChannel = null;
    }
    if (this.rtcPeer) {
      try {
        this.rtcPeer.close();
      } catch {
        // Ignore close errors
      }
      this.rtcPeer = null;
    }
  }

  private connectWs(): void {
    if (!this.wsUrl) {
      this.status = 'waiting_peer';
      this.lastError = 'Enter a WebSocket relay URL (e.g. wss://your-host/ws/swarm) or use same-browser Broadcast sync.';
      this.announceLocalPeer();
      this.emit();
      return;
    }
    try {
      this.status = 'connecting';
      this.emit();
      const ws = new WebSocket(`${this.wsUrl}${this.wsUrl.includes('?') ? '&' : '?'}room=${encodeURIComponent(this.roomId)}`);
      this.ws = ws;
      ws.onopen = () => {
        this.status = 'connected';
        this.lastError = null;
        this.announceLocalPeer();
        this.emit();
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as { type?: string; payload?: unknown };
          if (msg.type === 'neural_delta' && msg.payload) {
            this.handleIncomingDelta(msg.payload as NeuralDeltaPacket);
          } else if (msg.type === 'peer_announce' && msg.payload) {
            const p = msg.payload as PeerNodeInfo;
            if (p.peerId !== this.localPeerId) {
              this.peer = p;
              this.emit();
            }
          }
        } catch {
          // Ignore malformed payloads
        }
      };
      ws.onerror = () => {
        this.status = 'error';
        this.lastError = 'WebSocket relay unreachable — local BroadcastChannel remains active.';
        this.emit();
      };
      ws.onclose = () => {
        if (this.mode === 'lan_ws' && this.status !== 'error') {
          this.status = 'waiting_peer';
          this.emit();
        }
      };
    } catch (err) {
      this.status = 'error';
      this.lastError = err instanceof Error ? err.message : 'Unable to open WebSocket.';
      this.emit();
    }
  }

  private disconnectWs(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
  }

  public broadcastNeuralDelta(pkt: Omit<NeuralDeltaPacket, 'fromPeerId' | 'ts' | 'type'>): boolean {
    const full: NeuralDeltaPacket = {
      type: 'neural_delta',
      fromPeerId: this.localPeerId,
      ts: Date.now(),
      ...pkt,
    };
    this.seenLineages.add(full.lineageHash);
    let sent = false;
    if (this.channel) {
      this.channel.postMessage({ type: 'neural_delta', payload: full });
      sent = true;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'neural_delta', payload: full }));
      sent = true;
    }
    if (this.rtcChannel && this.rtcChannel.readyState === 'open') {
      this.rtcChannel.send(JSON.stringify({ type: 'neural_delta', payload: full }));
      sent = true;
    }
    if (sent) {
      this.packetsSent += 1;
      this.emit();
    }
    return sent;
  }

  public getSnapshot(): SwarmSnapshot {
    const budget = detectMemoryBudget();
    return {
      mode: this.mode,
      status: this.status,
      roomId: this.roomId,
      wsUrl: this.wsUrl,
      localPeerId: this.localPeerId,
      peer: this.peer,
      allocation: computeShardedAllocation(
        budget.ramCeilingMb,
        this.peer?.ramCeilingMb ?? null,
        100
      ),
      packetsSent: this.packetsSent,
      packetsReceived: this.packetsReceived,
      duplicatesDropped: this.duplicatesDropped,
      lastError: this.lastError,
    };
  }

  public dispose(): void {
    this.disconnectWs();
    this.disconnectRtc();
    this.channel?.close();
    this.channel = null;
  }
}
