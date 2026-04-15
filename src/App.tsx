/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { useWebRTC } from "./hooks/useWebRTC";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  Video, 
  VideoOff, 
  Mic, 
  MicOff, 
  PhoneOff, 
  PhoneCall, 
  Copy, 
  Check,
  User,
  Settings,
  Monitor,
  Maximize2,
  Minimize2,
  Sparkles,
  Loader2,
  Pin,
  PinOff
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "@/lib/utils";

export default function App() {
  const [roomId, setRoomId] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [isCallEnded, setIsCallEnded] = useState(false);

  const {
    localStream,
    remoteStreams,
    isJoined,
    isRoomFull,
    isScreenSharing,
    isBlurEnabled,
    isBlurLoading,
    messages,
    error,
    joinRoom,
    leaveRoom,
    toggleVideo,
    toggleAudio,
    toggleScreenSharing,
    toggleBlur,
    sendMessage,
  } = useWebRTC(roomId || "default-room");

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, isScreenSharing]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const room = params.get("room");
    if (room) {
      setRoomId(room);
    }
  }, []);

  const handleCopyRoomId = () => {
    // Robust URL detection for AI Studio environment
    let baseUrl = window.location.origin + window.location.pathname;
    
    // If we are inside an iframe on ai.studio, the origin might be wrong for sharing
    // We try to use the current URL but strip any editor-specific params if possible
    const inviteUrl = `${baseUrl}?room=${encodeURIComponent(roomId || "default-room")}`;
    
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }).catch(err => {
      console.error("Error al copiar:", err);
      // Fallback if clipboard API fails
      const textArea = document.createElement("textarea");
      textArea.value = inviteUrl;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
      } catch (e) {
        alert("No se pudo copiar el enlace. Por favor, cópialo manualmente: " + inviteUrl);
      }
      document.body.removeChild(textArea);
    });
  };

  const handleToggleVideo = () => {
    toggleVideo();
    setVideoEnabled(!videoEnabled);
  };

  const handleToggleAudio = () => {
    toggleAudio();
    setAudioEnabled(!audioEnabled);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (chatMessage.trim()) {
      sendMessage(chatMessage);
      setChatMessage("");
    }
  };

  const handleLeaveRoom = () => {
    if (window.confirm("¿Estás seguro de que quieres finalizar la llamada?")) {
      leaveRoom();
      setPinnedId(null);
      setIsCallEnded(true);
    }
  };

  const remoteStreamCount = Object.keys(remoteStreams).length;

  if (isCallEnded) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center p-6 font-sans">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md text-center space-y-8"
        >
          <div className="mx-auto w-20 h-20 bg-destructive/10 rounded-[40px] flex items-center justify-center">
            <PhoneOff className="w-10 h-10 text-destructive" />
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black tracking-tighter text-foreground uppercase">Llamada Finalizada</h2>
            <p className="text-muted-foreground font-medium">Has salido de la sala correctamente.</p>
          </div>
          <Button 
            className="w-full py-7 rounded-2xl text-lg font-bold uppercase tracking-wider bg-primary text-primary-foreground hover:opacity-90"
            onClick={() => setIsCallEnded(false)}
          >
            Volver a Inicio
          </Button>
        </motion.div>
      </div>
    );
  }

  if (!isJoined) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6 font-sans">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="w-full max-w-md"
        >
          <Card className="border-border bg-card shadow-2xl overflow-hidden rounded-[32px]">
            <div className="h-1.5 bg-primary w-full" />
            <CardHeader className="space-y-2 pt-10 pb-6 text-center">
              <div className="mx-auto w-16 h-16 bg-primary/10 rounded-3xl flex items-center justify-center mb-2">
                <Video className="w-8 h-8 text-primary" />
              </div>
              <CardTitle className="text-3xl font-extrabold tracking-tighter text-foreground uppercase">DuoStream</CardTitle>
              <CardDescription className="text-muted-foreground font-medium">
                Videochat privado con diseño Bento
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pb-10 px-8">
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground ml-1">
                  Identificador de Sala
                </label>
                <input
                  type="text"
                  placeholder="mi-sala-privada"
                  className="w-full px-5 py-4 rounded-2xl bg-secondary/50 border border-border focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all font-mono text-sm text-foreground placeholder:text-muted-foreground/50"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                />
              </div>
              <Button 
                className="w-full py-7 rounded-2xl text-lg font-bold uppercase tracking-wider shadow-xl shadow-primary/10 hover:shadow-primary/20 transition-all bg-primary text-primary-foreground hover:opacity-90"
                onClick={joinRoom}
              >
                <PhoneCall className="mr-3 w-5 h-5" />
                Iniciar Llamada
              </Button>
              <p className="text-[10px] text-center text-muted-foreground/60 font-medium leading-relaxed">
                Al unirte, podrás invitar a otros compartiendo un enlace directo a esta sala.
              </p>
              
              <div className="pt-4 border-t border-border/50">
                <div className="bg-secondary/30 rounded-2xl p-4 space-y-2">
                  <p className="text-[9px] font-black uppercase tracking-widest text-primary/70">Tip de Conexión</p>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Para que otros se unan, asegúrate de compartir el <b>Enlace de Invitación</b> que aparece dentro de la sala. Si estás en modo edición, usa el botón "Compartir" de la plataforma.
                  </p>
                </div>
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }} 
                  animate={{ opacity: 1, y: 0 }} 
                  className="text-destructive text-xs font-bold bg-destructive/10 p-4 rounded-2xl border border-destructive/20 space-y-2"
                >
                  <p className="text-center uppercase tracking-wider">{error}</p>
                  <div className="pt-2 border-t border-destructive/10 text-[10px] font-medium text-muted-foreground normal-case leading-tight">
                    <p>• Haz clic en el icono del candado 🔒 en la barra de direcciones.</p>
                    <p>• Asegúrate de que Cámara y Micrófono estén en "Permitir".</p>
                    <p>• Recarga la página después de cambiar los ajustes.</p>
                  </div>
                </motion.div>
              )}
              {isRoomFull && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-destructive text-xs text-center font-bold bg-destructive/10 p-3 rounded-xl border border-destructive/20">
                  SALA LLENA (MÁX. 4)
                </motion.p>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="fixed inset-0 bg-background text-foreground p-6 flex flex-col gap-6 font-sans overflow-hidden">
        {/* Header Section */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="text-2xl font-black tracking-tighter text-primary uppercase">DuoStream</div>
            <div className="bg-primary/10 border border-primary/30 text-primary px-4 py-1.5 rounded-full text-[10px] font-bold flex items-center gap-2 tracking-widest uppercase">
              <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
              En Vivo
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="bg-secondary/50 border-border text-muted-foreground font-mono px-3 py-1 rounded-lg text-[10px]">
              ID: {roomId || "default-room"}
            </Badge>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="icon" className="rounded-xl border-border bg-card hover:bg-secondary" onClick={handleCopyRoomId}>
                  {isCopied ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Copiar enlace de invitación</p>
              </TooltipContent>
            </Tooltip>
            <Button variant="outline" size="icon" className="rounded-xl border-border bg-card hover:bg-secondary" onClick={toggleFullscreen}>
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </Button>
          </div>
        </header>

        {/* Bento Grid Layout */}
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_320px] grid-rows-[1fr_auto] lg:grid-rows-[1fr_120px] gap-6 overflow-hidden">
          
          {/* Main Video Card */}
          <div className="card bg-card border border-border rounded-[32px] relative overflow-hidden flex items-center justify-center shadow-2xl">
            <div className="absolute top-6 left-6 z-20 flex gap-2">
              <div className="bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider text-white/70">Encriptado</div>
              <div className="bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider text-white/70">HD 1080p</div>
            </div>

            <div className={cn(
              "w-full h-full p-4 grid gap-4 transition-all duration-500",
              pinnedId ? "grid-cols-1" : (
                remoteStreamCount === 0 ? "flex items-center justify-center" :
                remoteStreamCount === 1 ? "grid-cols-1" :
                remoteStreamCount === 2 ? "grid-cols-2" :
                "grid-cols-2 grid-rows-2"
              )
            )}>
              <AnimatePresence mode="popLayout">
                {remoteStreamCount === 0 ? (
                  <motion.div 
                    key="waiting"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center justify-center text-muted-foreground max-w-xs text-center"
                  >
                    <div className="w-24 h-24 rounded-[40px] bg-secondary flex items-center justify-center mb-6 shadow-inner">
                      <User className="w-12 h-12 opacity-20" />
                    </div>
                    <p className="text-xs font-black tracking-[0.2em] uppercase opacity-40 mb-4">Esperando conexión...</p>
                    <p className="text-[10px] mb-6 opacity-60 leading-relaxed">Comparte este enlace con alguien para que se una a tu sala privada.</p>
                    <Button 
                      variant="outline" 
                      className="rounded-xl border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-widest px-6"
                      onClick={handleCopyRoomId}
                    >
                      {isCopied ? (
                        <><Check className="w-3 h-3 mr-2" /> Enlace Copiado</>
                      ) : (
                        <><Copy className="w-3 h-3 mr-2" /> Copiar Enlace de Invitación</>
                      )}
                    </Button>
                  </motion.div>
                ) : (
                  pinnedId ? (
                    <RemoteVideo 
                      key={pinnedId} 
                      stream={remoteStreams[pinnedId]} 
                      id={pinnedId} 
                      isPinned={true}
                      onTogglePin={() => setPinnedId(null)}
                    />
                  ) : (
                    (Object.entries(remoteStreams) as [string, MediaStream][]).map(([id, stream]) => (
                      <RemoteVideo 
                        key={id} 
                        stream={stream} 
                        id={id} 
                        onTogglePin={() => setPinnedId(id)}
                      />
                    ))
                  )
                )}
              </AnimatePresence>
            </div>

            {/* If pinned, show others in a small strip */}
            {pinnedId && remoteStreamCount > 1 && (
              <div className="absolute bottom-6 left-6 right-6 flex gap-3 overflow-x-auto pb-2 z-40">
                {(Object.entries(remoteStreams) as [string, MediaStream][])
                  .filter(([id]) => id !== pinnedId)
                  .map(([id, stream]) => (
                    <div key={id} className="w-32 h-20 flex-shrink-0 cursor-pointer" onClick={() => setPinnedId(id)}>
                      <RemoteVideo stream={stream} id={id} isMini />
                    </div>
                  ))}
              </div>
            )}

            {/* Local Video (Floating inside main card) */}
            <motion.div 
              drag
              dragConstraints={{ left: -400, right: 400, top: -300, bottom: 300 }}
              className="absolute top-6 right-6 w-40 h-56 md:w-56 md:h-40 rounded-2xl overflow-hidden bg-secondary border-2 border-white/10 shadow-2xl z-30 cursor-move group"
            >
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  "w-full h-full object-cover",
                  !videoEnabled && "hidden"
                )}
              />
              {!videoEnabled && (
                <div className="absolute inset-0 flex items-center justify-center bg-secondary">
                  <VideoOff className="w-8 h-8 text-muted-foreground/30" />
                </div>
              )}
              <div className="absolute bottom-3 right-3">
                <div className="bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-lg text-[9px] font-bold text-white uppercase tracking-tighter">Tú</div>
              </div>
            </motion.div>
          </div>

          {/* Chat Panel Card */}
          <div className="card bg-card border border-border rounded-[32px] lg:row-span-2 flex flex-col p-6 shadow-xl">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground mb-6">Chat de la Sala</div>
            <div className="flex-1 flex flex-col gap-4 overflow-y-auto pr-2 custom-scrollbar">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-primary uppercase tracking-wider">Sistema</span>
                <p className="text-xs text-muted-foreground leading-relaxed">Bienvenido a DuoStream. Tu conexión es segura y privada.</p>
              </div>
              {messages.map((msg, idx) => (
                <div key={idx} className="space-y-1">
                  <span className={cn(
                    "text-[10px] font-bold uppercase tracking-wider",
                    msg.isMe ? "text-primary" : "text-violet-400"
                  )}>
                    {msg.isMe ? "Tú" : "Participante"}
                  </span>
                  <p className="text-xs text-foreground leading-relaxed break-words">{msg.message}</p>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSendMessage} className="mt-6 relative">
              <input 
                type="text" 
                placeholder="Escribe un mensaje..." 
                className="w-full bg-secondary/50 border border-border rounded-2xl px-4 py-3 text-xs focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
              />
            </form>
          </div>

          {/* Controls Panel Card */}
          <div className="card bg-card border border-border rounded-[32px] flex items-center px-8 gap-4 shadow-xl">
            <div className="flex items-center gap-3">
              <Button 
                variant={audioEnabled ? "secondary" : "destructive"} 
                size="icon" 
                className={cn("w-14 h-14 rounded-2xl transition-all shadow-lg", audioEnabled ? "bg-secondary hover:bg-secondary/80" : "bg-destructive text-destructive-foreground")}
                onClick={handleToggleAudio}
              >
                {audioEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </Button>
              <Button 
                variant={videoEnabled ? "secondary" : "destructive"} 
                size="icon" 
                className={cn("w-14 h-14 rounded-2xl transition-all shadow-lg", videoEnabled ? "bg-secondary hover:bg-secondary/80" : "bg-destructive text-destructive-foreground")}
                onClick={handleToggleVideo}
              >
                {videoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </Button>
              <Button 
                variant={isScreenSharing ? "default" : "secondary"} 
                size="icon" 
                className={cn(
                  "w-14 h-14 rounded-2xl transition-all shadow-lg", 
                  isScreenSharing ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/80"
                )}
                onClick={toggleScreenSharing}
              >
                <Monitor className="w-5 h-5" />
              </Button>
              <Button 
                variant={isBlurEnabled ? "default" : "secondary"} 
                size="icon" 
                className={cn(
                  "w-14 h-14 rounded-2xl transition-all shadow-lg", 
                  isBlurEnabled ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/80"
                )}
                onClick={toggleBlur}
                disabled={isBlurLoading}
              >
                {isBlurLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
              </Button>
              <Button variant="secondary" size="icon" className="w-14 h-14 rounded-2xl bg-secondary hover:bg-secondary/80 shadow-lg">
                <Settings className="w-5 h-5" />
              </Button>
            </div>
            
            <div className="flex-1" />

            <Button 
              variant="destructive" 
              className="h-14 px-8 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-destructive/20 hover:scale-105 transition-transform"
              onClick={handleLeaveRoom}
            >
              <PhoneOff className="mr-3 w-5 h-5" />
              Finalizar
            </Button>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}

function RemoteVideo({ 
  stream, 
  id, 
  isPinned = false, 
  onTogglePin, 
  isMini = false 
}: { 
  stream: MediaStream; 
  id: string; 
  key?: string;
  isPinned?: boolean;
  onTogglePin?: () => void;
  isMini?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMuted(!isMuted);
  };

  const handleFullscreen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current?.requestFullscreen) {
      videoRef.current.requestFullscreen();
    }
  };

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className={cn(
        "relative w-full h-full rounded-2xl overflow-hidden bg-secondary border border-white/5 group transition-all duration-300",
        isPinned && "ring-2 ring-primary shadow-2xl shadow-primary/20"
      )}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isMuted}
        className="w-full h-full object-cover"
      />
      
      {!isMini && (
        <>
          <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
            <Button 
              variant="secondary" 
              size="icon" 
              className="w-8 h-8 rounded-lg bg-black/40 backdrop-blur-md border border-white/10 hover:bg-black/60"
              onClick={toggleMute}
            >
              {isMuted ? <MicOff className="w-3.5 h-3.5 text-destructive" /> : <Mic className="w-3.5 h-3.5" />}
            </Button>
            <Button 
              variant="secondary" 
              size="icon" 
              className="w-8 h-8 rounded-lg bg-black/40 backdrop-blur-md border border-white/10 hover:bg-black/60"
              onClick={handleFullscreen}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </Button>
            <Button 
              variant="secondary" 
              size="icon" 
              className={cn(
                "w-8 h-8 rounded-lg bg-black/40 backdrop-blur-md border border-white/10 hover:bg-black/60",
                isPinned && "bg-primary/40 border-primary/40"
              )}
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin?.();
              }}
            >
              {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
            </Button>
          </div>

          <div className="absolute bottom-4 left-4">
            <div className="bg-black/50 backdrop-blur-md px-3 py-1 rounded-xl text-[10px] font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
              Participante {id.slice(0, 4)}
            </div>
          </div>
        </>
      )}

      {isMini && (
        <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors flex items-center justify-center">
          <div className="bg-black/50 backdrop-blur-md px-2 py-0.5 rounded-lg text-[8px] font-bold text-white uppercase tracking-wider">
            {id.slice(0, 4)}
          </div>
        </div>
      )}
    </motion.div>
  );
}

