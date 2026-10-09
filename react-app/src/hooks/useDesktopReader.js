import { useEffect } from 'react';
import { desktopReaderService } from '../services/desktopReaderService';

/**
 * Custom hook to listen for live IDT-107 Desktop RFID Reader scans.
 * @param {Function} onTagScanned Callback function called with scanned tagId string
 */
export function useDesktopReader(onTagScanned) {
  useEffect(() => {
    if (typeof onTagScanned !== 'function') return undefined;
    
    const unsubscribe = desktopReaderService.subscribe((tagId) => {
      onTagScanned(tagId);
    });

    return unsubscribe;
  }, [onTagScanned]);
}
