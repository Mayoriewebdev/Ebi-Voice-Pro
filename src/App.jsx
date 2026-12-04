
import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [text, setText] = useState("");
  const [voices, setVoices] = useState([]);
  const [voice, setVoice] = useState("");
  const [speed, setSpeed] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [volume, setVolume] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);

  // MP3 generation settings
  const [mp3Voices, setMp3Voices] = useState([]);
  const [mp3Voice, setMp3Voice] = useState("en-NG-EzinneNeural");
  const [generating, setGenerating] = useState(false);
  const [mp3Message, setMp3Message] = useState("");

  // Load browser speech voices
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;

    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      setVoices(available);

      if (available.length && !voice) {
        setVoice(available[0].name);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
    };
  }, []);

  // Load AI voices from the VoicePro Python backend
  useEffect(() => {
    const loadMp3Voices = async () => {
      try {
        const response = await fetch("https://ebi-voice-pro.onrender.com/voices");

        if (!response.ok) {
          throw new Error("Could not load AI voices.");
        }

        const available = await response.json();

        setMp3Voices(available);

        const preferredVoice = available.find(
          (item) => item.shortName === "en-NG-EzinneNeural"
        );

        const fallbackVoice = available.find(
          (item) => item.shortName === "en-US-AriaNeural"
        );

        if (preferredVoice) {
          setMp3Voice(preferredVoice.shortName);
        } else if (fallbackVoice) {
          setMp3Voice(fallbackVoice.shortName);
        } else if (available.length) {
          setMp3Voice(available[0].shortName);
        }
      } catch (error) {
        console.error("Voice loading error:", error);
        setMp3Message(
          "Could not connect to the MP3 server. Make sure the backend is running."
        );
      }
    };

    loadMp3Voices();
  }, []);

  // Browser speech preview
  const speak = () => {
    if (!text.trim()) {
      alert("Please enter some text first.");
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const selectedVoice = voices.find((item) => item.name === voice);

    if (selectedVoice) utterance.voice = selectedVoice;

    utterance.rate = speed;
    utterance.pitch = pitch;
    utterance.volume = volume;

    utterance.onstart = () => {
      setPlaying(true);
      setPaused(false);
    };

    utterance.onend = () => {
      setPlaying(false);
      setPaused(false);
    };

    utterance.onerror = () => {
      setPlaying(false);
      setPaused(false);
    };

    window.speechSynthesis.speak(utterance);
  };

  const pauseSpeech = () => {
    window.speechSynthesis.pause();
    setPaused(true);
  };

  const resumeSpeech = () => {
    window.speechSynthesis.resume();
    setPaused(false);
  };

  const stopSpeech = () => {
    window.speechSynthesis.cancel();
    setPlaying(false);
    setPaused(false);
  };

  const clearText = () => {
    stopSpeech();
    setText("");
    setMp3Message("");
  };

  // Generate and download an actual MP3 file
  const downloadMp3 = async () => {
    if (!text.trim()) {
      alert("Please enter some text first.");
      return;
    }

    if (text.length > 5000) {
      alert("Your text must be 5,000 characters or fewer.");
      return;
    }

    if (!mp3Voice) {
      alert("Please select an AI voice.");
      return;
    }

    setGenerating(true);
    setMp3Message("Generating your MP3 audio. Please wait...");

    try {
      const response = await fetch("http://127.0.0.1:8000/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: text,
          voice: mp3Voice,
          rate: Math.round((speed - 1) * 100),
          pitch: Math.round((pitch - 1) * 20),
          volume: Math.round((volume - 1) * 50),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "MP3 generation failed.");
      }

      // Trigger the MP3 download
      const link = document.createElement("a");
      link.href = result.downloadUrl;
      link.download = result.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setMp3Message("Your MP3 has been generated successfully!");
    } catch (error) {
      console.error("MP3 generation error:", error);
      setMp3Message(
        error.message || "Something went wrong while generating your MP3."
      );
    } finally {
      setGenerating(false);
    }
  };

  const supported = "speechSynthesis" in window;

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#">
          <span className="brand-icon">V</span>
          <span>Voice<span>Pro</span></span>
        </a>

        <div className="header-label">
          <span className="status-dot"></span>
          Free Text-to-Speech Studio
        </div>
      </header>

      <main className="main-content">
        <section className="hero">
          <div className="eyebrow">YOUR PERSONAL VOICE STUDIO</div>
          <h1>Give your words a <span>voice.</span></h1>
          <p>
            Turn your text into speech instantly. Choose a voice,
            customize the sound, and listen directly from your browser.
          </p>
        </section>

        {!supported ? (
          <div className="notice">
            Your browser does not support text-to-speech. Please try a
            recent version of Chrome, Edge or Safari.
          </div>
        ) : (
          <section className="workspace">
            <div className="editor-panel">
              <div className="panel-heading">
                <div>
                  <span className="step-label">01 — YOUR SCRIPT</span>
                  <h2>Enter your text</h2>
                </div>
                <button className="clear-button" onClick={clearText}>
                  Clear text
                </button>
              </div>

              <textarea
                value={text}
                maxLength={5000}
                onChange={(e) => setText(e.target.value)}
                placeholder="Start typing or paste your text here... Your words will come to life when you press Generate Speech."
              />

              <div className="editor-footer">
                <span>{text.length} / 5,000 characters</span>
                <span>
                  {text.trim() ? text.trim().split(/\s+/).length : 0} words
                </span>
              </div>
            </div>

            <div className="settings-panel">
              <div className="panel-heading">
                <div>
                  <span className="step-label">02 — VOICE SETTINGS</span>
                  <h2>Customize your voice</h2>
                </div>
              </div>

              <label className="field-label" htmlFor="voice">
                Browser preview voice
              </label>

              <select
                id="voice"
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
              >
                {voices.length === 0 && (
                  <option value="">Loading available voices...</option>
                )}

                {voices.map((item) => (
                  <option
                    key={`${item.name}-${item.lang}`}
                    value={item.name}
                  >
                    {item.name} ({item.lang})
                  </option>
                ))}
              </select>

              <div style={{ marginTop: "22px" }}>
                <label className="field-label" htmlFor="mp3Voice">
                  AI voice for MP3 download
                </label>

                <select
                  id="mp3Voice"
                  value={mp3Voice}
                  onChange={(e) => setMp3Voice(e.target.value)}
                >
                  {mp3Voices.length === 0 && (
                    <option value="">Loading AI voices...</option>
                  )}

                  {mp3Voices.map((item) => (
                    <option key={item.shortName} value={item.shortName}>
                      {item.name} ({item.locale})
                    </option>
                  ))}
                </select>
              </div>

              <div className="range-field">
                <div className="range-heading">
                  <label htmlFor="speed">Speaking speed</label>
                  <strong>{speed.toFixed(1)}x</strong>
                </div>
                <input
                  id="speed"
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                />
                <div className="range-labels">
                  <span>Slow</span><span>Fast</span>
                </div>
              </div>

              <div className="range-field">
                <div className="range-heading">
                  <label htmlFor="pitch">Voice pitch</label>
                  <strong>{pitch.toFixed(1)}</strong>
                </div>
                <input
                  id="pitch"
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                />
                <div className="range-labels">
                  <span>Low</span><span>High</span>
                </div>
              </div>

              <div className="range-field">
                <div className="range-heading">
                  <label htmlFor="volume">Volume</label>
                  <strong>{Math.round(volume * 100)}%</strong>
                </div>
                <input
                  id="volume"
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                />
                <div className="range-labels">
                  <span>Quiet</span><span>Loud</span>
                </div>
              </div>
            </div>

            <div className="player-panel">
              <div className="player-info">
                <div className="sound-icon">♫</div>
                <div>
                  <h3>Your speech preview</h3>
                  <p>
                    {playing
                      ? paused
                        ? "Speech paused"
                        : "Your speech is playing"
                      : "Ready to generate speech"}
                  </p>
                </div>
              </div>

              <div className="player-actions">
                <button
                  className="play-button"
                  onClick={speak}
                  disabled={!text.trim() || voices.length === 0}
                >
                  ▶ Generate Speech
                </button>

                {playing && !paused && (
                  <button className="secondary-button" onClick={pauseSpeech}>
                    Pause
                  </button>
                )}

                {playing && paused && (
                  <button className="secondary-button" onClick={resumeSpeech}>
                    Resume
                  </button>
                )}

                {playing && (
                  <button className="secondary-button" onClick={stopSpeech}>
                    Stop
                  </button>
                )}
              </div>

              <div style={{ marginTop: "24px" }}>
                <button
                  className="play-button"
                  onClick={downloadMp3}
                  disabled={
                    !text.trim() ||
                    !mp3Voice ||
                    mp3Voices.length === 0 ||
                    generating
                  }
                >
                  {generating ? "Generating MP3..." : "⬇ Download MP3"}
                </button>

                {mp3Message && (
                  <p
                    role="status"
                    aria-live="polite"
                    style={{ marginTop: "12px" }}
                  >
                    {mp3Message}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        <footer className="footer">
          <span>© 2026 VoicePro</span>
          <span>Simple words. Powerful voices.</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
