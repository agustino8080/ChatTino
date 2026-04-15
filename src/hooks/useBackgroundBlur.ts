import { useEffect, useRef, useState, useCallback } from 'react';
import { SelfieSegmentation, Results } from '@mediapipe/selfie_segmentation';

export function useBackgroundBlur(sourceStream: MediaStream | null) {
  const [blurredStream, setBlurredStream] = useState<MediaStream | null>(null);
  const [isEnabled, setIsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const segmentationRef = useRef<SelfieSegmentation | null>(null);
  const requestRef = useRef<number | null>(null);

  const onResults = useCallback((results: Results) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw the segmentation mask
    ctx.drawImage(results.segmentationMask, 0, 0, canvas.width, canvas.height);

    // Only keep the person (source-in)
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

    // Draw the background (destination-over)
    ctx.globalCompositeOperation = 'destination-over';
    
    // Apply blur to background
    ctx.filter = 'blur(10px)';
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
    
    ctx.restore();
  }, []);

  useEffect(() => {
    if (!isEnabled || !sourceStream) {
      setBlurredStream(null);
      return;
    }

    setIsLoading(true);
    
    const video = document.createElement('video');
    video.srcObject = sourceStream;
    video.play();
    videoRef.current = video;

    const canvas = document.createElement('canvas');
    canvasRef.current = canvas;

    const selfieSegmentation = new SelfieSegmentation({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`,
    });

    selfieSegmentation.setOptions({
      modelSelection: 1,
      selfieMode: false,
    });

    selfieSegmentation.onResults(onResults);
    segmentationRef.current = selfieSegmentation;

    const processVideo = async () => {
      if (video.readyState >= 2) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        await selfieSegmentation.send({ image: video });
      }
      if (isEnabled) {
        requestRef.current = requestAnimationFrame(processVideo);
      }
    };

    video.onloadedmetadata = () => {
      setIsLoading(false);
      processVideo();
      const stream = canvas.captureStream(30);
      setBlurredStream(stream);
    };

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      selfieSegmentation.close();
      video.pause();
      video.srcObject = null;
    };
  }, [isEnabled, sourceStream, onResults]);

  return {
    blurredStream,
    isEnabled,
    setIsEnabled,
    isLoading
  };
}
