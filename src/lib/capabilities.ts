import { isDevSimActive } from './devSim.svelte';

export type CapabilityIssue =
  | 'non_phone'
  | 'insecure_context'
  | 'geolocation_unsupported'
  | 'permission_denied'
  | 'location_unavailable';

export interface CapabilityReport {
  supported: boolean;
  issue: CapabilityIssue | null;
  details: {
    isPhone: boolean;
    isSecureContext: boolean;
    hasGeolocation: boolean;
    permissionState: PermissionState | 'unknown';
  };
}

/**
 * Determines whether the browser is running on a phone-class device.
 * Does NOT assume a phone just because the viewport is narrow:
 * desktop browsers resized to a narrow width still report a fine pointer
 * and no touch support, so they will be classified as non-phone.
 */
export function detectPhoneClassDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const hasCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const hasNoHover = window.matchMedia('(hover: none)').matches;
  const hasAnyFinePointer = window.matchMedia('(any-pointer: fine)').matches;
  const maxTouchPoints = navigator.maxTouchPoints ?? 0;

  // Screen physical-CSS shortest side check helps distinguish phones from large touch laptops/tablets
  const shortestScreenEdge = Math.min(window.screen.width, window.screen.height);
  const longestScreenEdge = Math.max(window.screen.width, window.screen.height);
  const phoneSizedScreen = shortestScreenEdge <= 540 && longestScreenEdge <= 1050;

  const ua = navigator.userAgent || '';
  const mobileUa = /Android.*Mobile|iPhone|iPod|Mobile Safari|Windows Phone/i.test(ua);

  // If the primary pointer is coarse and hover is none, accept phone-sized touch devices or mobile UAs
  if (hasCoarsePointer && hasNoHover && maxTouchPoints > 0) {
    return phoneSizedScreen || mobileUa;
  }

  // Fallback for mobile browsers that report touch + mobile UA without hover:none
  if (mobileUa && maxTouchPoints > 0 && !hasAnyFinePointer) {
    return true;
  }

  return false;
}

export async function checkCapabilities(): Promise<CapabilityReport> {
  if (isDevSimActive()) {
    return {
      supported: true,
      issue: null,
      details: {
        isPhone: true,
        isSecureContext: true,
        hasGeolocation: true,
        permissionState: 'granted',
      },
    };
  }

  const isPhone = detectPhoneClassDevice();
  const isSecure = typeof window !== 'undefined' && window.isSecureContext;
  const hasGeolocation =
    typeof navigator !== 'undefined' && 'geolocation' in navigator;

  let permissionState: PermissionState | 'unknown' = 'unknown';
  if (
    hasGeolocation &&
    typeof navigator.permissions !== 'undefined' &&
    typeof navigator.permissions.query === 'function'
  ) {
    try {
      const status = await navigator.permissions.query({
        name: 'geolocation',
      });
      permissionState = status.state;
    } catch {
      permissionState = 'unknown';
    }
  }

  let issue: CapabilityIssue | null = null;
  if (!isPhone) {
    issue = 'non_phone';
  } else if (!isSecure) {
    issue = 'insecure_context';
  } else if (!hasGeolocation) {
    issue = 'geolocation_unsupported';
  } else if (permissionState === 'denied') {
    issue = 'permission_denied';
  }

  return {
    supported: issue === null,
    issue,
    details: {
      isPhone,
      isSecureContext: isSecure,
      hasGeolocation,
      permissionState,
    },
  };
}

export function getCapabilityCopy(issue: CapabilityIssue): {
  heading: string;
  explanation: string;
  nextStep: string;
} {
  switch (issue) {
    case 'non_phone':
      return {
        heading: 'Vellum Drift is built for walking with a phone',
        explanation:
          'This device looks like a desktop or non-phone browser, so the walking experience cannot start here. Vellum Drift relies on a phone you can carry outdoors with live GPS.',
        nextStep:
          'Open this address on your phone over HTTPS, then install it to your home screen to begin a walk.',
      };
    case 'insecure_context':
      return {
        heading: 'A secure HTTPS connection is required',
        explanation:
          'Browsers block GPS location on insecure connections. Vellum Drift needs a secure context to know when you stop.',
        nextStep:
          'Open Vellum Drift over HTTPS (or localhost during local testing) and reload the page.',
      };
    case 'geolocation_unsupported':
      return {
        heading: 'Location services are not available in this browser',
        explanation:
          'This browser does not expose the Geolocation API needed to follow a walk and open pages where you stop.',
        nextStep:
          'Open Vellum Drift in Safari on iOS or Chrome on Android with location services enabled.',
      };
    case 'permission_denied':
      return {
        heading: 'Location permission is turned off',
        explanation:
          'Vellum Drift needs location access while the page is open so it can place each story page on real public ground.',
        nextStep:
          'Allow location access for this site in your phone browser settings, then tap Check again.',
      };
    case 'location_unavailable':
      return {
        heading: 'Your phone could not find a location signal',
        explanation:
          'Location services appear to be disabled or unreachable right now, so a walk cannot begin.',
        nextStep:
          'Turn on Location Services on your phone, step near a window or outdoors, and tap Check again.',
      };
  }
}
