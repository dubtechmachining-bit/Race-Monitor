import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { DecodeHintType, BarcodeFormat } from "@zxing/library";

// Explicit format list — without this, detection of 1D formats like
// Code 39/128 is unreliable. Covers the common barcode types you're
// likely to see on tyres/parts: Code 128, Code 39, Code 93, EAN/UPC,
// ITF, Codabar, plus QR in case anything's QR-coded instead.
function buildHints() {
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.ITF,
    BarcodeFormat.CODABAR,
    BarcodeFormat.QR_CODE,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return hints;
}

export default function BarcodeScannerModal({ onDetected, onClose }) {
  const videoRef = useRef(null);
  const [error, setError] = useState("");

  // Always call whatever the latest onDetected/onClose props are, without
  // making the camera-setup effect below re-run just because the parent
  // re-rendered and handed us new function references (that was the bug
  // causing the camera to restart every ~1s — this effect now only
  // depends on the video element, not on these callbacks at all).
  const onDetectedRef = useRef(onDetected);
  useEffect(() => { onDetectedRef.current = onDetected; });

  useEffect(() => {
    const reader = new BrowserMultiFormatReader(buildHints());
    let active = true;
    let controls = null;

    reader.decodeFromVideoDevice(undefined, videoRef.current, (result, err, ctrl) => {
      if (!active) return;
      controls = ctrl;
      if (result) {
        active = false;
        onDetectedRef.current(result.getText());
      }
      // NotFoundException fires continuously while no barcode is in
      // frame — that's normal scanning behaviour, not a real error.
    }).catch(() => {
      if (active) setError("Couldn't access the camera. Check camera permissions for this site and try again.");
    });

    return () => {
      active = false;
      try { controls?.stop(); } catch (e) { /* already stopped */ }
    };
  }, []); // set up the camera exactly once per time this modal is open

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center gap-4 px-4">
      <button onClick={onClose} className="absolute top-4 right-4 text-white p-2"><X size={28} /></button>
      <div className="text-white text-sm text-center max-w-xs">Point the camera at the tyre's barcode</div>
      <video ref={videoRef} className="w-full max-w-md rounded-lg border border-[#2A2F36]" muted playsInline />
      {error && <div className="text-[#E10600] text-sm max-w-md text-center">{error}</div>}
    </div>
  );
}
