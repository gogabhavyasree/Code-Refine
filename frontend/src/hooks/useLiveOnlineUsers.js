import { useEffect, useRef, useState } from 'react';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

function getWebSocketUrl() {
  if (API_BASE_URL.startsWith('http://') || API_BASE_URL.startsWith('https://')) {
    const wsBase = API_BASE_URL.replace(/^http/, 'ws');
    return `${wsBase}/ws/online-users`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${API_BASE_URL}/ws/online-users`;
}

export function useLiveOnlineUsers(authSession) {
  const [onlineCount, setOnlineCount] = useState(0);
  const sessionRef = useRef(authSession);

  useEffect(() => {
    sessionRef.current = authSession;
  }, [authSession]);

  useEffect(() => {
    let isUnmounted = false;
    let ws = null;
    let heartbeatTimer = null;
    let reconnectTimer = null;

    // Fetch initial count over HTTP
    fetch(`${API_BASE_URL}/online-users`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isUnmounted && data && typeof data.count === 'number') {
          setOnlineCount(data.count);
        }
      })
      .catch(() => {});

    const sendHeartbeat = () => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const current = sessionRef.current;
      if (current?.accessToken) {
        ws.send(
          JSON.stringify({
            type: 'heartbeat',
            token: current.accessToken,
            email: current.user?.email || null,
          })
        );
      }
    };

    const connect = () => {
      if (isUnmounted) return;
      try {
        ws = new WebSocket(getWebSocketUrl());
      } catch {
        reconnectTimer = setTimeout(connect, 3000);
        return;
      }

      ws.onopen = () => {
        sendHeartbeat();
        heartbeatTimer = setInterval(sendHeartbeat, 5000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (typeof msg?.count === 'number') {
            setOnlineCount(msg.count);
          }
        } catch {
          // Ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        if (!isUnmounted) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connect();

    return () => {
      isUnmounted = true;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  return onlineCount;
}
