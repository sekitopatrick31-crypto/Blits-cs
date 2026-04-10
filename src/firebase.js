/**
 * firebase.js — Realtime Database + Supabase Uploads
 * No Firebase Storage is used.
 */

import { initializeApp } from "firebase/app";
import {
  getDatabase,
  ref as dbRef,
  push as dbPush,
  set as dbSet,
  update as dbUpdate,
  onValue,
  off as dbOff,
  remove as dbRemove,
} from "firebase/database";

import { supabase } from "./supabaseClient";

// -------------------------------------------------------
// 🔥 Firebase RTDB Setup (UPDATED)
// -------------------------------------------------------
const firebaseConfig = {
  apiKey: "AIzaSyDV1J8539BjyDuwGvf4yo_2ulf0qhlSoq0",
  authDomain: "stacks2-782f1.firebaseapp.com",
  databaseURL: "https://stacks2-782f1-default-rtdb.firebaseio.com",
  projectId: "stacks2-782f1",
  storageBucket: "stacks2-782f1.firebasestorage.app",
  messagingSenderId: "442820507610",
  appId: "1:442820507610:web:e8ff17fc97319b2935f2e3",
  measurementId: "G-687CEK6XPX",
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

// -------------------------------------------------------
// HELPERS (🔥 FIXED ONLY THIS)
// -------------------------------------------------------
export function buildTextMessage(text, sender) {
  return {
    sender,
    text,
    type: "text",
    createdAt: Date.now(),
  };
}

export function buildFileMessage(sender, url, fileType, fileName) {
  return {
    sender,
    url,
    fileType,
    fileName,
    type: fileType.startsWith("image") ? "image" : "file",
    createdAt: Date.now(),
  };
}

// -------------------------------------------------------
// 🔥 SEND TEXT OR FILE MESSAGE
// -------------------------------------------------------
export async function pushMessage(userId, message) {
  if (!userId) throw new Error("Missing userId");

  const path = `messages/${userId}`;
  const payload = {
    ...message,
    createdAt: message.createdAt || Date.now(),
  };

  const msgRef = await dbPush(dbRef(db, path), payload);

  const preview =
    payload.text ||
    (payload.type === "image" ? "📷 Image" : "📎 File");

  await dbUpdate(dbRef(db, `meta/conversations/${userId}`), {
    lastMessage: preview,
    lastSender: payload.sender,
    lastTimestamp: payload.createdAt,
    status: "open",
  });

  return msgRef.key;
}

// -------------------------------------------------------
// 📤 UPLOAD FILE VIA SUPABASE & SAVE MESSAGE
// -------------------------------------------------------
export async function pushMessageWithFile(userId, file, { sender }) {
  try {
    const timestamp = Date.now();
    const filePath = `uploads/${timestamp}_${file.name}`;

    const { error } = await supabase.storage
      .from("public-files")
      .upload(filePath, file);

    if (error) {
      console.error("Supabase upload error:", error);
      return null;
    }

    const { data: urlData } = supabase.storage
      .from("public-files")
      .getPublicUrl(filePath);

    const url = urlData.publicUrl;

    const msg = buildFileMessage(sender, url, file.type, file.name);

    return pushMessage(userId, msg);
  } catch (e) {
    console.error("pushMessageWithFile ERROR:", e);
    return null;
  }
}

// -------------------------------------------------------
// DELETE MESSAGE
// -------------------------------------------------------
export async function deleteMessage(userId, messageId) {
  if (!userId || !messageId) return;
  return dbRemove(dbRef(db, `messages/${userId}/${messageId}`));
}

// -------------------------------------------------------
// SUBSCRIPTIONS
// -------------------------------------------------------
export function subscribeToMessages(userId, onChange) {
  const r = dbRef(db, `messages/${userId}`);

  const listener = (snap) => {
    const raw = snap.val() || {};

    const arr = Object.entries(raw)
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

    onChange(arr);
  };

  onValue(r, listener);
  return () => dbOff(r, "value", listener);
}

export function subscribeToConversationMeta(onChange) {
  const r = dbRef(db, "meta/conversations");
  const listener = (snap) => onChange(snap.val() || {});
  onValue(r, listener);
  return () => dbOff(r, "value", listener);
}

// -------------------------------------------------------
// META CONTROLS
// -------------------------------------------------------
export function markConversationRead(userId, agentId) {
  return dbUpdate(dbRef(db, `meta/conversations/${userId}`), {
    unreadCount: 0,
    lastReadBy: agentId,
    lastReadAt: Date.now(),
  });
}

export function setTyping(userId, senderId, isTyping) {
  return dbSet(dbRef(db, `typing/${userId}/${senderId}`), !!isTyping);
}

export function setPresence(userId, { online }) {
  return dbUpdate(dbRef(db, `presence/${userId}`), {
    online: !!online,
    lastSeen: online ? null : Date.now(),
  });
}
