import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Checks (and requests) the camera and location access that on-site QR
 * check-in needs, and gets a fresh location fix each time.
 *
 * Browsers only let a page *ask* for these; if the user has blocked them,
 * only the user can re-enable them in browser/site settings. So this hook
 * reports exactly what's missing, and the UI blocks scanning until both are on.
 */

export type PermissionStatus =
  | "checking"
  | "granted"
  | "denied" // user or browser blocked it
  | "unavailable" // no camera / no GPS / camera in use / timed out
  | "insecure"; // page isn't HTTPS or localhost, so the browser refuses

export interface CheckInPermissions {
  camera: PermissionStatus;
  cameraDetail: string;
  location: PermissionStatus;
  locationDetail: string;
  coords: { latitude: number; longitude: number } | null;
  /** Accuracy of the location fix in metres (lower is better). */
  accuracy: number | null;
  ready: boolean;
  recheck: () => void;
}

const checkCamera = async (): Promise<{ status: PermissionStatus; detail: string }> => {
  if (!window.isSecureContext) {
    return {
      status: "insecure",
      detail: "The camera only works on a secure (https://) connection.",
    };
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return { status: "unavailable", detail: "This browser can't use the camera." };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
    });
    // We only needed the permission; the scanner opens its own stream.
    stream.getTracks().forEach((track) => track.stop());
    return { status: "granted", detail: "" };
  } catch (error) {
    const name = (error as DOMException)?.name;
    if (name === "NotAllowedError" || name === "SecurityError") {
      return { status: "denied", detail: "Camera access is blocked for this site." };
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
      return { status: "unavailable", detail: "No camera was found on this device." };
    }
    if (name === "NotReadableError" || name === "AbortError") {
      return {
        status: "unavailable",
        detail: "The camera is being used by another app. Close it and try again.",
      };
    }
    return { status: "unavailable", detail: "The camera couldn't be started." };
  }
};

const checkLocation = (): Promise<{
  status: PermissionStatus;
  detail: string;
  coords: { latitude: number; longitude: number } | null;
  accuracy: number | null;
}> =>
  new Promise((resolve) => {
    if (!window.isSecureContext) {
      resolve({
        status: "insecure",
        detail: "Location only works on a secure (https://) connection.",
        coords: null,
        accuracy: null,
      });
      return;
    }
    if (!navigator.geolocation) {
      resolve({
        status: "unavailable",
        detail: "This browser can't share your location.",
        coords: null,
        accuracy: null,
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          status: "granted",
          detail: "",
          coords: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
          accuracy: Number.isFinite(position.coords.accuracy)
            ? position.coords.accuracy
            : null,
        }),
      (error) =>
        resolve({
          status: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable",
          detail:
            error.code === error.PERMISSION_DENIED
              ? "Location access is blocked for this site."
              : error.code === error.TIMEOUT
                ? "Getting your location took too long. Move near a window or turn on GPS, then try again."
                : "Your location couldn't be found. Turn on location services, then try again.",
          coords: null,
          accuracy: null,
        }),
      // Always a fresh, precise fix: a cached one could be from somewhere else.
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });

export const useCheckInPermissions = (enabled: boolean): CheckInPermissions => {
  const [camera, setCamera] = useState<PermissionStatus>("checking");
  const [cameraDetail, setCameraDetail] = useState("");
  const [location, setLocation] = useState<PermissionStatus>("checking");
  const [locationDetail, setLocationDetail] = useState("");
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const runId = useRef(0);

  const run = useCallback(async () => {
    const id = ++runId.current;
    setCamera("checking");
    setLocation("checking");
    // Ask one at a time so the browser shows one prompt after the other.
    const cam = await checkCamera();
    if (id !== runId.current) return;
    setCamera(cam.status);
    setCameraDetail(cam.detail);

    const loc = await checkLocation();
    if (id !== runId.current) return;
    setLocation(loc.status);
    setLocationDetail(loc.detail);
    setCoords(loc.coords);
    setAccuracy(loc.accuracy);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void run();
    return () => {
      runId.current++;
    };
  }, [enabled, run]);

  // Re-check automatically if the user changes a permission in site settings.
  useEffect(() => {
    if (!enabled || !navigator.permissions?.query) return;
    const cleanups: (() => void)[] = [];
    (["camera", "geolocation"] as const).forEach((name) => {
      navigator.permissions
        .query({ name: name as PermissionName })
        .then((status) => {
          const onChange = () => void run();
          status.addEventListener("change", onChange);
          cleanups.push(() => status.removeEventListener("change", onChange));
        })
        .catch(() => {
          // Some browsers (e.g. Firefox for camera) don't support this query.
        });
    });
    return () => cleanups.forEach((fn) => fn());
  }, [enabled, run]);

  return {
    camera,
    cameraDetail,
    location,
    locationDetail,
    coords,
    accuracy,
    ready: camera === "granted" && location === "granted" && coords !== null,
    recheck: () => void run(),
  };
};
