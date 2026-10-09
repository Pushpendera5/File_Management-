// Desktop Reader Service (IDT-107 / USB RFID Desktop Reader Listener)
// Manages real-time WebSocket connection to local Desktop Reader Agent or Backend Event Hub

class DesktopReaderService {
  constructor() {
    this.listeners = new Set();
    this.lastScannedTag = null;
    this.socket = null;
    this.isConnected = false;
    this.init();
  }

  init() {
    // 1. Listen to Custom DOM Events (triggered by agent or keyboard wedge)
    if (typeof window !== 'undefined') {
      window.addEventListener('desktop-rfid-scan', (e) => {
        if (e.detail) {
          this.notifyListeners(String(e.detail).trim());
        }
      });
    }

    // 2. Connect to Local/Backend WebSocket for live IDT-107 Reader events
    this.connectWebSocket();
  }

  connectWebSocket() {
    try {
      // Connect to local IDT-107 agent or backend WebSocket
      const wsUrl = import.meta.env.VITE_DESKTOP_READER_WS || 'ws://localhost:8080/rfid-desktop';
      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        this.isConnected = true;
        console.log('[DesktopReader] Connected to IDT-107 Reader Service');
      };

      this.socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const tagId = data.tagId || data.epc || data.rfidTagId || data.TagId || data.Epc;
          if (tagId) {
            this.notifyListeners(String(tagId).trim());
          }
        } catch {
          // If raw text tag ID sent
          if (event.data && typeof event.data === 'string') {
            this.notifyListeners(event.data.trim());
          }
        }
      };

      this.socket.onclose = () => {
        this.isConnected = false;
        // Retry connection every 5 seconds
        setTimeout(() => this.connectWebSocket(), 5000);
      };

      this.socket.onerror = () => {
        this.isConnected = false;
      };
    } catch {
      this.isConnected = false;
    }
  }

  notifyListeners(tagId) {
    if (!tagId) return;
    this.lastScannedTag = {
      tagId,
      timestamp: new Date()
    };
    this.listeners.forEach((callback) => {
      try {
        callback(tagId);
      } catch (err) {
        console.error('[DesktopReader] Callback error:', err);
      }
    });
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  // Helper method to simulate/test a tag scan directly from UI
  simulateScan(tagId) {
    this.notifyListeners(tagId);
  }
}

export const desktopReaderService = new DesktopReaderService();
