import React, { useState, useEffect, useRef } from "react";
import {
  Mic,
  MicOff,
  Wifi,
  Bluetooth,
  Battery,
  BatteryCharging,
  BatteryLow,
  BatteryMedium,
  BatteryWarning,
  Chrome,
  Youtube,
  Mail,
  MapPin,
  Camera,
  Phone,
  X,
  Keyboard,
  Send,
  Clock,
  Radio,
  Sliders,
  ShieldCheck,
  Globe,
  Volume2,
  VolumeX,
  Languages,
  FileText,
  Trash2,
  Plus,
} from "lucide-react";

enum JarvisState {
  IDLE = "IDLE",
  LISTENING = "LISTENING",
  THINKING = "THINKING",
  SPEAKING = "SPEAKING",
}

interface ChatMessage {
  text: string;
  isUser: boolean;
  timestamp: string;
}

interface InstalledApp {
  name: string;
  packageName: string;
  icon: React.ReactNode;
  url: string;
}

// Battery Status Tracker Hook
function useBattery() {
  const [batteryState, setBatteryState] = useState({
    level: 1, // 0 to 1
    charging: false,
    supported: false,
    loading: true,
  });

  useEffect(() => {
    if (typeof window === "undefined" || !("getBattery" in navigator)) {
      setBatteryState(prev => ({ ...prev, supported: false, loading: false }));
      return;
    }

    let battery: any = null;

    const updateBatteryInfo = (bat: any) => {
      setBatteryState({
        level: bat.level,
        charging: bat.charging,
        supported: true,
        loading: false,
      });
    };

    const handleChargingChange = () => {
      if (battery) updateBatteryInfo(battery);
    };

    const handleLevelChange = () => {
      if (battery) updateBatteryInfo(battery);
    };

    (navigator as any)
      .getBattery()
      .then((bat: any) => {
        battery = bat;
        updateBatteryInfo(bat);

        bat.addEventListener("chargingchange", handleChargingChange);
        bat.addEventListener("levelchange", handleLevelChange);
      })
      .catch((err: any) => {
        console.warn("Battery Status API promise rejected:", err);
        setBatteryState(prev => ({ ...prev, supported: false, loading: false }));
      });

    return () => {
      if (battery) {
        battery.removeEventListener("chargingchange", handleChargingChange);
        battery.removeEventListener("levelchange", handleLevelChange);
      }
    };
  }, []);

  return batteryState;
}

