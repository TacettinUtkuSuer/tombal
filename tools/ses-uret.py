"""audio/ içindeki anonsları üretir. Yalnızca geliştirirken çalışır; site bu betiğe veya modele bağımlı değildir.

Kurulum : pip install supertonic faster-whisper   (ayrıca ffmpeg ve node)
Hepsi   : python tools/ses-uret.py
Bazıları: python tools/ses-uret.py 7 78 espri-7
Ortam   : SES (F1-F5, M1-M5), TTS_DIR ve WHISPER (yerel model klasörleri, isteğe bağlı)
"""
import difflib, json, os, re, subprocess, sys, tempfile
import numpy as np
from faster_whisper import WhisperModel
from supertonic import TTS

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = """const G=require('./js/game.js');require('./js/quips.js');const o={};
for(let n=1;n<=90;n++)o[n]=G.toWords(n)+'!';
for(const n in QUIPS)o['espri-'+n]=QUIPS[n];console.log(JSON.stringify(o))"""
TEXTS = json.loads(subprocess.check_output(['node', '-e', JS], cwd=ROOT))
WORDS = sorted(((TEXTS[str(n)][:-1].replace('İ', 'i').lower(), n) for n in range(1, 91)), key=lambda x: -len(x[0]))


def norm(s):
    s = s.replace('I', 'ı').replace('İ', 'i').lower().replace('’', '').replace("'", '')
    s = re.sub(r'[^a-zçğıöşü0-9]+', ' ', s).strip()
    for w, n in WORDS:
        s = re.sub(rf'\b{w}\b', str(n), s)
    return s.replace(' ', '')


def ffmpeg(*args):
    return subprocess.run(['ffmpeg', '-hide_banner', '-y', *args], capture_output=True, check=True)


def heard(asr, path):
    raw = ffmpeg('-i', path, '-af', 'apad=pad_dur=0.6', '-ar', '16000', '-ac', '1', '-f', 'f32le', '-').stdout
    segments, _ = asr.transcribe(np.frombuffer(raw, np.float32), language='tr')
    return ''.join(s.text for s in segments).strip()


def master(src, dst):
    """Baştaki/sondaki sessizliği kırpar, konuşmayı sıkıştırıp hepsini aynı yüksek seviyeye getirir."""
    trim = 'silenceremove=start_periods=1:start_threshold=-45dB'
    chain = f'highpass=f=80,{trim},areverse,{trim},areverse,acompressor=threshold=-22dB:ratio=4:attack=5:release=80'
    log = ffmpeg('-i', src, '-af', chain + ',volumedetect', '-f', 'null', '-').stderr.decode()
    gain = -12 - float(re.search(r'mean_volume: (-?[\d.]+)', log).group(1))
    ffmpeg('-i', src, '-af', f'{chain},volume={gain}dB,alimiter=limit=0.85:level=false,apad=pad_dur=0.12',
           '-ar', '32000', '-ac', '1', '-b:a', '48k', '-map_metadata', '-1', dst)


tts = TTS(model_dir=os.environ.get('TTS_DIR'))
asr = WhisperModel(os.environ.get('WHISPER', 'small'), compute_type='int8', cpu_threads=2)
style = tts.get_voice_style(os.environ.get('SES', 'F5'))

with tempfile.TemporaryDirectory() as tmp:
    for key in sys.argv[1:] or TEXTS:
        text = TEXTS[key].replace('’', "'").replace('“', '').replace('”', '')
        best = (-1, '')
        for attempt in range(6):
            np.random.seed(attempt)
            wav, _ = tts.synthesize(text, voice_style=style, lang='tr', total_steps=16, speed=0.95)
            tts.save_audio(wav, f'{tmp}/a.wav')
            master(f'{tmp}/a.wav', f'{tmp}/a.mp3')
            got = heard(asr, f'{tmp}/a.mp3')
            score = difflib.SequenceMatcher(None, norm(text), norm(got)).ratio()
            if score > best[0]:
                best = (score, got)
                os.replace(f'{tmp}/a.mp3', f'{tmp}/best.mp3')
            if score == 1:
                break
        with open(f'{tmp}/best.mp3', 'rb') as f, open(f'{ROOT}/audio/{key}.mp3', 'wb') as out:
            out.write(f.read())
        print('TAMAM ' if best[0] == 1 else 'KONTROL', key, f'{best[0]:.2f}', text, '->', best[1], flush=True)
