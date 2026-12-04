
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, unquote
import asyncio
import json
import os
import re
import uuid
import edge_tts

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "generated")
os.makedirs(OUTPUT_DIR, exist_ok=True)


class VoiceProHandler(BaseHTTPRequestHandler):

    def send_json(self, status, data):
        body = json.dumps(data).encode("utf-8")

        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header(
            "Access-Control-Allow-Methods",
            "POST, GET, OPTIONS"
        )
        self.send_header(
            "Access-Control-Allow-Headers",
            "Content-Type"
        )
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header(
            "Access-Control-Allow-Methods",
            "POST, GET, OPTIONS"
        )
        self.send_header(
            "Access-Control-Allow-Headers",
            "Content-Type"
        )
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path).path

        # Check whether the backend is running
        if path == "/":
            self.send_json(200, {
                "message": "VoicePro MP3 backend is running."
            })
            return

        # Get available Edge TTS voices
        if path == "/voices":
            try:
                voices = asyncio.run(edge_tts.list_voices())

                voice_list = [
                    {
                        "name": item["FriendlyName"],
                        "shortName": item["ShortName"],
                        "locale": item["Locale"],
                        "gender": item["Gender"]
                    }
                    for item in voices
                ]

                self.send_json(200, voice_list)

            except Exception as error:
                self.send_json(500, {
                    "error": str(error)
                })

            return

        # Download generated MP3
        if path.startswith("/download/"):
            filename = unquote(
                path[len("/download/"):]
            )

            if not re.fullmatch(
                r"voicepro-[a-f0-9]{32}\.mp3",
                filename
            ):
                self.send_json(400, {
                    "error": "Invalid filename."
                })
                return

            filepath = os.path.join(
                OUTPUT_DIR,
                filename
            )

            if not os.path.isfile(filepath):
                self.send_json(404, {
                    "error": "MP3 file not found."
                })
                return

            self.send_response(200)
            self.send_header("Content-Type", "audio/mpeg")
            self.send_header(
                "Content-Disposition",
                f'attachment; filename="{filename}"'
            )
            self.send_header(
                "Content-Length",
                str(os.path.getsize(filepath))
            )
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()

            with open(filepath, "rb") as audio:
                self.wfile.write(audio.read())

            return

        self.send_json(404, {
            "error": "Endpoint not found."
        })

    def do_POST(self):
        if self.path != "/generate":
            self.send_json(404, {
                "error": "Endpoint not found."
            })
            return

        try:
            length = int(
                self.headers.get("Content-Length", 0)
            )

            if length <= 0 or length > 100000:
                self.send_json(400, {
                    "error": "Invalid request size."
                })
                return

            data = json.loads(
                self.rfile.read(length)
            )

            text = data.get("text", "").strip()
            voice = data.get(
                "voice",
                "en-US-AriaNeural"
            )

            rate = max(
                -50,
                min(100, int(data.get("rate", 0)))
            )

            pitch = max(
                -50,
                min(50, int(data.get("pitch", 0)))
            )

            volume = max(
                -50,
                min(50, int(data.get("volume", 0)))
            )

            if not text:
                self.send_json(400, {
                    "error": "Please enter some text."
                })
                return

            if len(text) > 5000:
                self.send_json(400, {
                    "error": "Text must be 5,000 characters or fewer."
                })
                return

            filename = (
                f"voicepro-{uuid.uuid4().hex}.mp3"
            )

            filepath = os.path.join(
                OUTPUT_DIR,
                filename
            )

            async def create_audio():
                communicate = edge_tts.Communicate(
                    text,
                    voice,
                    rate=f"{rate:+d}%",
                    pitch=f"{pitch:+d}Hz",
                    volume=f"{volume:+d}%",
                )

                await communicate.save(filepath)

            asyncio.run(create_audio())

            self.send_json(200, {
                "success": True,
                "filename": filename,
                "downloadUrl": (
                    f"http://127.0.0.1:8000/download/{filename}"
                )
            })

        except Exception as error:
            self.send_json(500, {
                "error": str(error)
            })


if __name__ == "__main__":
    server = HTTPServer(
        ("127.0.0.1", 8000),
        VoiceProHandler
    )

    print(
        "VoicePro MP3 server running at "
        "http://127.0.0.1:8000"
    )

    server.serve_forever()
