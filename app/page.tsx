"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Message = {
  id: string;
  content: string;
  sender_name: string;
  created_at: string;
};

function NicknameScreen({ onEnter }: { onEnter: (name: string) => void }) {
  const [name, setName] = useState("");

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    localStorage.setItem("chat_nickname", trimmed);
    onEnter(trimmed);
  };

  return (
    <div className="flex flex-col h-screen items-center justify-center bg-gray-50 px-6">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 w-full max-w-sm">
        <h1 className="text-xl font-semibold text-gray-800 mb-1">팀 채팅 입장</h1>
        <p className="text-sm text-gray-400 mb-6">채팅에서 사용할 이름을 입력하세요</p>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="이름 입력"
            maxLength={20}
            autoFocus
            className="bg-gray-100 rounded-xl px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-300"
          />
          <button
            type="submit"
            disabled={!name.trim()}
            className="bg-blue-500 text-white rounded-xl py-3 text-sm font-medium disabled:opacity-40 hover:bg-blue-600 transition-colors"
          >
            입장하기
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ChatPage() {
  const [nickname, setNickname] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("chat_nickname");
    if (saved) setNickname(saved);
  }, []);

  useEffect(() => {
    if (!nickname) return;

    const fetchMessages = async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: true });
      if (data) setMessages(data);
    };

    fetchMessages();

    const channel = supabase
      .channel("messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as Message]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [nickname]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading || !nickname) return;

    setInput("");
    setLoading(true);
    await supabase.from("messages").insert({ content: text, sender_name: nickname });
    setLoading(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  };

  if (!nickname) {
    return <NicknameScreen onEnter={setNickname} />;
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* 헤더 */}
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400" />
          <h1 className="text-base font-semibold text-gray-800">팀 채팅</h1>
        </div>
        <button
          onClick={() => {
            localStorage.removeItem("chat_nickname");
            setNickname(null);
          }}
          className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
        >
          {nickname} · 변경
        </button>
      </header>

      {/* 메시지 목록 */}
      <main className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 && (
          <p className="text-center text-gray-400 text-sm mt-8">
            첫 번째 메시지를 보내보세요!
          </p>
        )}
        {messages.map((msg) => {
          const isMe = msg.sender_name === nickname;
          return (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[75%] ${isMe ? "items-end self-end ml-auto" : "items-start"}`}
            >
              <div
                className={`rounded-2xl px-4 py-2 shadow-sm ${
                  isMe
                    ? "bg-blue-500 text-white rounded-tr-sm"
                    : "bg-white border border-gray-200 text-gray-800 rounded-tl-sm"
                }`}
              >
                <p className={`text-xs font-semibold mb-0.5 ${isMe ? "text-blue-100" : "text-blue-500"}`}>
                  {msg.sender_name}
                </p>
                <p className="text-sm leading-relaxed break-words">{msg.content}</p>
              </div>
              <span className="text-xs text-gray-400 mt-1 mx-1">
                {formatTime(msg.created_at)}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </main>

      {/* 입력창 */}
      <footer className="bg-white border-t border-gray-200 px-4 py-3">
        <div className="flex items-center gap-2 max-w-2xl mx-auto">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="메시지를 입력하세요..."
            disabled={loading}
            className="flex-1 bg-gray-100 rounded-full px-4 py-2 text-sm text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-300 disabled:opacity-50"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || loading}
            className="w-9 h-9 rounded-full bg-blue-500 flex items-center justify-center disabled:opacity-40 hover:bg-blue-600 transition-colors flex-shrink-0"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="white"
              className="w-4 h-4 translate-x-[1px]"
            >
              <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
            </svg>
          </button>
        </div>
      </footer>
    </div>
  );
}
