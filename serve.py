"""Serve AgriAlly locally and proxy Bhashini speech with server-side credentials."""
import argparse
import base64
import json
import math
import os
from functools import lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen

CONFIG_URL = "https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline"
SERVICES = {
    "hi": "Bhashini/IITM/TTS",
    "ta": "Bhashini/IITM/TTS",
    "te": "Bhashini/IITM/TTS",
    "bho": "Bhashini/IISC/TTS",
}


def post_json(url, payload, headers):
    request = Request(
        url, json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        {"Content-Type": "application/json", **headers},
    )
    with urlopen(request, timeout=25) as response:
        return json.load(response)


@lru_cache(maxsize=len(SERVICES))
def speech_config(language):
    config = post_json(CONFIG_URL, {
        "pipelineTasks": [{"taskType": "tts", "config": {"language": {"sourceLanguage": language}}}],
        "pipelineRequestConfig": {"pipelineId": os.environ["BHASHINI_PIPELINE_ID"]},
    }, {"userID": os.environ["BHASHINI_USER_ID"], "ulcaApiKey": os.environ["BHASHINI_ULCA_API_KEY"]})
    endpoint = config["pipelineInferenceAPIEndPoint"]
    if not endpoint["callbackUrl"].startswith("https://"):
        raise ValueError("Bhashini callback must use HTTPS")
    return endpoint


def synthesize(language, text):
    endpoint = speech_config(language)
    auth = endpoint["inferenceApiKey"]
    response = post_json(endpoint["callbackUrl"], {
        "pipelineTasks": [{"taskType": "tts", "config": {
            "language": {"sourceLanguage": language},
            "serviceId": SERVICES[language],
            "gender": "female",
            "audioFormat": "wav",
        }}],
        "inputData": {"input": [{"source": text}]},
    }, {auth["name"]: auth["value"]})
    audio = next(task["audio"] for task in response["pipelineResponse"] if task["taskType"] == "tts")
    return base64.b64decode(audio[0]["audioContent"], validate=True)


def map_response(kind, params):
    if kind == "place":
        query = params.get("q", [""])[0].strip()
        if not 0 < len(query) <= 100:
            raise ValueError("Invalid place")
        endpoints = ["https://photon.komoot.io/api/?" + urlencode({"q": query, "limit": 5})]
        result_key = "features"
    else:
        lat = float(params.get("lat", ["nan"])[0])
        lon = float(params.get("lon", ["nan"])[0])
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError("Invalid coordinates")
        lat_delta = 0.046
        lon_delta = min(180, lat_delta / max(0.001, math.cos(math.radians(lat))))
        west = (lon - lon_delta + 540) % 360 - 180
        east = (lon + lon_delta + 540) % 360 - 180
        bbox = ",".join(f"{value:.5f}" for value in (
            max(-90, lat - lat_delta), -180 if lon_delta == 180 else west,
            min(90, lat + lat_delta), 180 if lon_delta == 180 else east,
        ))
        tags = [
            '["natural"="water"]["water"~"^(pond|reservoir|lake|basin)$"]',
            '["landuse"="reservoir"]', '["waterway"="canal"]["name"]',
            '["man_made"="water_well"]', '["natural"="spring"]',
        ]
        query = f"[out:json][timeout:8][bbox:{bbox}];(" + "".join(
            "nwr" + tag + ";" for tag in tags
        ) + ");out body center qt 500;"
        global_provider = "https://overpass.private.coffee/api/interpreter"
        if 6 <= lat <= 38 and 67 <= lon <= 98:
            providers = ["https://ovp.dresel.systems/api-as/interpreter", global_provider]
        else:
            providers = [global_provider, "https://overpass-api.de/api/interpreter"]
        endpoints = [host + "?" + urlencode({"data": query}) for host in providers]
        result_key = "elements"

    for endpoint in endpoints:
        try:
            request = Request(endpoint, headers={"User-Agent": "AgriAlly prototype / Water Sources"})
            with urlopen(request, timeout=12) as response:
                data = json.loads(response.read(2_000_000))
            if isinstance(data, dict) and isinstance(data.get(result_key), list) and not data.get("remark"):
                return data
        except (OSError, ValueError):
            continue
    raise OSError("Map providers unavailable")


class AppServer(ThreadingHTTPServer):
    request_queue_size = 32


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(Path(__file__).resolve().parent), **kwargs)

    def do_GET(self):
        target = urlsplit(self.path)
        if target.path == "/api/voice/status":
            configured = all(os.environ.get(key) for key in
                             ("BHASHINI_PIPELINE_ID", "BHASHINI_USER_ID", "BHASHINI_ULCA_API_KEY"))
            body = json.dumps({"configured": configured}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if target.path not in ("/api/map/place", "/api/map/water"):
            return super().do_GET()
        try:
            data = map_response(target.path.rsplit("/", 1)[-1], parse_qs(target.query))
        except ValueError:
            self.send_error(400, "Invalid map request")
            return
        except OSError:
            self.send_error(502, "Map service unavailable")
            return
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/api/voice":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 8192:
                raise ValueError
            payload = json.loads(self.rfile.read(length))
            language, text = payload["language"], payload["text"]
            if language not in SERVICES or not isinstance(text, str) or not 0 < len(text.strip()) <= 900:
                raise ValueError
        except (ValueError, KeyError, TypeError):
            self.send_error(400, "Invalid voice request")
            return
        if not all(os.environ.get(key) for key in
                   ("BHASHINI_PIPELINE_ID", "BHASHINI_USER_ID", "BHASHINI_ULCA_API_KEY")):
            self.send_error(503, "Bhashini credentials are missing")
            return
        try:
            audio = synthesize(language, text)
        except (OSError, ValueError, KeyError, TypeError, IndexError, StopIteration):
            speech_config.cache_clear()
            self.send_error(502, "Bhashini voice service unavailable")
            return
        self.send_response(200)
        self.send_header("Content-Type", "audio/wav")
        self.send_header("Content-Length", str(len(audio)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(audio)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    with AppServer(("127.0.0.1", args.port), AppHandler) as server:
        print(f"AgriAlly is available at http://localhost:{server.server_port}", flush=True)
        server.serve_forever()
