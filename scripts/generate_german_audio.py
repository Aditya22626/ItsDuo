#!/usr/bin/env python3
"""Generate static MP3s from the seeded course using Azure Speech (optional)."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
from seed import UNITS


def phrases():
    return sorted({text for _, _, _, skills in UNITS for _, words in skills
                   for german, _, blank, _ in words for text in (german, blank)} | {'Guten Morgen'})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dry-run', action='store_true', help='List scope without calling Azure')
    args = parser.parse_args()
    texts = phrases()
    print(f'{len(texts)} distinct German recordings; {sum(map(len, texts))} raw text characters.')
    if args.dry_run:
        return
    key = os.environ.get('SPEECH_KEY', '')
    region = os.environ.get('SPEECH_REGION', '')
    voice = os.environ.get('SPEECH_VOICE', 'de-DE-KatjaNeural')
    if not key or not re.fullmatch(r'[a-z0-9]+', region) or not re.fullmatch(r'de-DE-[A-Za-z0-9]+Neural', voice):
        sys.exit('Set SPEECH_KEY and SPEECH_REGION; optionally SPEECH_VOICE (de-DE-KatjaNeural or de-DE-ConradNeural).')
    target = ROOT / 'frontend/public/audio/de'
    target.mkdir(parents=True, exist_ok=True)
    manifest_path = ROOT / 'frontend/lib/german-audio.json'
    manifest = {}
    for index, text in enumerate(texts, 1):
        name = hashlib.sha256((voice + '\0' + text).encode()).hexdigest()[:24] + '.mp3'
        path = target / name
        if not path.exists() or path.stat().st_size == 0:
            spoken = escape(re.sub(r'_+', ' Lücke ', text))
            ssml = f'<speak version="1.0" xml:lang="de-DE" xmlns="http://www.w3.org/2001/10/synthesis"><voice name="{voice}">{spoken}</voice></speak>'
            req = Request(f'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1', data=ssml.encode(), headers={
                'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml',
                'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'ItsDuo-AudioGenerator'
            }, method='POST')
            try:
                with urlopen(req, timeout=45) as res:
                    payload = res.read()
                if not payload:
                    raise ValueError('Empty audio response')
                temp = path.with_suffix('.tmp')
                temp.write_bytes(payload)
                temp.replace(path)
            except (HTTPError, URLError, TimeoutError, ValueError) as exc:
                sys.exit(f'Audio generation stopped at item {index}: {exc}. Previously generated files will be reused on retry.')
        manifest[text] = '/audio/de/' + name
        print(f'[{index}/{len(texts)}] {text}')
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Done. Restart the frontend and commit the MP3s and manifest if your Azure terms permit distribution.')


if __name__ == '__main__':
    main()