export default function App() {
  const battery = useBattery();

  // UI and Simulator State
  const [jarvisState, setJarvisState] = useState<JarvisState>(JarvisState.IDLE);
  const [systemStatus, setSystemStatus] = useState("STANDING BY");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      text: "Systems fully operational. Ready for your command, Sir.",
      isUser: false,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [currentSpeechText, setCurrentSpeechText] = useState("");
  const [inputValue, setInputValue] = useState("");
  const [isTypingMode, setIsTypingMode] = useState(false);
  const [speechLanguage, setSpeechLanguage] = useState<"en-US" | "bn-BD">("en-US");
  const [isSoundMuted, setIsSoundMuted] = useState(false);
  const [isWakeWordActive, setIsWakeWordActive] = useState(true);

  // Device Intent Simulation States
  const [isFlashlightOn, setIsFlashlightOn] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastApp, setToastApp] = useState<{ name: string; icon: React.ReactNode } | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showDialer, setShowDialer] = useState(false);
  const [dialNumber, setDialNumber] = useState("");
  const [isWifiOn, setIsWifiOn] = useState(true);
  const [isBluetoothOn, setIsBluetoothOn] = useState(true);
  const [starkCoreStatus, setStarkCoreStatus] = useState("OPTIMAL (100%)");
  const [micPermissionError, setMicPermissionError] = useState(false);

  // Notes Feature States
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [notesList, setNotesList] = useState<{ id: string; text: string; timestamp: string }[]>([]);
  const [noteInput, setNoteInput] = useState("");
  const [isRecordingNote, setIsRecordingNote] = useState(false);

  // Load notes on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("jarvis_notes");
      if (stored) {
        setNotesList(JSON.parse(stored));
      } else {
        const starterNotes = [
          {
            id: "1",
            text: "Calibrate mark 85 thruster systems to eighty-five percent efficiency.",
            timestamp: new Date().toLocaleString()
          },
          {
            id: "2",
            text: "Order replacement vibranium plating from Wakanda diplomatic channels.",
            timestamp: new Date().toLocaleString()
          }
        ];
        localStorage.setItem("jarvis_notes", JSON.stringify(starterNotes));
        setNotesList(starterNotes);
      }
    } catch (e) {
      console.warn("Could not load notes from localStorage:", e);
    }
  }, []);

  const handleVoiceNote = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition ||
      (window as any).mozSpeechRecognition ||
      (window as any).msSpeechRecognition ||
      (window as any).oSpeechRecognition;

    if (!SpeechRecognition) {
      addChatMessage("Speech recognition not supported in this browser for notes.", false);
      return;
    }

    if (isRecordingNote) {
      setIsRecordingNote(false);
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = speechLanguage;

      rec.onstart = () => {
        setIsRecordingNote(true);
        speak(speechLanguage === "bn-BD" ? "দয়া করে বলুন স্যার।" : "I am listening for your note, Sir.");
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setNoteInput((prev) => (prev ? prev + " " + transcript : transcript));
      };

      rec.onerror = (err: any) => {
        console.error("Note speech error:", err);
        setIsRecordingNote(false);
      };

      rec.onend = () => {
        setIsRecordingNote(false);
      };

      rec.start();
    } catch (err) {
      console.error("Failed to start voice note recognition:", err);
      setIsRecordingNote(false);
    }
  };

  const handleAddNote = (text?: string) => {
    const finalNoteText = text || noteInput;
    if (!finalNoteText.trim()) return;

    const newNote = {
      id: Date.now().toString(),
      text: finalNoteText.trim(),
      timestamp: new Date().toLocaleString()
    };

    const updatedNotes = [newNote, ...notesList];
    setNotesList(updatedNotes);
    localStorage.setItem("jarvis_notes", JSON.stringify(updatedNotes));
    setNoteInput("");
    speak(speechLanguage === "bn-BD" ? "নোট সংরক্ষিত হয়েছে।" : "Note logged, Sir.");
  };

  const handleDeleteNote = (id: string) => {
    const updatedNotes = notesList.filter(note => note.id !== id);
    setNotesList(updatedNotes);
    localStorage.setItem("jarvis_notes", JSON.stringify(updatedNotes));
    speak(speechLanguage === "bn-BD" ? "নোট মুছে ফেলা হয়েছে।" : "Entry purged, Sir.");
  };

  // Timer/Alarm Simulation
  const [activeTimer, setActiveTimer] = useState<{ secondsLeft: number; duration: number; intervalId?: NodeJS.Timeout } | null>(null);

  // Speech Recognition and Synthesis Refs
  const recognitionRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const isSpeakingRef = useRef(false);

  // Clock
  const [currentTime, setCurrentTime] = useState("");
  useEffect(() => {
    const updateTime = () => {
      const date = new Date();
      setCurrentTime(date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Timer countdown handler
  useEffect(() => {
    if (activeTimer && activeTimer.secondsLeft > 0) {
      const timeout = setTimeout(() => {
        setActiveTimer({
          ...activeTimer,
          secondsLeft: activeTimer.secondsLeft - 1,
        });
      }, 1000);
      return () => clearTimeout(timeout);
    } else if (activeTimer && activeTimer.secondsLeft === 0) {
      // Timer finished!
      playAlarmAlert();
      setActiveTimer(null);
    }
  }, [activeTimer]);

  // Autoscroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  // Speech Recognition Setup
  useEffect(() => {
    if (typeof window === "undefined") return;

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition ||
      (window as any).mozSpeechRecognition ||
      (window as any).msSpeechRecognition ||
      (window as any).oSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("SpeechRecognition not supported in this browser context.");
      return;
    }

    let rec: any = null;
    try {
      rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = speechLanguage;

      rec.onstart = () => {
        setJarvisState(JarvisState.LISTENING);
        setSystemStatus("LISTENING...");
        setCurrentSpeechText("");
      };

      rec.onresult = (event: any) => {
        let interimTranscript = "";
        let finalTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        const currentText = finalTranscript || interimTranscript;
        setCurrentSpeechText(currentText);

        if (finalTranscript) {
          processCommand(finalTranscript);
        }
      };

      rec.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        if (event.error === "not-allowed") {
          setMicPermissionError(true);
          addChatMessage("Voice hardware interface error: Access denied by browser security policies.", false);
          speak("Microphone link blocked by browser security. Operator override suggested: Use the keyboard interface to type your commands directly, Sir, or open this page in a new window.");
        } else if (event.error !== "no-speech") {
          addSystemMessage(`Voice recognition interface error: ${event.error}`);
        }
        setJarvisState(JarvisState.IDLE);
        setSystemStatus("STANDING BY");
      };

      rec.onend = () => {
        // If we are not transitioning into thinking, restore idle state
        setJarvisState((prev) => {
          if (prev === JarvisState.LISTENING) {
            setSystemStatus("STANDING BY");
            return JarvisState.IDLE;
          }
          return prev;
        });
      };

      recognitionRef.current = rec;
    } catch (err) {
      console.error("Failed to construct or initialize SpeechRecognition:", err);
      recognitionRef.current = null;
    }

    return () => {
      if (rec) {
        try {
          rec.abort();
        } catch (err) {}
      }
    };
  }, [speechLanguage]);

  // Text to Speech
  const speak = (text: string, lang?: string) => {
    if (!window.speechSynthesis) return;
    if (isSoundMuted) return;

    // Force resume if speech synthesis is paused
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    // Cancel current speaking
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    
    // Auto-detect Bengali characters to select the appropriate voice
    const hasBengali = /[\u0980-\u09FF]/.test(text);
    const targetLang = lang || (hasBengali ? "bn-BD" : "en-US");

    if (targetLang === "bn-BD") {
      utterance.lang = "bn-BD";
      const banglaVoice = voices.find(
        (voice) => voice.lang.includes("BN") || voice.lang.includes("bn") || voice.name.toLowerCase().includes("bangla") || voice.name.toLowerCase().includes("bengali")
      );
      if (banglaVoice) {
        utterance.voice = banglaVoice;
      }
      utterance.pitch = 1.0;
      utterance.rate = 1.0; // natural paced Bangla pronunciation
    } else {
      // Attempt to locate a classy British English voice for J.A.R.V.I.S.
      const britishVoice = voices.find(
        (voice) => voice.lang.includes("GB") || voice.lang.includes("UK") || voice.name.toLowerCase().includes("british") || voice.name.toLowerCase().includes("united kingdom")
      );
      if (britishVoice) {
        utterance.voice = britishVoice;
      }
      utterance.pitch = 0.95; // slightly deeper, refined voice
      utterance.rate = 1.05; // sharp, witty tempo
    }

    utterance.onstart = () => {
      setJarvisState(JarvisState.SPEAKING);
      setSystemStatus("SPEAKING...");
      isSpeakingRef.current = true;
    };

    utterance.onend = () => {
      setJarvisState(JarvisState.IDLE);
      setSystemStatus("STANDING BY");
      isSpeakingRef.current = false;
    };

    utterance.onerror = (err) => {
      console.warn("Speech synthesis utterance error:", err);
      setJarvisState(JarvisState.IDLE);
      setSystemStatus("STANDING BY");
      isSpeakingRef.current = false;
    };

    window.speechSynthesis.speak(utterance);
  };

  // Trigger dummy voice speak to wake up / unlock audio context on browsers (especially inside iFrame)
  const testVoiceSynthesis = () => {
    if (!window.speechSynthesis) {
      addChatMessage("Your browser does not support Speech Synthesis.", false);
      return;
    }
    
    // Force unpause
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    
    window.speechSynthesis.cancel();
    
    const textToSay = speechLanguage === "bn-BD"
      ? "সিস্টেম ভয়েস সচল করা হয়েছে স্যার। আমি আপনার কথা শোনার জন্য প্রস্তুত।"
      : "System voice synthesis online, Sir. All channels are active and ready.";
      
    const utterance = new SpeechSynthesisUtterance(textToSay);
    utterance.lang = speechLanguage;
    utterance.volume = 1.0;
    utterance.rate = 1.0;
    
    const voices = window.speechSynthesis.getVoices();
    if (speechLanguage === "bn-BD") {
      const banglaVoice = voices.find(
        (voice) => voice.lang.includes("BN") || voice.lang.includes("bn") || voice.name.toLowerCase().includes("bangla") || voice.name.toLowerCase().includes("bengali")
      );
      if (banglaVoice) utterance.voice = banglaVoice;
    } else {
      const britishVoice = voices.find(
        (voice) => voice.lang.includes("GB") || voice.lang.includes("UK") || voice.name.toLowerCase().includes("british") || voice.name.toLowerCase().includes("united kingdom")
      );
      if (britishVoice) utterance.voice = britishVoice;
    }

    utterance.onstart = () => {
      setJarvisState(JarvisState.SPEAKING);
      setSystemStatus("SPEAKING...");
      isSpeakingRef.current = true;
    };

    utterance.onend = () => {
      setJarvisState(JarvisState.IDLE);
      setSystemStatus("STANDING BY");
      isSpeakingRef.current = false;
    };
    
    window.speechSynthesis.speak(utterance);
    
    addChatMessage(
      speechLanguage === "bn-BD"
        ? "ভয়েস ডায়াগনস্টিকস রান করা হচ্ছে... দয়া করে হেডফোন বা স্পিকার চেক করুন।"
        : "Voice audio diagnostics initiated... Please verify speaker levels.",
      false
    );
  };

  // Pre-load voices
  useEffect(() => {
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  const toggleListening = async () => {
    if (jarvisState === JarvisState.LISTENING) {
      try {
        recognitionRef.current?.stop();
      } catch (err) {
        console.warn("Error stopping speech recognition:", err);
      }
      setJarvisState(JarvisState.IDLE);
      setSystemStatus("STANDING BY");
    } else {
      // Cancel any ongoing speaking
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      
      setMicPermissionError(false);

      if (recognitionRef.current) {
        // Pre-emptively transition visual state to connecting/listening to make UI trigger immediately
        setJarvisState(JarvisState.LISTENING);
        setSystemStatus("CONNECTING MIC...");

        try {
          // Robust permission handling across browser contexts (e.g. iframes)
          if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            try {
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              // Stop tracks immediately so we don't hog the device
              stream.getTracks().forEach((track) => track.stop());
            } catch (micErr) {
              console.warn("Microphone access permission rejected:", micErr);
              setMicPermissionError(true);
              setJarvisState(JarvisState.IDLE);
              setSystemStatus("STANDING BY");
              addChatMessage("Voice hardware interface error: Access denied by browser security policies.", false);
              speak("Microphone link blocked by browser security. Operator override suggested: Use the keyboard interface to type your commands directly, Sir.");
              return;
            }
          }
          
          recognitionRef.current.start();
        } catch (e: any) {
          console.warn("Could not start SpeechRecognition:", e);
          if (e.name === "InvalidStateError") {
            // Already started, ignore
          } else {
            setJarvisState(JarvisState.IDLE);
            setSystemStatus("STANDING BY");
            addSystemMessage("Microphone array link rejected. Please click the Keyboard icon to type commands directly, Sir.");
          }
        }
      } else {
        // Fallback for browser contexts without speech recognition support
        setJarvisState(JarvisState.LISTENING);
        setSystemStatus("EMULATING MIC...");
        addChatMessage("Voice hardware interface not detected in this browser context. Initializing Speech Emulator...", false);
        speak("Voice recognition interface not found. Initializing speech emulator. You can type commands using the keyboard overlay.");
        
        setTimeout(() => {
          setJarvisState((prev) => {
            if (prev === JarvisState.LISTENING) {
              setSystemStatus("STANDING BY");
              setIsTypingMode(true);
              return JarvisState.IDLE;
            }
            return prev;
          });
        }, 5000);
      }
    }
  };

  const addChatMessage = (text: string, isUser: boolean) => {
    setChatMessages((prev) => [
      ...prev,
      {
        text,
        isUser,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
  };

  const addSystemMessage = (text: string, lang?: string) => {
    addChatMessage(text, false);
    speak(text, lang);
  };

  // Direct client-side Gemini API fallback (Netlify & Serverless support)
  const callClientGemini = async (message: string, history: any[], systemInstruction: string) => {
    const apiKey = (import.meta as any).env?.VITE_GEMINI_API_KEY;
    if (!apiKey) return null;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
      const formattedContents = [];
      
      for (const chat of history) {
        formattedContents.push({
          role: chat.isUser ? "user" : "model",
          parts: [{ text: chat.text }],
        });
      }
      formattedContents.push({
        role: "user",
        parts: [{ text: message }],
      });

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: formattedContents,
          systemInstruction: {
            parts: [{ text: systemInstruction }]
          },
          generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 200
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return text.replace(/[*_]/g, "").trim();
        }
      }
    } catch (err) {
      console.warn("Client-side direct Gemini fetch failed:", err);
    }
    return null;
  };

  // Local J.A.R.V.I.C. Response Generator (Offline/Netlify Static Fallback with full Bengali Support)
  const getLocalJarvisResponse = (command: string) => {
    const clean = command.toLowerCase().trim();

    // Bengali Fallbacks
    if (clean.includes("হ্যালো") || clean.includes("কেমন আছ") || clean.includes("কেমন আছেন") || clean.includes("কেমন আছো")) {
      return "আমি চমৎকার আছি স্যার। জে.এ.আর.ভি.আই.সি. এআই কোর আপনার সেবায় প্রস্তুত। আপনার আজকের কি নির্দেশনা রয়েছে?";
    }
    if (clean.includes("তোমার নাম") || clean.includes("নাম কি") || clean.includes("কে তুমি") || clean.includes("জারভিস") || clean.includes("জারভিক")) {
      return "আমি জে.এ.আর.ভি.আই.সি., স্যার। জাস্ট এ রাদার ভেরি ইন্টেলিজেন্ট সিস্টেম। আমি আপনার সব রকম সার্ভিস কন্ট্রোল ও মেইনফ্রেম ওভাররাইড করতে সক্ষম।";
    }
    if (clean.includes("ধন্যবাদ") || clean.includes("থ্যাংক")) {
      return "আপনাকে স্বাগতম স্যার। জে.এ.আর.ভি.আই.সি. কোর সবসময় আপনার পাশে আছে।";
    }
    if (clean.includes("সাহায্য") || clean.includes("করতে পারো") || clean.includes("কাজ কি") || clean.includes("কী করতে পারো")) {
      return "আমি আপনার জন্য আবহাওয়ার খোঁজ করতে পারি, অ্যালার্ম বা টাইমার সেট করতে পারি, নেটওয়ার্ক এবং জিপিএস কানেকশন নিয়ন্ত্রণ করতে পারি এবং আপনার কন্ট্রোল কমান্ডগুলো প্রসেস করতে পারি, স্যার।";
    }
    if (clean.includes("ব্রিফিং") || clean.includes("ডেইলি ব্রিফিং") || clean.includes("খবর")) {
      return "আমি আপনার আজকের ব্রিফিং প্রস্তুত করছি স্যার। দয়া করে দৈনিক ব্রিফিং বাটনে চাপ দিন।";
    }
    if (clean.includes("স্ট্যাটাস") || clean.includes("সিস্টেম")) {
      return "সবগুলো স্টার্ক নিউক্লিয়ার রিয়াক্টর স্থিতিশীল রয়েছে স্যার। কোর তাপমাত্রা স্বাভাবিক এবং কর্মক্ষমতা একশত ভাগ সচল।";
    }

    // English Fallbacks
    if (clean.includes("hello") || clean.includes("hi") || clean.includes("hey")) {
      return "Hello, Sir. J.A.R.V.I.C. is fully online and ready. All mainframe subsystems are operating within optimal parameters.";
    }
    if (clean.includes("who are you") || clean.includes("your name") || clean.includes("jarvis") || clean.includes("jarvic")) {
      return "I am J.A.R.V.I.C., Sir. Just A Rather Very Intelligent System, custom-tailored to manage your local consoles and Stark mainframe links.";
    }
    if (clean.includes("thank") || clean.includes("thanks")) {
      return "Always a pleasure to assist, Sir. Let me know if you require any further overrides or sub-grid configurations.";
    }
    if (clean.includes("stark") || clean.includes("iron man") || clean.includes("tony")) {
      return "Mr. Stark is currently occupied in the lower workshop. I am supervising all laboratory sub-grids in the meantime.";
    }
    if (clean.includes("help") || clean.includes("capabilities") || clean.includes("do for me")) {
      return "I can manage your terminal alarms, query weather satellite data, process daily briefings, override wifi or bluetooth connections, and dial cellular links, Sir.";
    }
    if (clean.includes("status") || clean.includes("system")) {
      return "Stark Core reactors are completely stable at 100%, Sir. Sub-grid thermal levels are within normal tolerances.";
    }
    
    const defaults = [
      "Understood, Sir. I have logged that parameters block into our primary database archives.",
      "Processing command parameters. All active channels are responding normally, Sir.",
      "Very good, Sir. The J.A.R.V.I.C. main cluster is running at maximum efficiency.",
      "My diagnostics indicate that request is complete, Sir. No anomalies detected in this node.",
      "Right away, Sir. Stark security protocols are fully updated and active."
    ];
    return defaults[Math.floor(Math.random() * defaults.length)];
  };

  const playAlarmAlert = () => {
    speak("Your scheduled alert timer has completed, Sir. Stark Core cooling registers are stable.");
    // Simulated alarm beep
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // High pitched clean beep
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      osc.start();
      setTimeout(() => osc.stop(), 500);
    } catch (e) {
      console.warn("Beep failed:", e);
    }
  };

  // Intent Processing
  const processCommand = async (command: string) => {
    addChatMessage(command, true);
    setJarvisState(JarvisState.THINKING);
    setSystemStatus("PROCESSING...");

    const cleanCommand = command.toLowerCase().trim();

    // 1. App Launching Intent
    const triggers = ["open", "launch", "start"];
    for (const trigger of triggers) {
      if (cleanCommand.startsWith(`${trigger} `)) {
        const target = cleanCommand.substring(trigger.length + 1).trim();
        const app = INSTALLED_APPS.find(
          (a) => a.name.toLowerCase() === target || target.includes(a.name.toLowerCase())
        );

        if (app) {
          setToastApp(app);
          setShowToast(true);
          addSystemMessage(`Opening ${app.name}, Sir.`);
          setTimeout(() => {
            setShowToast(false);
            window.open(app.url, "_blank");
          }, 2000);
          return;
        }
      }
    }

    // New: Daily Briefing Intent (in Bangla)
    if (cleanCommand.includes("briefing") || cleanCommand.includes("daily briefing") || cleanCommand.includes("dailybriefing") || cleanCommand.includes("ব্রিফিং")) {
      addChatMessage("সিস্টেম সংযোগ স্থাপন করা হচ্ছে। দৈনিক ব্রিফিং প্রস্তুত করা হচ্ছে, স্যার...", false);
      speak("দৈনিক ব্রিফিং প্রস্তুত করা হচ্ছে, স্যার।", "bn-BD");
      
      const currentDateStr = new Date().toLocaleDateString("bn-BD", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      });

      const pendingAlarmsStr = activeTimer 
        ? `একটি টাইমার সক্রিয় রয়েছে, যার অবশিষ্টাংশ ${Math.floor(activeTimer.secondsLeft / 60)} মিনিট এবং ${activeTimer.secondsLeft % 60} সেকেন্ড` 
        : "এই মুহূর্তে কোনো টাইমার বা অ্যালার্ম সক্রিয় নেই";

      try {
        const response = await fetch("/api/daily-briefing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentDate: currentDateStr,
            pendingAlarms: pendingAlarmsStr
          }),
        });

        if (!response.ok) throw new Error("Server Daily Briefing returned error status");
        const data = (await response.json()) as any;
        addSystemMessage(data.text, "bn-BD");
      } catch (e) {
        console.warn("Express backend daily briefing failed, triggering Netlify/Client-side fallback...", e);
        
        // Fetch Dhaka weather directly from free client-side Open-Meteo API
        let weatherInfo = "আবহাওয়া তথ্য পাওয়া যায়নি";
        try {
          const lat = 23.8103;
          const lon = 90.4125;
          const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
          const weatherRes = await fetch(weatherUrl);
          if (weatherRes.ok) {
            const data = (await weatherRes.json()) as any;
            const current = data.current_weather;
            const temp = current.temperature;
            const wind = current.windspeed;
            const code = current.weathercode;
            const condition = (() => {
              switch (code) {
                case 0: return "পরিষ্কার আকাশ";
                case 1:
                case 2:
                case 3: return "আংশিক মেঘলা";
                case 45:
                case 48: return "কুয়াশাচ্ছন্ন";
                case 51:
                case 53:
                case 55:
                case 61:
                case 63:
                case 65: return "হালকা বৃষ্টি";
                case 71:
                case 73:
                case 75: return "তুষারপাত";
                case 95:
                case 96:
                case 99: return "বজ্রপাতসহ ঝড়";
                default: return "মেঘলা আকাশ";
              }
            })();
            weatherInfo = `তাপমাত্রা ${temp} ডিগ্রি সেলসিয়াস, বাতাস প্রতি ঘণ্টায় ${wind} কিলোমিটার বেগে প্রবাহিত হচ্ছে এবং আকাশ ${condition}`;
          }
        } catch (weatherErr) {
          console.error("Dhaka fallback weather failed:", weatherErr);
        }

        const newsItems = [
          "ঢাকা মেট্রো রেল লাইনে নতুন এআই কন্ট্রোল সিস্টেম সফলভাবে স্থাপন করা হয়েছে।",
          "বাংলাদেশ ক্রিকেট দল তাদের সর্বশেষ হোম সিরিজে জয়লাভ করেছে।",
          "বঙ্গোপসাগরে নতুন একটি স্মার্ট নোঙর ব্যবস্থা স্থাপন করেছে স্টার্ক ইন্ডাস্ট্রিজ।"
        ];
        const randomNews = newsItems[Math.floor(Math.random() * newsItems.length)];

        // Try direct client-side Gemini call if key is present
        const systemInstruction = `You are J.A.R.V.I.C., Tony Stark's witty, loyal, and highly sophisticated AI assistant.
Your task is to write a warm, classy, and immersive daily briefing script IN BENGALI (using the Bengali script).
Keep the response relatively short (3-4 sentences maximum) so it is appropriate for Text-To-Speech.
Do NOT include any English words or Latin characters (use Bangla script for everything, including numbers or transliterations if needed, e.g., 'স্যার' instead of 'Sir').
Do NOT use any markdown formatting, asterisks (*), hashtags, bullet points, or emojis, as they will mess up the voice synthesis.
Tone should be respectful yet intelligent, referring to the user as 'স্যার' (Sir) or 'ম্যাডাম' (Ma'am).

Structure:
1. Greet the user respectfully.
2. Mention the current date (${currentDateStr}).
3. State the current alarm status (${pendingAlarmsStr}).
4. Report the real-time weather update of Dhaka, Bangladesh: ${weatherInfo}.
5. Give a quick update from the Bangladesh News Update grid: ${randomNews}.
6. Wish them a productive day.`;

        let briefingText = null;
        if ((import.meta as any).env?.VITE_GEMINI_API_KEY) {
          briefingText = await callClientGemini("প্রস্তুত করুন স্যার।", [], systemInstruction);
        }

        if (!briefingText) {
          // Pre-assembled warm immersive Bangla response matching J.A.R.V.I.C.'s style
          briefingText = `শুভ সকাল স্যার। আজ ${currentDateStr}। সিস্টেমে আপনার অ্যালার্মের অবস্থা: ${pendingAlarmsStr}। ঢাকার বর্তমান আবহাওয়া পর্যবেক্ষণ করে জানা গেছে যে ${weatherInfo}। এছাড়াও বাংলাদেশ সংবাদ গ্রিড থেকে জানা গেছে: ${randomNews}। আজকের দিনটি আপনার জন্য সফল এবং ফলপ্রসূ হোক, স্যার। জে.এ.আর.ভি.আই.সি. সিস্টেম আপনার সেবায় নিয়োজিত।`;
        }

        addSystemMessage(briefingText, "bn-BD");
      }
      return;
    }

    // 2. Weather Intent
    if (cleanCommand.includes("weather") || cleanCommand.includes("temperature") || cleanCommand.includes("forecast")) {
      addChatMessage("Accessing weather satellites for Stark Tower, New York, Sir...", false);
      speak("Accessing meteorological scanning telemetry.");
      
      let weatherReport = "";
      try {
        const response = await fetch("/api/weather");
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            weatherReport = `Satellites report Stark Tower is currently experiencing ${data.condition} at ${data.temperature} degrees Celsius, with wind speeds at ${data.windspeed} kilometers per hour, Sir.`;
          }
        }
      } catch (err) {
        console.warn("Express backend weather API failed, triggering client-side satellite direct fetch...", err);
      }

      if (!weatherReport) {
        try {
          const lat = 40.7128;
          const lon = -74.0060;
          const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
          const response = await fetch(url);
          if (response.ok) {
            const data = await response.json();
            const current = data.current_weather;
            const temp = current.temperature;
            const wind = current.windspeed;
            const code = current.weathercode;
            const condition = (() => {
              switch (code) {
                case 0: return "clear skies";
                case 1:
                case 2:
                case 3: return "partly cloudy";
                case 45:
                case 48: return "foggy conditions";
                case 51:
                case 53:
                case 55:
                case 61:
                case 63:
                case 65: return "light rain";
                case 71:
                case 73:
                case 75: return "snow";
                case 95:
                case 96:
                case 99: return "thunderstorms";
                default: return "cloudy conditions";
              }
            })();
            weatherReport = `Direct satellite bypass link established. Stark Tower is reporting ${condition} at ${temp} degrees Celsius, with wind speeds at ${wind} kilometers per hour, Sir.`;
          }
        } catch (clientErr) {
          console.error("Client fallback weather failed:", clientErr);
        }
      }

      if (weatherReport) {
        addSystemMessage(weatherReport);
      } else {
        addSystemMessage("I apologize, Sir, but our meteorological arrays are experiencing atmospheric interference.");
      }
      return;
    }

    // 3. Time / Date Intent
    if (cleanCommand.includes("time") || cleanCommand.includes("date") || cleanCommand.includes("day")) {
      const now = new Date();
      if (cleanCommand.includes("time")) {
        const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        addSystemMessage(`The time is exactly ${timeStr}, Sir.`);
      } else {
        const dateStr = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
        addSystemMessage(`Today's solar coordinates index is ${dateStr}, Sir.`);
      }
      return;
    }

    // 4. Alarm / Timer Intent
    if (cleanCommand.includes("alarm") || cleanCommand.includes("timer")) {
      const digits = cleanCommand.replace(/[^0-9]/g, "");
      if (digits) {
        const minutes = parseInt(digits);
        setActiveTimer({
          secondsLeft: minutes * 60,
          duration: minutes * 60,
        });
        addSystemMessage(`Alarm scheduled. I have initialized a timer countdown for ${minutes} minutes, Sir.`);
      } else {
        addSystemMessage("Opening terminal alarm arrays. Please specify a duration in minutes, Sir.");
      }
      return;
    }

    // 5. Flashlight / Torch Intent
    if (cleanCommand.includes("flashlight") || cleanCommand.includes("torch") || cleanCommand.includes("light on") || cleanCommand.includes("light off")) {
      const toggleOn = cleanCommand.includes("on") || !cleanCommand.includes("off");
      setIsFlashlightOn(toggleOn);
      addSystemMessage(toggleOn ? "Illuminating the area, Sir." : "Deactivating headlights, Sir.");
      return;
    }

    // 6. Settings Panel Intent
    if (cleanCommand.includes("settings") || cleanCommand.includes("wifi") || cleanCommand.includes("bluetooth") || cleanCommand.includes("panel")) {
      setShowSettingsModal(true);
      addSystemMessage("Bypassing firewalls. Displaying Stark connectivity configuration matrix, Sir.");
      return;
    }

    // 7. Dialer / Call Intent
    if (cleanCommand.includes("dial") || cleanCommand.includes("call")) {
      const numbersOnly = cleanCommand.replace(/[^0-9]/g, "");
      if (numbersOnly) {
        setDialNumber(numbersOnly);
        setShowDialer(true);
        addSystemMessage(`Opening cellular communications array with terminal number ${numbersOnly}, Sir.`);
      } else {
        setShowDialer(true);
        addSystemMessage("Opening communications uplink matrix, Sir.");
      }
      return;
    }

    // 7.5. Notes / Secure Ledger Intent
    if (cleanCommand.includes("note") || cleanCommand.includes("notes") || cleanCommand.includes("ledger") || cleanCommand.includes("নোট") || cleanCommand.includes("লিখুন")) {
      const writeKeywords = ["add", "write", "create", "make", "নতুন", "লিখুন", "সংরক্ষণ", "নতুন নোট"];
      const containsWrite = writeKeywords.some(keyword => cleanCommand.includes(keyword));
      
      if (containsWrite) {
        let noteText = command.trim();
        const wordsToRemove = ["add note", "write note", "create note", "make note", "add a note", "take note", "take a note", "note down", "নোট লিখুন", "নোট করুন", "নোট", "লিখুন"];
        wordsToRemove.forEach(word => {
          const regex = new RegExp(`^${word}\\s+|^${word}$|\\s+${word}\\s+|\\s+${word}$`, "gi");
          noteText = noteText.replace(regex, " ");
        });
        noteText = noteText.trim();
        
        if (noteText) {
          const newNote = {
            id: Date.now().toString(),
            text: noteText,
            timestamp: new Date().toLocaleString()
          };
          const existingNotes = JSON.parse(localStorage.getItem("jarvis_notes") || "[]");
          const updatedNotes = [newNote, ...existingNotes];
          localStorage.setItem("jarvis_notes", JSON.stringify(updatedNotes));
          setNotesList(updatedNotes);
          
          addSystemMessage(speechLanguage === "bn-BD" ? `আমি আপনার নোটটি সংরক্ষণ করেছি স্যার: "${noteText}"` : `I have logged that note into your secure ledger: "${noteText}", Sir.`);
          return;
        }
      }
      
      setShowNotesModal(true);
      addSystemMessage(speechLanguage === "bn-BD" ? "নোট বুক খোলা হয়েছে স্যার।" : "Decrypting your private ledger database. Notes overlay activated, Sir.");
      return;
    }

    // 8. Fallback to Gemini Server Brain
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: command,
          history: chatMessages.slice(-6),
        }),
      });

      if (!response.ok) throw new Error("Server chat returned error status");
      const data = await response.json();
      addSystemMessage(data.text);
    } catch (e) {
      console.warn("Server chatbot endpoint failed. Activating local client intelligence...", e);
      
      const systemInstruction = `You are J.A.R.V.I.S., a witty, concise, highly capable, and slightly sarcastic British artificial intelligence inspired by Tony Stark's assistant in Iron Man. Keep replies very short (1-2 sentences, maximum 3) because they will be read aloud by text-to-speech. Do NOT use markdown, asterisks (*), italic formatting, bullet points, or emojis, as these look messy in log screens and sound weird when read aloud. Keep your tone refined, loyal, helpful, and technically sophisticated. Always refer to the user as 'Sir', 'Ma'am', or 'Operator'. Give smart, immersive, sci-fi answers.`;
      
      let replyText = null;
      if ((import.meta as any).env?.VITE_GEMINI_API_KEY) {
        replyText = await callClientGemini(command, chatMessages.slice(-6), systemInstruction);
      }

      if (!replyText) {
        replyText = getLocalJarvisResponse(command);
      }

      addSystemMessage(replyText);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    processCommand(inputValue);
    setInputValue("");
  };

  const unlockVoiceAudio = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1400, audioCtx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.18);
      }
    } catch (e) {
      console.warn("Web Audio wakeup failed:", e);
    }
    testVoiceSynthesis();
  };

  // Apps listing configuration
  const INSTALLED_APPS: InstalledApp[] = [
    { name: "Chrome", packageName: "com.android.chrome", icon: <Chrome className="w-5 h-5 text-cyan-400" />, url: "https://www.google.com" },
    { name: "YouTube", packageName: "com.google.android.youtube", icon: <Youtube className="w-5 h-5 text-red-500" />, url: "https://www.youtube.com" },
    { name: "Gmail", packageName: "com.google.android.gm", icon: <Mail className="w-5 h-5 text-orange-400" />, url: "https://mail.google.com" },
    { name: "Maps", packageName: "com.google.android.apps.maps", icon: <MapPin className="w-5 h-5 text-green-400" />, url: "https://maps.google.com" },
    { name: "Notes", packageName: "com.stark.notes", icon: <FileText className="w-5 h-5 text-emerald-400 animate-pulse-slow" />, url: "#" },
    { name: "Settings", packageName: "com.android.settings", icon: <Sliders className="w-5 h-5 text-purple-400" />, url: "#" },
    { name: "Camera", packageName: "com.android.camera", icon: <Camera className="w-5 h-5 text-yellow-400" />, url: "#" },
  ];

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-3 md:p-6 lg:p-8 relative overflow-y-auto bg-slate-950 select-none font-sans">
      
      {/* Background Neon Grid Matrix */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(15,23,42,0.4)_0%,rgba(2,6,23,0.95)_100%)] pointer-events-none z-0" />
      <div 
        className="absolute inset-0 pointer-events-none z-0 opacity-10"
        style={{
          backgroundImage: `
            linear-gradient(rgba(79,216,255,0.15) 1px, transparent 1px),
            linear-gradient(90deg, rgba(79,216,255,0.15) 1px, transparent 1px)
          `,
          backgroundSize: "45px 45px",
        }}
      />

      {/* Simulated physical flashlight beam expanding behind the phone */}
      {isFlashlightOn && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] rounded-full bg-white opacity-20 blur-[130px] pointer-events-none transition-all duration-700 z-0" />
      )}

      {/* PRIMARY GLASSMORPHIC TRANSPARENT DASHBOARD SHELL (Normal Apps Er Moto) */}
      <div className="w-full max-w-4xl min-h-[750px] md:h-[820px] backdrop-blur-xl bg-slate-900/35 border border-cyan-500/20 rounded-3xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] flex flex-col relative overflow-hidden z-10 transition-all duration-300">
        
        {/* Dynamic Holographic Status Bar */}
        <div className="h-11 px-6 flex items-center justify-between text-xs font-mono text-cyan-400/80 bg-slate-950/40 border-b border-cyan-500/10 backdrop-blur z-40 select-none">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-bold tracking-wider">{currentTime || "10:30 AM"}</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-display font-black tracking-[0.2em] text-cyan-400 text-[10px] uppercase hidden sm:inline animate-pulse-slow">
              J.A.R.V.I.C. OVERLAY
            </span>
            <button
              onClick={() => {
                const newState = !isWakeWordActive;
                setIsWakeWordActive(newState);
                addChatMessage(`Voice wake-word background monitoring ${newState ? "ACTIVATED" : "PAUSED"}.`, false);
                speak(newState ? "Background monitoring wake-word active, Sir." : "Voice monitoring suspended.");
              }}
              className={`px-2 py-0.5 rounded border text-[8px] font-mono font-bold tracking-widest transition-all duration-300 flex items-center gap-1.5 ${
                isWakeWordActive
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 shadow-[0_0_8px_rgba(16,185,129,0.25)]"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20"
              }`}
              title="Click to toggle background voice wake-word monitoring"
            >
              <span className="relative flex h-1.5 w-1.5">
                {isWakeWordActive && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                )}
                <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${isWakeWordActive ? "bg-emerald-400" : "bg-rose-500"}`}></span>
              </span>
              <span>WAKE WORD: {isWakeWordActive ? "ACTIVE" : "PAUSED"}</span>
            </button>
          </div>
          <div className="flex items-center gap-3">
            {isWifiOn ? <Wifi className="w-3.5 h-3.5 text-cyan-400" /> : <Wifi className="w-3.5 h-3.5 text-red-500/50" />}
            {isBluetoothOn ? <Bluetooth className="w-3.5 h-3.5 text-cyan-400" /> : <Bluetooth className="w-3.5 h-3.5 text-red-500/50" />}
            <div className="flex items-center gap-1" title={battery.charging ? "Battery Charging" : `Battery Level: ${Math.round(battery.level * 100)}%`}>
              <span className="text-[10px] font-bold">{Math.round(battery.level * 100)}%</span>
              {battery.charging ? (
                <BatteryCharging className="w-4 h-4 text-emerald-400 animate-pulse-slow" />
              ) : battery.level <= 0.15 ? (
                <BatteryWarning className="w-4 h-4 text-rose-500 animate-pulse" />
              ) : battery.level <= 0.35 ? (
                <BatteryLow className="w-4 h-4 text-amber-500" />
              ) : battery.level <= 0.70 ? (
                <BatteryMedium className="w-4 h-4 text-cyan-400" />
              ) : (
                <Battery className="w-4 h-4 text-cyan-400" />
              )}
            </div>
          </div>
        </div>

        {/* ACTIVE HUD TIMER FLOATING INDICATOR */}
        {activeTimer && (
          <div className="absolute top-14 right-6 bg-slate-950/95 border border-amber-500/40 rounded-lg px-3 py-1.5 flex items-center gap-2 z-40 shadow-lg text-[10px] font-mono text-amber-500 animate-pulse">
            <Radio className="w-3 h-3 text-amber-500 animate-spin-cw" />
            <span>
              TIMER: {Math.floor(activeTimer.secondsLeft / 60)}:
              {String(activeTimer.secondsLeft % 60).padStart(2, "0")}
            </span>
          </div>
        )}

        {/* CORE SCREEN AREA */}
        <div className="flex-1 bg-transparent flex flex-col p-4 md:p-6 overflow-hidden relative">
          
          {/* HEADER HUB TITLE with Elegant J.A.R.V.I.C. Branding */}
          <div className="flex items-center justify-between border border-cyan-500/15 bg-slate-950/40 backdrop-blur p-3 rounded-xl mb-4">
            <div>
              <h1 className="font-display font-black tracking-[0.25em] text-cyan-400 text-lg drop-shadow-[0_0_8px_rgba(34,211,238,0.3)]">J.A.R.V.I.C.</h1>
              <p className="font-mono text-[8px] text-cyan-400/50 tracking-widest uppercase">INTELLIGENT HOME OVERLAY SYSTEM // STARK-CORE</p>
            </div>
            
            {/* Quick unblock audio link in title card */}
            <button
              onClick={unlockVoiceAudio}
              className="px-2.5 py-1 rounded bg-cyan-400/10 border border-cyan-400/30 text-[9px] font-mono font-bold text-cyan-400 hover:bg-cyan-400/20 active:scale-95 transition"
              title="Activate voice cores"
            >
              🔈 UNLOCK SPEECH AUDIO
            </button>

            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full animate-pulse-slow ${jarvisState === JarvisState.SPEAKING ? "bg-amber-500" : "bg-cyan-400"}`} />
              <span className={`text-[9px] font-mono font-bold tracking-wider ${jarvisState === JarvisState.SPEAKING ? "text-amber-500" : "text-cyan-400"}`}>
                {jarvisState}
              </span>
            </div>
          </div>

          {/* THE HUD ROTATING CONCENTRIC ORB */}
          <div className="flex flex-col items-center justify-center my-2">
            <div className="w-40 h-40 relative flex items-center justify-center">
              
              {/* Pulsing Radial Background Glow */}
              <div 
                className={`absolute w-32 h-32 rounded-full blur-2xl transition-all duration-700 opacity-20 ${
                  jarvisState === JarvisState.SPEAKING ? "bg-amber-500" : "bg-cyan-400"
                }`} 
              />

              {/* Concentric Ring 1 (Outer - Slow Counter-Clockwise) */}
              <div 
                className={`absolute inset-0 rounded-full border-2 border-dashed transition-all duration-500 animate-spin-ccw ${
                  jarvisState === JarvisState.SPEAKING ? "border-amber-500/30" : "border-cyan-400/20"
                }`}
                style={{
                  borderStyle: "dashed",
                  animationDuration: jarvisState === JarvisState.LISTENING ? "5s" : jarvisState === JarvisState.THINKING ? "2s" : "15s"
                }}
              />

              {/* Concentric Ring 2 (Middle - Fast Clockwise) */}
              <div 
                className={`absolute p-4 rounded-full border border-double transition-all duration-500 animate-spin-cw`}
                style={{
                  width: "125px",
                  height: "125px",
                  borderColor: jarvisState === JarvisState.SPEAKING ? "rgba(245,158,11,0.5)" : "rgba(79,216,255,0.4)",
                  borderStyle: "double",
                  animationDuration: jarvisState === JarvisState.LISTENING ? "3s" : jarvisState === JarvisState.THINKING ? "1s" : "8s"
                }}
              />

              {/* Concentric Ring 3 (Inner - Custom Speed) */}
              <div 
                className={`absolute rounded-full border border-dotted transition-all duration-500 animate-spin-ccw`}
                style={{
                  width: "90px",
                  height: "90px",
                  borderColor: jarvisState === JarvisState.SPEAKING ? "rgba(245,158,11,0.8)" : "rgba(79,216,255,0.7)",
                  borderStyle: "dotted",
                  animationDuration: jarvisState === JarvisState.LISTENING ? "2s" : jarvisState === JarvisState.THINKING ? "0.5s" : "4s"
                }}
              />

              {/* Central Glowing Core */}
              <div 
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 shadow-lg ${
                  jarvisState === JarvisState.SPEAKING 
                    ? "bg-amber-500 shadow-amber-500/50 scale-105" 
                    : "bg-cyan-400 shadow-cyan-400/50 scale-95"
                } ${jarvisState === JarvisState.THINKING ? "animate-pulse" : ""}`}
              >
                <div className="w-3 h-3 rounded-full bg-white shadow-inner" />
              </div>

            </div>

            <span className={`text-[10px] font-mono font-bold tracking-widest mt-3 transition-colors duration-500 ${
              jarvisState === JarvisState.SPEAKING ? "text-amber-500" : "text-cyan-400"
            }`}>
              {systemStatus}
            </span>
          </div>

          {/* MIC PERMISSION WARNING HUD */}
          {micPermissionError && (
            <div className="mx-2 mb-3 bg-red-950/40 border border-red-500/30 rounded-lg p-2.5 flex flex-col gap-1.5 animate-fade-in">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
                <span className="text-[9px] font-mono font-black text-red-400 tracking-wider">HARDWARE BLOCK DETECTED</span>
              </div>
              <p className="text-[10px] text-red-300 font-mono leading-relaxed">
                Microphone access is blocked inside the preview sandbox iframe by browser security.
              </p>
              <div className="flex gap-2 mt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsTypingMode(true);
                    setMicPermissionError(false);
                  }}
                  className="flex-1 text-center bg-cyan-400/10 border border-cyan-400/20 text-cyan-400 text-[9px] font-mono font-bold py-1 px-1.5 rounded hover:bg-cyan-400/20 transition-all"
                >
                  USE KEYBOARD
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.open(window.location.href, "_blank");
                  }}
                  className="flex-1 text-center bg-red-400/10 border border-red-400/20 text-red-400 text-[9px] font-mono font-bold py-1 px-1.5 rounded hover:bg-red-400/20 transition-all"
                >
                  OPEN NEW TAB
                </button>
              </div>
            </div>
          )}

          {/* AUDIO CONTROL BUTTONS */}
          <div className="flex flex-col items-center gap-2 mb-4">
            <div className="flex items-center gap-3">
              <button
                onClick={toggleListening}
                className={`p-4 rounded-full border-2 transition-all duration-300 shadow-md ${
                  jarvisState === JarvisState.LISTENING
                    ? "bg-cyan-400/20 border-cyan-400 text-cyan-400 shadow-cyan-400/30 scale-105 animate-pulse"
                    : "bg-slate-950/80 border-cyan-400/30 text-cyan-400/80 hover:border-cyan-400/60"
                }`}
                title="Tap to trigger speech input"
              >
                {jarvisState === JarvisState.LISTENING ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              </button>
              
              <button
                onClick={() => setIsTypingMode(!isTypingMode)}
                className={`p-2.5 rounded-full border transition-all duration-200 ${
                  isTypingMode
                    ? "bg-cyan-400/10 border-cyan-400 text-cyan-400"
                    : "bg-slate-950/60 border-cyan-400/20 text-cyan-400/50"
                }`}
                title="Toggle Keyboard Typing Fallback"
              >
                <Keyboard className="w-4 h-4" />
              </button>

              <button
                onClick={() => processCommand("Daily Briefing")}
                className="p-2.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 hover:border-amber-500/60 transition-all duration-200"
                title="Trigger Bangla Daily Briefing"
              >
                <Radio className="w-4 h-4 animate-pulse" />
              </button>
            </div>

            {currentSpeechText && (
              <p className="text-xs font-mono text-center text-amber-400 px-4 max-w-full italic overflow-hidden text-ellipsis whitespace-nowrap">
                "{currentSpeechText}"
              </p>
            )}
          </div>

          {/* SPEECH ENGINE & DIAGNOSTIC PANEL */}
          <div className="mx-2 mb-4 bg-slate-950/60 border border-cyan-500/15 p-2.5 rounded-lg flex flex-col gap-2 shadow-inner">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono font-black text-cyan-400 tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                ভয়েস কন্ট্রোল ও ডায়াগনস্টিকস (VOICE CONFIGURATION)
              </span>
              <span className="text-[8px] bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 px-1 py-0.5 rounded font-mono font-bold">
                V3.5 CORE
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {/* Language Selector */}
              <div className="bg-slate-900/60 p-1.5 rounded border border-cyan-500/5 flex flex-col gap-1">
                <span className="text-[8px] font-mono text-cyan-400/40 uppercase tracking-widest flex items-center gap-1">
                  <Languages className="w-3 h-3 text-cyan-500/60" />
                  কথা বলার ভাষা (Mic Language)
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSpeechLanguage("en-US");
                      addChatMessage("Voice recognition system calibrated to English (US).", false);
                      speak("Speech recognition language configured to English.");
                    }}
                    className={`flex-1 text-[9px] font-mono font-bold py-1 rounded transition-all border ${
                      speechLanguage === "en-US"
                        ? "bg-cyan-400/20 border-cyan-400 text-cyan-400 shadow-md shadow-cyan-400/10"
                        : "bg-slate-950/40 border-cyan-400/10 text-cyan-400/40 hover:text-cyan-400/70"
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpeechLanguage("bn-BD");
                      addChatMessage("ভয়েস রিকগনিশন বাংলা ভাষায় সেট করা হয়েছে। এখন বাংলায় নির্দেশ দিন স্যার।", false);
                      speak("সিস্টেম ভাষা বাংলায় পরিবর্তিত হয়েছে।");
                    }}
                    className={`flex-1 text-[9px] font-mono font-bold py-1 rounded transition-all border ${
                      speechLanguage === "bn-BD"
                        ? "bg-amber-500/20 border-amber-500 text-amber-500 shadow-md shadow-amber-500/10"
                        : "bg-slate-950/40 border-cyan-400/10 text-cyan-400/40 hover:text-cyan-400/70"
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
              </div>

              {/* Sound Output / Unblock Engine */}
              <div className="bg-slate-900/60 p-1.5 rounded border border-cyan-500/5 flex flex-col gap-1">
                <span className="text-[8px] font-mono text-cyan-400/40 uppercase tracking-widest flex items-center gap-1">
                  {isSoundMuted ? <VolumeX className="w-3 h-3 text-red-500" /> : <Volume2 className="w-3 h-3 text-cyan-400" />}
                  আউটপুট সাউন্ড (Sound Output)
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const updatedMuted = !isSoundMuted;
                      setIsSoundMuted(updatedMuted);
                      addChatMessage(updatedMuted ? "System speakers muted." : "System speaker array active.", false);
                    }}
                    className={`flex-1 text-[9px] font-mono font-bold py-1 rounded transition-all border flex items-center justify-center gap-1 ${
                      isSoundMuted
                        ? "bg-red-500/10 border-red-500/40 text-red-400"
                        : "bg-green-500/10 border-green-500/40 text-green-400"
                    }`}
                  >
                    {isSoundMuted ? "MUTED" : "SOUND ON"}
                  </button>
                  <button
                    type="button"
                    onClick={testVoiceSynthesis}
                    className="flex-1 text-[9px] font-mono font-bold py-1 rounded transition-all border bg-cyan-400/10 border-cyan-400/30 text-cyan-400 hover:bg-cyan-400/20 active:scale-95"
                    title="Force unpause and test browser speech synthesis"
                  >
                    ভয়েস টেস্ট
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Helper Text */}
            <p className="text-[8.5px] text-cyan-400/60 leading-relaxed font-sans italic text-center border-t border-cyan-500/5 pt-1.5">
              💡 {speechLanguage === "bn-BD" 
                ? "বাংলা মাইক্রোফোন অ্যাক্টিভ করতে 'বাংলা' বাটনে ক্লিক করে গোল মাইক্রোফোনে আলতো প্রেস করুন এবং কথা বলুন।" 
                : "To command in English, click English, press the mic icon and speak."}
              {" "}সুরক্ষার কারণে যদি আওয়াজ না আসে, তবে একবার <strong>ভয়েস টেস্ট</strong> বাটনে চাপ দিন।
            </p>
          </div>

          {/* TRANSCRIPT PANEL */}
          <div className="flex-1 min-h-[140px] border border-cyan-500/10 bg-slate-950/40 rounded-lg p-3 flex flex-col gap-3 overflow-y-auto mb-4 font-sans text-xs scrollbar-thin">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col max-w-[85%] ${msg.isUser ? "self-end items-end" : "self-start items-start"}`}
              >
                <div
                  className={`px-3 py-2 rounded-lg border transition-all duration-300 ${
                    msg.isUser
                      ? "bg-amber-500/5 border-amber-500/25 text-amber-400"
                      : "bg-cyan-500/5 border-cyan-500/15 text-cyan-400"
                  }`}
                >
                  <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                </div>
                <span className={`text-[8px] font-mono mt-1 ${msg.isUser ? "text-amber-500/40" : "text-cyan-400/40"}`}>
                  {msg.isUser ? "OPERATOR" : "J.A.R.V.I.C."} // {msg.timestamp}
                </span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* SIMULATED KEYBOARD INPUT PANEL */}
          {isTypingMode && (
            <form onSubmit={handleSendMessage} className="flex gap-2 mb-4 animate-fade-in">
              <input
                type="text"
                placeholder="Submit direct vocal override, Sir..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                className="flex-1 bg-slate-950 border border-cyan-400/30 rounded-lg px-3 py-1.5 text-xs text-cyan-400 font-mono focus:outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="bg-cyan-400/10 border border-cyan-400/30 hover:bg-cyan-400/20 text-cyan-400 rounded-lg p-2 transition-all"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* INSTALLED APPLICATIONS MATRIX */}
          <div className="border border-cyan-500/10 bg-slate-950/20 p-2.5 rounded-lg">
            <h3 className="font-mono text-[9px] text-cyan-400/50 mb-2 tracking-wider">
              SCAN_SYSTEM_APPLICATIONS // LINKED SHORTCUTS
            </h3>
            <div className="grid grid-cols-4 gap-2">
              {INSTALLED_APPS.map((app, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    if (app.name === "Settings") {
                      setShowSettingsModal(true);
                      addSystemMessage("Bypassing firewall arrays, opening diagnostics.");
                    } else if (app.name === "Camera") {
                      setIsFlashlightOn(!isFlashlightOn);
                      addSystemMessage(isFlashlightOn ? "Deactivating spotlight, Sir." : "Initializing system flashlight spotlight, Sir.");
                    } else if (app.name === "Notes") {
                      setShowNotesModal(true);
                      addSystemMessage(speechLanguage === "bn-BD" ? "নোটবুক খোলা হচ্ছে স্যার।" : "Accessing encrypted Stark ledger. Decrypting operator logbooks, Sir.");
                    } else {
                      setToastApp(app);
                      setShowToast(true);
                      addSystemMessage(`Opening ${app.name}, Sir.`);
                      setTimeout(() => {
                        setShowToast(false);
                        window.open(app.url, "_blank");
                      }, 2000);
                    }
                  }}
                  className="bg-slate-950/60 border border-cyan-500/10 hover:border-cyan-400/40 rounded-lg p-2 flex flex-col items-center justify-center gap-1.5 transition-all duration-200"
                >
                  <div className="p-1 rounded-md bg-slate-900 border border-cyan-400/15">
                    {app.icon}
                  </div>
                  <span className="text-[8px] font-mono text-cyan-400/80 truncate w-full text-center">
                    {app.name.toUpperCase()}
                  </span>
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Dynamic Holographic Footer Controls */}
        <div className="h-12 bg-slate-950/40 border-t border-cyan-500/10 flex items-center justify-between px-6 z-40 select-none">
          <div className="text-[10px] font-mono text-cyan-400/40 uppercase tracking-widest hidden sm:block">
            SECURITY STATUS: SAFE // SECURE-LINK PROTOCOL ACTIVE
          </div>

          <div className="flex items-center gap-6">
            <button 
              onClick={() => {
                if (showDialer) setShowDialer(false);
                else if (showSettingsModal) setShowSettingsModal(false);
                else if (showNotesModal) {
                  setShowNotesModal(false);
                  setIsRecordingNote(false);
                }
                else addChatMessage("System back command received.", false);
              }}
              className="text-[10px] font-mono font-bold text-cyan-400/60 hover:text-cyan-400 transition flex items-center gap-1" 
            >
              <span>[← BACK]</span>
            </button>
            <button 
              onClick={() => {
                setShowDialer(false);
                setShowSettingsModal(false);
                setShowNotesModal(false);
                setIsRecordingNote(false);
                addChatMessage("Resetting core terminal views.", false);
              }}
              className="text-[10px] font-mono font-bold text-cyan-400/60 hover:text-cyan-400 transition flex items-center gap-1" 
            >
              <span>[⌂ RESET OVERLAY]</span>
            </button>
            <button 
              onClick={() => addChatMessage("Reviewing primary application logs.", false)}
              className="text-[10px] font-mono font-bold text-cyan-400/60 hover:text-cyan-400 transition flex items-center gap-1" 
            >
              <span>[☰ DIALOG LOGS]</span>
            </button>
          </div>

          <div className="text-[10px] font-mono text-cyan-400/60 font-bold hidden sm:block">
            STARK ENT. © 2026
          </div>
        </div>

        {/* SLIDING DYNAMIC APP LAUNCH TOAST */}
        {showToast && toastApp && (
          <div className="absolute top-12 left-4 right-4 bg-slate-950 border-2 border-amber-500 rounded-xl p-3 flex items-center gap-3 z-50 shadow-[0_10px_30px_rgba(0,0,0,0.8)] animate-slide-down">
            <div className="p-2 rounded-lg bg-slate-900 border border-amber-500/30">
              {toastApp.icon}
            </div>
            <div>
              <p className="text-[10px] font-mono font-black text-amber-500 tracking-wider">LAUNCHING PROCESS...</p>
              <p className="text-sm font-bold text-white font-sans">{toastApp.name.toUpperCase()}</p>
            </div>
          </div>
        )}

        {/* SIMULATED SETTINGS OVERLAY PANEL */}
        {showSettingsModal && (
          <div className="absolute inset-0 bg-slate-950/95 z-50 p-6 flex flex-col font-mono text-xs text-cyan-400 animate-slide-up select-none">
            <div className="flex justify-between items-center border-b border-cyan-400/20 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-cyan-400 animate-pulse" />
                <h2 className="text-sm font-bold">SYSTEM CONFIG MATRIX</h2>
              </div>
              <button 
                onClick={() => setShowSettingsModal(false)}
                className="p-1 rounded bg-slate-900 border border-cyan-400/20 hover:border-cyan-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 flex flex-col gap-4 overflow-y-auto">
              {/* Wi-Fi Toggle */}
              <div className="flex justify-between items-center border border-cyan-400/10 p-3 rounded bg-slate-900/40">
                <div>
                  <p className="font-bold">STARK INTERNET ROUTER</p>
                  <p className="text-[9px] text-cyan-400/50">WIFI ACCESS BYPASS LINK</p>
                </div>
                <button
                  onClick={() => setIsWifiOn(!isWifiOn)}
                  className={`px-3 py-1 rounded border font-bold text-[10px] transition ${
                    isWifiOn ? "bg-cyan-400/20 border-cyan-400 text-cyan-400" : "bg-slate-900 border-red-500 text-red-500"
                  }`}
                >
                  {isWifiOn ? "CONNECTED" : "TERMINATED"}
                </button>
              </div>

              {/* Bluetooth Toggle */}
              <div className="flex justify-between items-center border border-cyan-400/10 p-3 rounded bg-slate-900/40">
                <div>
                  <p className="font-bold">BLUETOOTH LINK</p>
                  <p className="text-[9px] text-cyan-400/50">LOCAL SYSTEM VOICE ANTENNA</p>
                </div>
                <button
                  onClick={() => setIsBluetoothOn(!isBluetoothOn)}
                  className={`px-3 py-1 rounded border font-bold text-[10px] transition ${
                    isBluetoothOn ? "bg-cyan-400/20 border-cyan-400 text-cyan-400" : "bg-slate-900 border-red-500 text-red-500"
                  }`}
                >
                  {isBluetoothOn ? "ACTIVE" : "OFFLINE"}
                </button>
              </div>

              {/* Wake Word Background Toggle */}
              <div className="flex justify-between items-center border border-cyan-400/10 p-3 rounded bg-slate-900/40">
                <div>
                  <p className="font-bold">VOICE WAKE WORD</p>
                  <p className="text-[9px] text-cyan-400/50">BACKGROUND VOICE MONITORING SERVICE</p>
                </div>
                <button
                  onClick={() => {
                    const newState = !isWakeWordActive;
                    setIsWakeWordActive(newState);
                    addChatMessage(`Voice wake-word background monitoring ${newState ? "ACTIVATED" : "PAUSED"}.`, false);
                    speak(newState ? "Background monitoring wake-word active, Sir." : "Voice monitoring suspended.");
                  }}
                  className={`px-3 py-1 rounded border font-bold text-[10px] transition ${
                    isWakeWordActive ? "bg-emerald-500/20 border-emerald-500 text-emerald-400" : "bg-slate-900 border-rose-500 text-rose-500"
                  }`}
                >
                  {isWakeWordActive ? "ACTIVE" : "PAUSED"}
                </button>
              </div>

              {/* Stark Core Cooling */}
              <div className="border border-cyan-400/10 p-3 rounded bg-slate-900/40 flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <p className="font-bold">STARK CORE COOLING FLOW</p>
                  <button 
                    onClick={() => setStarkCoreStatus(prev => prev === "OPTIMAL (100%)" ? "BOOSTED (150%)" : "OPTIMAL (100%)")}
                    className="text-[9px] bg-cyan-400/10 border border-cyan-400/30 px-1.5 py-0.5 rounded hover:bg-cyan-400/20"
                  >
                    {starkCoreStatus}
                  </button>
                </div>
                <div className="w-full bg-slate-950 h-2.5 rounded border border-cyan-400/20 overflow-hidden">
                  <div className="h-full bg-cyan-400 animate-pulse" style={{ width: starkCoreStatus.includes("BOOSTED") ? "100%" : "65%" }} />
                </div>
                <div className="flex justify-between text-[9px] text-cyan-400/50">
                  <span>TEMP: {starkCoreStatus.includes("BOOSTED") ? "22.4 °C" : "34.2 °C"}</span>
                  <span>FLOW RATE: {starkCoreStatus.includes("BOOSTED") ? "12.8 L/S" : "8.5 L/S"}</span>
                </div>
              </div>

              {/* Security Diagnostics */}
              <div className="border border-cyan-400/10 p-3 rounded bg-slate-900/40 flex flex-col gap-2">
                <p className="font-bold">SECURITY BYPASS ENVELOPE</p>
                <div className="flex items-center gap-2 text-green-400 text-[10px]">
                  <ShieldCheck className="w-4 h-4 text-green-400" />
                  <span>ALL ENCRYPTION PROTOCOLS NORMAL</span>
                </div>
              </div>

              {/* Netlify Integration & Deployment Panel */}
              <div className="border border-amber-500/20 p-3 rounded bg-slate-900/40 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-amber-400 flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-amber-500 animate-pulse" />
                    NETLIFY CLOUD DEPLOYMENT
                  </p>
                  <span className="text-[8px] bg-amber-500/10 border border-amber-500/30 text-amber-400 px-1.5 py-0.5 rounded font-bold font-mono">
                    ONLINE-READY
                  </span>
                </div>

                <p className="text-[10px] text-cyan-400/70 leading-relaxed font-sans mt-0.5">
                  নেটলিফাইতে সুন্দরভাবে ডিপ্লয় এবং ব্যবহারের জন্য এই সিস্টেমটি সম্পূর্ণ উপযোগী করে তৈরি করা হয়েছে।
                </p>

                <div className="grid grid-cols-2 gap-2 mt-1 font-mono text-[9px]">
                  <div className="bg-slate-950 p-2 rounded border border-cyan-500/10 flex flex-col gap-0.5">
                    <span className="text-cyan-400/40">CONFIG FILE:</span>
                    <span className="text-green-400 font-bold">netlify.toml [OK]</span>
                  </div>
                  <div className="bg-slate-950 p-2 rounded border border-cyan-500/10 flex flex-col gap-0.5">
                    <span className="text-cyan-400/40">SPA REDIRECT:</span>
                    <span className="text-green-400 font-bold">/* → index.html [OK]</span>
                  </div>
                </div>

                <div className="mt-1.5">
                  <p className="font-bold text-[10px] text-amber-400 mb-1">ডিপ্লয়মেন্ট নির্দেশিকা (Steps to Deploy):</p>
                  <ul className="list-decimal pl-4 text-[10px] text-cyan-400/80 flex flex-col gap-1 font-sans">
                    <li>
                      <strong>netlify.toml</strong> ফাইলটি রুটে এড করা হয়েছে যা সিঙ্গেল পেইজ রাউটিং হ্যান্ডেল করবে।
                    </li>
                    <li>
                      ডিপ্লয়মেন্টে বিল্ড কমান্ড দিন <code>npm run build</code> এবং পাবলিশ ডিরেক্টরি <code>dist</code> সিলেক্ট করুন।
                    </li>
                    <li>
                      নেটলিফাই ড্যাশবোর্ডে গিয়ে এনভায়রনমেন্ট ভ্যারিয়েবলে <strong>VITE_GEMINI_API_KEY</strong> এড করুন, যাতে আপনার নিজস্ব এআই ব্রেইন ক্লায়েন্ট সাইড থেকে সক্রিয় থাকে!
                    </li>
                    <li>
                      সার্ভার অফলাইন থাকলে অ্যাপটি চমৎকার অফলাইন-সিমুলেটর এবং লোকাল ব্রিফিং মোডে স্বয়ংক্রিয়ভাবে রান করবে!
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                setShowSettingsModal(false);
                addSystemMessage("Diagnostic array completed. Systems operating at peak throughput, Sir.");
              }}
              className="mt-4 w-full bg-cyan-400/10 border border-cyan-400/30 hover:bg-cyan-400/20 text-cyan-400 font-bold py-2 rounded transition"
            >
              FINALIZE INTEGRATION
            </button>
          </div>
        )}

        {/* SIMULATED TELEPHONE DIALER OVERLAY */}
        {showDialer && (
          <div className="absolute inset-0 bg-slate-950/95 z-50 p-6 flex flex-col font-mono text-cyan-400 animate-slide-up select-none">
            <div className="flex justify-between items-center border-b border-cyan-400/20 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Phone className="w-5 h-5 text-cyan-400" />
                <h2 className="text-sm font-bold">COMMUNICATIONS LINK</h2>
              </div>
              <button 
                onClick={() => {
                  setShowDialer(false);
                  setDialNumber("");
                }}
                className="p-1 rounded bg-slate-900 border border-cyan-400/20 hover:border-cyan-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dial Screen */}
            <div className="bg-slate-950 border border-cyan-400/30 rounded-lg p-4 text-center text-lg font-bold text-white mb-6 tracking-widest min-h-[50px] flex items-center justify-center">
              {dialNumber || "ENTER TERMINAL"}
            </div>

            {/* Keypad */}
            <div className="grid grid-cols-3 gap-3 max-w-[280px] mx-auto mb-6">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((num) => (
                <button
                  key={num}
                  onClick={() => setDialNumber((prev) => prev + num)}
                  className="w-14 h-14 rounded-full bg-slate-900 border border-cyan-400/10 hover:border-cyan-400 hover:bg-cyan-400/10 text-cyan-400 text-lg font-bold flex items-center justify-center transition-all"
                >
                  {num}
                </button>
              ))}
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => setDialNumber("")}
                className="flex-1 border border-cyan-400/20 hover:border-cyan-400 bg-slate-950 py-2 rounded text-xs text-center transition"
              >
                CLEAR
              </button>
              <button
                onClick={() => {
                  if (dialNumber) {
                    addSystemMessage(`Establishing encrypted audio link to ${dialNumber}, Sir.`);
                    setShowDialer(false);
                    setDialNumber("");
                  }
                }}
                className="flex-1 bg-cyan-400/20 border border-cyan-400 hover:bg-cyan-400/30 py-2 rounded text-xs text-center transition font-bold"
              >
                ESTABLISH CONNECT
              </button>
            </div>
          </div>
        )}

        {/* SIMULATED NOTES LEDGER OVERLAY */}
        {showNotesModal && (
          <div className="absolute inset-0 bg-slate-950/95 z-50 p-6 flex flex-col font-mono text-xs text-cyan-400 animate-slide-up">
            <div className="flex justify-between items-center border-b border-cyan-400/20 pb-3 mb-4 select-none">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-400 animate-pulse" />
                <h2 className="text-sm font-bold tracking-widest text-emerald-400">STARK SECURE LEDGER // LOGBOOKS</h2>
              </div>
              <button 
                onClick={() => {
                  setShowNotesModal(false);
                  setIsRecordingNote(false);
                }}
                className="p-1 rounded bg-slate-900 border border-cyan-400/20 hover:border-cyan-400 text-cyan-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Note Creation Block */}
            <div className="bg-slate-900/60 border border-emerald-500/20 rounded-lg p-3.5 mb-4 flex flex-col gap-3">
              <span className="text-[9px] font-bold text-emerald-400 tracking-wider uppercase">
                {speechLanguage === "bn-BD" ? "নতুন নোট সংযোজন (CREATE SECURE ENTRY)" : "CREATE NEW LOG ENTRY"}
              </span>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={
                    speechLanguage === "bn-BD" 
                      ? "এখানে টাইপ করুন বা মাইক প্রেস করুন..." 
                      : "Record direct thoughts or voice command..."
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleAddNote();
                    }
                  }}
                  className="flex-1 bg-slate-950 border border-cyan-400/30 rounded-lg px-3 py-2 text-xs text-cyan-400 font-mono focus:outline-none focus:border-cyan-400 placeholder-cyan-500/40"
                />

                {/* Local Microphone Button for Voice Notes */}
                <button
                  type="button"
                  onClick={handleVoiceNote}
                  className={`p-2 rounded-lg border transition-all duration-300 ${
                    isRecordingNote
                      ? "bg-red-500/20 border-red-500 text-red-500 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.4)]"
                      : "bg-slate-950 border-cyan-400/30 text-cyan-400 hover:bg-cyan-400/10 hover:border-cyan-400"
                  }`}
                  title="Record Note via Voice"
                >
                  {isRecordingNote ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                {/* Add/Save Note Button */}
                <button
                  type="button"
                  onClick={() => handleAddNote()}
                  className="bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 text-emerald-400 rounded-lg px-3 py-2 transition-all flex items-center gap-1.5 font-bold"
                  title="Save Log Entry"
                >
                  <Plus className="w-4 h-4" />
                  <span>SAVE</span>
                </button>
              </div>

              {isRecordingNote && (
                <p className="text-[10px] text-red-400 animate-pulse flex items-center gap-1.5 font-mono italic">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  {speechLanguage === "bn-BD" 
                    ? "মাইক্রোফোন চালু - বলুন স্যার..." 
                    : "Mic is live. Speak your mind, Sir..."}
                </p>
              )}
            </div>

            {/* Note Records List */}
            <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1 scrollbar-thin">
              <span className="text-[9px] font-bold text-cyan-400/50 tracking-wider uppercase mb-1">
                {speechLanguage === "bn-BD" ? "সংরক্ষিত ফাইল সমুহ (DECRYPTED LOG ARCHIVE)" : "DECRYPTED SECURE LOG ARCHIVE"}
              </span>

              {notesList.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-cyan-500/15 rounded-lg p-8 text-center text-cyan-400/30 font-mono gap-1">
                  <FileText className="w-8 h-8 opacity-30 animate-pulse mb-1" />
                  <p className="text-[10px] font-bold">LEDGER DIRECTORY EMPTY</p>
                  <p className="text-[9px] opacity-60">No decrypted notes logged in secondary storage database arrays.</p>
                </div>
              ) : (
                notesList.map((note) => (
                  <div 
                    key={note.id} 
                    className="group border border-cyan-500/10 bg-slate-900/30 hover:border-cyan-400/30 p-3 rounded-lg flex justify-between items-start gap-4 transition duration-200"
                  >
                    <div className="flex-1 flex flex-col gap-1.5">
                      <p className="text-cyan-200 text-xs font-sans leading-relaxed select-text selection:bg-cyan-400/30">
                        {note.text}
                      </p>
                      <span className="text-[9px] text-cyan-400/40 font-mono font-bold tracking-wider uppercase">
                        LOGGED // {note.timestamp}
                      </span>
                    </div>

                    <button
                      onClick={() => handleDeleteNote(note.id)}
                      className="p-1.5 rounded bg-slate-950 border border-cyan-500/10 hover:border-red-500/50 text-cyan-500/60 hover:text-red-400 transition"
                      title="Purge Entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-cyan-400/10 flex justify-between items-center text-[9px] text-cyan-400/40 select-none">
              <span>ACTIVE LEDGER CAP: {notesList.length} LOGS</span>
              <span>STARK ENCRYPTED // COGNITIVE STORAGE ARRAY</span>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
