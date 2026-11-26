import React, { useEffect, useRef } from 'react';
import { CanvasObject } from '../../types';
import { kelvinToRgb } from '../../utils/colorTemperature';

interface LightingCanvasOverlayProps {
  width: number;
  height: number;
  objects: CanvasObject[];
  showLighting: boolean;
}

export const LightingCanvasOverlay: React.FC<LightingCanvasOverlayProps> = ({
  width,
  height,
  objects,
  showLighting,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear previous frame
    ctx.clearRect(0, 0, width, height);

    if (!showLighting) return;

    // Filter active light sources
    const activeLights = objects.filter((o) => o.lightConfig && o.lightConfig.enabled);
    if (activeLights.length === 0) return;

    // Use additive / screen blending for realistic illumination overlay
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    activeLights.forEach((obj) => {
      const config = obj.lightConfig!;
      const lightX = obj.x + obj.width / 2;
      const lightY = obj.y + (obj.category === 'ceiling_light' ? obj.height * 0.8 : obj.height * 0.4);

      // Light color & opacity
      const rgb = kelvinToRgb(config.temperature);
      const intensityNorm = config.intensity / 100;
      const radius = Math.max(80, (config.beamSpread / 180) * 450 * intensityNorm);

      // Depth attenuation factor (further lights have softer, slightly dimmed reach)
      const depthFactor = 1 / (1 + (obj.relativeDepth ?? 0.5) * 0.8);

      if (config.type === 'spotlight' || (config.type === 'ceiling_light' && config.beamSpread < 120)) {
        // Directional cone / beam lighting
        const dirRad = (config.direction * Math.PI) / 180;
        const spreadRad = ((config.beamSpread / 2) * Math.PI) / 180;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(lightX, lightY);
        ctx.arc(lightX, lightY, radius * depthFactor, dirRad - spreadRad, dirRad + spreadRad);
        ctx.closePath();

        const grad = ctx.createRadialGradient(lightX, lightY, 5, lightX, lightY, radius * depthFactor);
        const alpha = Math.min(0.9, 0.7 * intensityNorm * depthFactor);
        grad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`);
        grad.addColorStop(0.4, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha * 0.5})`);
        grad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);

        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      } else if (config.type === 'wall_light') {
        // Bidirectional wall sconce wash (up & down)
        [-Math.PI / 2, Math.PI / 2].forEach((dir) => {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(lightX, lightY);
          ctx.arc(lightX, lightY, radius * 0.75 * depthFactor, dir - Math.PI / 4, dir + Math.PI / 4);
          ctx.closePath();

          const grad = ctx.createRadialGradient(lightX, lightY, 4, lightX, lightY, radius * 0.75 * depthFactor);
          const alpha = Math.min(0.85, 0.65 * intensityNorm * depthFactor);
          grad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`);
          grad.addColorStop(0.5, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha * 0.4})`);
          grad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);

          ctx.fillStyle = grad;
          ctx.fill();
          ctx.restore();
        });
      } else {
        // Omnidirectional radial bloom (floor lamps, table lamps, wide chandeliers)
        const grad = ctx.createRadialGradient(lightX, lightY, 4, lightX, lightY, radius * depthFactor);
        const alpha = Math.min(0.85, 0.6 * intensityNorm * depthFactor);
        grad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`);
        grad.addColorStop(0.3, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha * 0.55})`);
        grad.addColorStop(0.7, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha * 0.2})`);
        grad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lightX, lightY, radius * depthFactor, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.restore();
  }, [width, height, objects, showLighting]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="absolute inset-0 pointer-events-none z-10"
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
};
