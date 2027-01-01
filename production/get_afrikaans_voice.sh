#!/bin/bash
# Downloads the free Afrikaans Piper voice (af_ZA google medium, 9 speakers, CC BY-SA 4.0:
# credit "Afrikaans voice: Piper / Google af_ZA (OpenSLR 32), CC BY-SA 4.0") and installs Piper.
set -e
cd "$(dirname "$0")"; mkdir -p voices/piper; cd voices/piper
for f in af_ZA-google-medium.onnx af_ZA-google-medium.onnx.json; do
  [ -f "$f" ] || curl -sSL --fail -o "$f" "https://huggingface.co/rhasspy/piper-voices/resolve/main/af/af_ZA/google/medium/$f"
done
python3 -c "import piper" 2>/dev/null || pip install -q piper-tts
echo "ok: $(pwd)/af_ZA-google-medium.onnx  (speakers 0-8)"
