"use client";

import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { mapProvider, openFreeMapOptions } from "@/lib/mapProvider";
import { MAP_LOAD_TIMEOUT_MS, trackMapError } from "@/lib/mapLoadHealth";

// MapLibre v6 uses a dedicated ES-module worker. Next.js 15+ emits it as a
// hashed local asset, so a separate CDN worker or public-file copy is not needed.
const workerUrl = new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString();
const options = openFreeMapOptions(mapProvider);

export default function OpenFreeMapLayer({ onError }) {
  const map = useMap();

  useEffect(() => {
    if (!options) return;
    let layer, gl, timeout, failureTask, loadingControl, transitionFrame;
    let disposed = false, reported = false;
    let errors = [];

    function stopLoading() {
      clearTimeout(timeout);
      loadingControl?.remove();
      loadingControl = null;
    }
    function fail(message = "OpenFreeMap could not load. Check your internet connection or try again. Property listings remain available.") {
      if (disposed || reported) return;
      reported = true;
      stopLoading();
      // Keep React updates and map disposal outside the renderer's event stack,
      // including synchronous WebGL/worker initialization failures.
      failureTask = setTimeout(() => {
        if (!disposed) onError?.(message);
      }, 0);
    }
    function handleError(event) {
      const result = trackMapError(errors, event?.error);
      errors = result.history;
      if (result.failed) fail();
    }
    function ready() { stopLoading(); }
    function contextLost() {
      fail("Map graphics are unavailable on this device. Try again or use the list view.");
    }
    function dispose() {
      disposed = true;
      stopLoading();
      clearTimeout(failureTask);
      if (gl) {
        gl.off("load", ready);
        gl.off("error", handleError);
        gl.off("webglcontextlost", contextLost);
      }
      if (layer && map.hasLayer(layer)) map.removeLayer(layer);
    }

    try {
      loadingControl = L.control({ position: "bottomleft" });
      loadingControl.onAdd = () => {
        const node = L.DomUtil.create("div", "rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm");
        node.setAttribute("role", "status");
        node.textContent = "Loading map…";
        L.DomEvent.disableClickPropagation(node);
        return node;
      };
      loadingControl.addTo(map);

      setWorkerUrl(workerUrl);
      layer = maplibreGL({ ...options });

      // The adapter can fail before its WebGL instance exists. Make removal
      // safe in that case so Leaflet can unregister the partially-added layer.
      const remove = layer.onRemove.bind(layer);
      layer.onRemove = instance => {
        L.Util.cancelAnimFrame(transitionFrame);
        if (layer.getMaplibreMap()) remove(instance);
        else layer.getContainer()?.remove();
      };

      // Adapter 0.1.4 schedules a transition/resize update without checking
      // whether Leaflet removed the layer before the animation frame ran.
      // Own the pending frame and recheck both renderer and layer lifetime.
      layer._transitionEnd = () => {
        L.Util.cancelAnimFrame(transitionFrame);
        transitionFrame = L.Util.requestAnimFrame(() => {
          const renderer = layer.getMaplibreMap();
          if (disposed || !map.hasLayer(layer) || !renderer) return;
          const size = layer.getSize();
          const container = layer.getContainer();
          container.style.width = `${size.x}px`;
          container.style.height = `${size.y}px`;
          renderer.resize();
          // Reset the adapter's zoom transform and synchronize its viewport.
          layer._zoomEnd();
        });
      };
      layer.addTo(map);
      gl = layer.getMaplibreMap();
      if (!gl) throw new Error("Map renderer unavailable");
      // Leaflet owns pan/zoom/clicks; the vector canvas is only a background.
      layer.getContainer().style.pointerEvents = "none";
      gl.on("load", ready);
      gl.on("error", handleError);
      gl.on("webglcontextlost", contextLost);
      timeout = setTimeout(() => fail(), MAP_LOAD_TIMEOUT_MS);
      if (gl.loaded()) ready();
    } catch {
      fail("The map renderer could not start. Try again in a browser with WebGL support, or use the available non-map options.");
    }

    return dispose;
  }, [map, onError]);

  return null;
}
