"use client";
// Live questions: a Socket.IO connection to the backend (namespace /portal), signed in with the
// portal login. The backend says which question changed; the portal then fetches the questions
// again over HTTP. "typing" shows while the other side writes.
import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { API_ORIGIN } from "@/lib/api";

const TYPING_MS = 4000;

/**
 * onThread(event) runs for every change to a question of a website this person may see:
 * { siteId, threadId, kind: "new" | "message" | "status" | "read" }, and with kind "reconnect"
 * after the connection came back (changes may have been missed).
 */
export function useLiveQuestions(token, onThread) {
  const socketRef = useRef(null);
  const handler = useRef(onThread);
  useEffect(() => { handler.current = onThread; });
  const [typing, setTyping] = useState(null); // { siteId, threadId, from, name }
  const typingTimer = useRef(null);
  const sentAt = useRef(0);

  useEffect(() => {
    if (!token) return undefined;
    const socket = io(API_ORIGIN + "/portal", { auth: { token }, transports: ["websocket", "polling"] });
    socketRef.current = socket;
    let connectedBefore = false;
    socket.on("connect", () => {
      if (connectedBefore) handler.current?.({ kind: "reconnect" });
      connectedBefore = true;
    });
    socket.on("thread", event => {
      handler.current?.(event);
      // A new message ends "typing".
      if (event.kind === "message" || event.kind === "new") setTyping(t => (t?.threadId === event.threadId ? null : t));
    });
    socket.on("typing", event => {
      setTyping(event);
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(null), TYPING_MS);
    });
    return () => {
      clearTimeout(typingTimer.current);
      socket.close();
      socketRef.current = null;
    };
  }, [token]);

  /** Tell the other side this person is writing; at most every 2 seconds. */
  const sendTyping = useCallback(threadId => {
    const now = Date.now();
    if (!socketRef.current?.connected || now - sentAt.current < 2000) return;
    sentAt.current = now;
    socketRef.current.emit("typing", { threadId });
  }, []);

  return { typing, sendTyping };
}
