export type WakeLockStatus = 'idle' | 'active' | 'refused' | 'unsupported';

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener?(type: 'release', listener: () => void): void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
}

export class WakeLockController {
  private sentinel: WakeLockSentinelLike | null = null;
  private onChange: (status: WakeLockStatus) => void;

  constructor(onChange: (status: WakeLockStatus) => void) {
    this.onChange = onChange;
  }

  async request(): Promise<WakeLockStatus> {
    if (typeof navigator === 'undefined') {
      this.onChange('unsupported');
      return 'unsupported';
    }

    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      this.onChange('unsupported');
      return 'unsupported';
    }

    if (this.sentinel && !this.sentinel.released) {
      this.onChange('active');
      return 'active';
    }

    try {
      const sentinel = await nav.wakeLock.request('screen');
      this.sentinel = sentinel;
      sentinel.addEventListener?.('release', () => {
        if (this.sentinel === sentinel) {
          this.sentinel = null;
          this.onChange('idle');
        }
      });
      this.onChange('active');
      return 'active';
    } catch {
      this.sentinel = null;
      this.onChange('refused');
      return 'refused';
    }
  }

  async release(): Promise<void> {
    const current = this.sentinel;
    this.sentinel = null;
    if (current && !current.released) {
      try {
        await current.release();
      } catch {
        // Ignore release errors when document is already hidden
      }
    }
    this.onChange('idle');
  }
}
