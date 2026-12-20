// Online play. One player hosts and gets a short room code; friends join with it.
// Phones connect straight to each other (WebRTC). The free public PeerJS service is only used to find each other,
// and free public STUN servers help connections get through home routers. Nothing here costs money.
const PREFIX = 'paintballpark-v1-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export class Net {
  constructor() { this.peer = null; this.conns = new Map(); this.isHost = false; this.code = ''; this.onMessage = null; this.onLeave = null; this.onJoin = null; this.onClosed = null; }
  options() {
    const q = new URLSearchParams(location.search);
    const o = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] } };
    if (q.get('peerhost')) { o.host = q.get('peerhost'); o.port = +q.get('peerport') || 9000; o.path = q.get('peerpath') || '/'; o.secure = q.get('peersecure') === '1'; }
    return o;
  }
  available() { return typeof window.Peer === 'function'; }
  host() {
    this.isHost = true;
    return new Promise((resolve, reject) => {
      let tries = 0;
      const attempt = () => {
        const code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
        const peer = new window.Peer(PREFIX + code, this.options());
        const timer = setTimeout(() => { peer.destroy(); reject(new Error('Could not reach the matchmaking service. Check your connection.')); }, 15000);
        peer.on('open', () => { clearTimeout(timer); this.peer = peer; this.code = code; resolve(code); });
        peer.on('error', (e) => {
          clearTimeout(timer);
          if (e.type === 'unavailable-id' && tries++ < 5) { peer.destroy(); attempt(); return; }
          if (!this.peer) { peer.destroy(); reject(new Error(e.type === 'network' || e.type === 'server-error' ? 'Could not reach the matchmaking service. Check your connection.' : 'Could not start hosting (' + e.type + ').')); }
        });
        peer.on('connection', (conn) => this.attach(conn));
        peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* ignore */ } });
      };
      attempt();
    });
  }
  join(code) {
    this.isHost = false; code = code.trim().toUpperCase();
    return new Promise((resolve, reject) => {
      const peer = new window.Peer(this.options());
      const timer = setTimeout(() => { peer.destroy(); reject(new Error('Could not connect. Check the code, or try WiFi.')); }, 16000);
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
        conn.on('open', () => { clearTimeout(timer); this.peer = peer; this.code = code; this.attach(conn); resolve(); });
      });
      peer.on('error', (e) => {
        clearTimeout(timer); peer.destroy();
        reject(new Error(e.type === 'peer-unavailable' ? 'No game found with code ' + code + '.' : e.type === 'network' || e.type === 'server-error' ? 'Could not reach the matchmaking service. Check your connection.' : 'Could not connect (' + e.type + ').'));
      });
    });
  }
  attach(conn) {
    const ready = () => {
      this.conns.set(conn.peer, conn);
      conn.on('data', (d) => this.onMessage && this.onMessage(conn.peer, d));
      conn.on('close', () => { this.conns.delete(conn.peer); if (this.isHost) this.onLeave && this.onLeave(conn.peer); else this.onClosed && this.onClosed(); });
      conn.on('error', () => {});
      if (this.isHost) this.onJoin && this.onJoin(conn.peer);
    };
    if (conn.open) ready(); else conn.on('open', ready);
  }
  send(id, msg) { const c = this.conns.get(id); if (c && c.open) try { c.send(msg); } catch (e) { /* dropped */ } }
  toHost(msg) { for (const c of this.conns.values()) if (c.open) try { c.send(msg); } catch (e) { /* dropped */ } }
  broadcast(msg, except) { for (const [id, c] of this.conns) if (id !== except && c.open) try { c.send(msg); } catch (e) { /* dropped */ } }
  close() { for (const c of this.conns.values()) try { c.close(); } catch (e) { /* ignore */ } this.conns.clear(); if (this.peer) try { this.peer.destroy(); } catch (e) { /* ignore */ } this.peer = null; this.code = ''; }
}
