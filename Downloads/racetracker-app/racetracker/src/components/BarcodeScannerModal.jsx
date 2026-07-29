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
  // re-rendered and handed us new function references.
  const onDetectedRef = useRef(onDetected);
  useEffect(() => { onDetectedRef.current = onDetected; });

  useEffect(() => {
    let active = true;
    let stream = null;
    let controls = null;
    const reader = new BrowserMultiFormatReader(buildHints());

    // Requesting the camera ourselves (rather than letting the library's
    // decodeFromVideoDevice manage acquisition) — some mobile browsers were
    // re-prompting for permission repeatedly with the library-managed
    // approach. Explicit control here + guaranteed track cleanup on close
    // avoids that.
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (mediaStream) => {
        if (!active) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});

        controls = await reader.decodeFromStream(stream, videoRef.current, (result) => {
          if (!active) return;
          if (result) {
            active = false;
            onDetectedRef.current(result.getText());
          }
          // NotFoundException fires continuously while no barcode is in
          // frame — that's normal scanning behaviour, not a real error.
        });
      })
      .catch(() => {
        if (active) setError("Couldn't access the camera. Check camera permissions for this site and try again.");
      });

    return () => {
      active = false;
      try { controls?.stop(); } catch (e) { /* already stopped */ }
      // Fully release the camera hardware — without this, some browsers
      // treat the device as still "in use" and misbehave on the next scan.
      stream?.getTracks().forEach((t) => t.stop());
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
