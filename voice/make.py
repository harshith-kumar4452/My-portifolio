"""
Records what Mini Harshith says in the room, with the moment of every sound, so that his mouth can follow it.

    python voice/make.py                 every speaker in voice.json, only what is missing
    python voice/make.py fenrir --all    one speaker, everything again
    python voice/make.py --lines my.json other lines than Frontend/src/lib/content/lines.json

Every line becomes two files named after its wording: <key>.mp3, and <key>.json with its timing (see
Frontend/src/lib/voice/take.ts, which reads them). See README.md for what has to be installed.
"""
import argparse, json, os, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
FRONT = HERE.parent / "Frontend"
OUT, INDEX, LINES = FRONT / "public/voice", FRONT / "src/lib/voice/recorded.json", FRONT / "src/lib/content/lines.json"
CONFIG = json.loads((HERE / "voice.json").read_text("utf8"))
SAY = json.loads((HERE / "say.json").read_text("utf8"))
RATE = 24000
HEAD, TAIL = 0.06, 0.22  # quiet before and after a line, in seconds
LATE = 0.07  # the model says when a sound is spoken, but this much too late (measured; its first version corrected for it, too)


def key_of(text: str) -> str:
    """The same as keyOf() in take.ts."""
    h = 0x811C9DC5
    for byte in re.sub(r"\s+", " ", re.sub("[’‘]", "'", text)).strip().encode("utf8"):
        h = ((h ^ byte) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


# ------------------------------------------------------------ from words to sounds

# What espeak writes, and how the model was taught to read it.
US = [("ʔˌn̩", "tᵊn"), ("ʔn̩", "tᵊn"), ("a͡ɪ", "I"), ("a͡ʊ", "W"), ("d͡ʒ", "ʤ"), ("e͡ɪ", "A"), ("t͡ʃ", "ʧ"), ("ɔ͡ɪ", "Y"), ("o͡ʊ", "O"), ("ə͡l", "ᵊl"),
      ("ɚ", "əɹ"), ("ɜːɹ", "ɜɹ"), ("ɜː", "ɜɹ"), ("ɐ", "ə"), ("ː", ""), ("r", "ɹ"), ("ɾ", "T"), ("ʔ", "t"), ("e", "A"), ("o", "ɔ"), ("͡", ""), ("̩", ""), ("əɹɹ", "əɹ")]
GB = [("ʔˌn̩", "tᵊn"), ("ʔn̩", "tᵊn"), ("a͡ɪ", "I"), ("a͡ʊ", "W"), ("d͡ʒ", "ʤ"), ("e͡ɪ", "A"), ("t͡ʃ", "ʧ"), ("ɔ͡ɪ", "Y"), ("ə͡ʊ", "Q"), ("e͡ə", "ɛː"), ("ə͡l", "ᵊl"),
      ("iə", "ɪə"), ("ɚ", "əɹ"), ("ɐ", "ə"), ("r", "ɹ"), ("ɾ", "t"), ("ʔ", "t"), ("e", "A"), ("o", "ɔ"), ("͡", ""), ("̩", ""), ("əɹɹ", "əɹ")]
# say.json is written the American way.
TO_GB = [("ɑɹ", "ɑː"), ("ɔɹ", "ɔː"), ("ɜɹ", "ɜː"), ("əɹ", "ə"), ("O", "Q"), ("T", "t"), ("ˌɔn", "ɒn"), ("θˌɑnz", "θˌɒnz")]


def swap(sounds: str, pairs):
    for a, b in pairs:
        sounds = sounds.replace(a, b)
    return sounds


def spoken(text: str, british: bool) -> list[str]:
    """The sounds of every word, with the punctuation that follows it."""
    import phonemizer
    out = []
    for raw in text.replace("'", "’").split():
        core = re.sub(r"^\W+|\W+$", "", raw)
        whole = raw.lower() in SAY
        known = SAY.get(raw.lower() if whole else core.lower())
        if known:
            sounds = swap(known, TO_GB) if british else known
        else:
            sounds = swap(phonemizer.phonemize(core.replace("’", "'"), "en-gb" if british else "en-us", with_stress=True, tie=True, strip=True), GB if british else US)
        out.append(sounds + ("" if whole else re.sub(r"[^.,:;!?]", "", raw[raw.index(core) + len(core):]).replace(";", ",")))
    return out


# What the mouth does for each sound: the letters of MOUTHS in Frontend/src/lib/voice/sounds.ts.
SHAPE = {**dict.fromkeys("mbp", "m"), **dict.fromkeys("fv", "f"), **dict.fromkeys("ɑaʌ", "a"), **dict.fromkeys("æɛ", "e"), **dict.fromkeys("iɪj", "i"), **dict.fromkeys("ɔɒ", "o"),
         **dict.fromkeys("uʊw", "u"), **dict.fromkeys("əᵊᵻ", "x"), **dict.fromkeys("ɹɜ", "r"), **dict.fromkeys("lθð", "l"), **dict.fromkeys("tdnszTɾ", "t"), **dict.fromkeys("ʃʒʧʤ", "c"), **dict.fromkeys("kɡŋh", "k"),
         "A": "ei", "I": "ai", "W": "au", "Y": "oi", "O": "ou", "Q": "xu"}


class Kokoro:
    """An open model on this computer. It reports how long every sound takes."""

    def __init__(self, cfg):
        from kokoro_onnx import Kokoro as Model
        folder = Path(os.environ.get("KOKORO", HERE / "models"))
        files = [folder / "kokoro-v1.0.onnx", folder / "voices-v1.0.bin"]
        if not all(f.exists() for f in files):
            sys.exit(f"The speech model is not in {folder}. README.md says where to get it.")
        self.model, self.cfg = Model(*map(str, files)), cfg
        if not self.model.has_timings:
            sys.exit("This version of the model does not report timings. Use the one named in README.md.")

    def record(self, speaker, line, text):
        words = spoken(text, british=speaker["voice"][0] in "bh")  # his Indian voice says r and o the British way
        sounds = " ".join(words)
        assert self.model.tokenizer.known(sounds) == sounds, f"sounds the model does not know: {set(sounds) - set(self.model.tokenizer.known(sounds))}"
        x, _, spans = self.model.create_timed(sounds, speaker["voice"], speaker.get("speed", 1), is_phonemes=True, sentence_pause=self.cfg["sentence_pause"], clause_pause=self.cfg["clause_pause"])
        assert len(spans) == len(sounds), "the timings do not match the sounds"
        # Without the silence at either end, but with all of the first sound: an h or an s begins softly.
        first = spans[0].start - LATE - 0.03
        x = np.concatenate([np.zeros(max(0, int(-first * RATE)), x.dtype), x[max(0, int(first * RATE)): int(spans[-1].end * RATE)]])
        shift = HEAD - first - LATE
        rows, starts, beats, i = [("_", 0.0)], [], [], 0
        for word in words:
            starts.append(None)
            for ch in word:
                s = spans[i]; i += 1
                a, b = s.start + shift, s.end + shift
                if ch in "ˈˌ":
                    if ch == "ˈ": beats.append(b)
                    continue
                if ch in ".,:!?":
                    rows.append(("_", a)); continue
                if ch in "ː ": continue  # the mouth stays as it is
                if starts[-1] is None: starts[-1] = a
                shape = SHAPE[ch]
                rows.append((shape[0], a))
                if len(shape) > 1: rows.append((shape[1], a + (b - a) * 0.55))
            i += 1  # the space after the word
        return x, dict(words=starts, rows=rows, beats=beats)


class Files:
    """Recordings from anywhere else. Their timing is worked out on the site, from the sound and the text."""

    def __init__(self, cfg):
        pass

    def record(self, speaker, line, text):
        import soundfile
        found = [f for f in (HERE / "recordings" / speaker["id"]).glob(f"{line}.*")]
        if not found:
            return None
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / "a.wav"
            subprocess.run(["ffmpeg", "-v", "error", "-i", str(found[0]), "-ac", "1", "-ar", str(RATE), str(wav)], check=True)
            return soundfile.read(wav, dtype="float32")[0], None


PROVIDERS = {"kokoro": Kokoro, "files": Files}


# ------------------------------------------------------------ from sound to files

def finish(x, target: Path):
    """The same loudness for every line, no rumble, and a small file that every browser can play."""
    import soundfile
    x = np.concatenate([np.zeros(int(HEAD * RATE)), x, np.zeros(int(TAIL * RATE))]).astype(np.float32)
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "a.wav"
        soundfile.write(wav, x, RATE)
        level = f"highpass=f=65,loudnorm=I={CONFIG['loudness']}:TP=-1.5:LRA=11"
        said = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(wav), "-af", level + ":print_format=json", "-f", "null", "-"], capture_output=True, text=True, encoding="utf8").stderr
        m = json.JSONDecoder().raw_decode(said[said.rindex("{"):])[0]
        level += f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-af", level, "-ar", str(RATE), "-ac", "1", "-c:a", "libmp3lame", "-b:a", CONFIG["bitrate"], "-map_metadata", "-1", str(target)], check=True)
    return x


def timing(x, t):
    """What take.ts reads: times in hundredths of a second, and how strong each shape is from 0 to 9."""
    n = RATE // 100
    loud = np.sqrt((x[: len(x) // n * n].reshape(-1, n) ** 2).mean(1))
    loud = np.minimum(1, loud / (np.sort(loud)[int(len(loud) * 0.92)] or 1))
    cs = lambda s: int(round(s * 100))
    rows = [r for i, r in enumerate(t["rows"]) if i == 0 or r[0] != t["rows"][i - 1][0]] + [("_", len(x) / RATE - TAIL)]
    ends = [r[1] for r in rows[1:]] + [len(x) / RATE]
    power = "".join("0" if s == "_" else str(int(round(9 * float(loud[cs(a): max(cs(a) + 1, cs(b))].max(initial=0))))) for (s, a), b in zip(rows, ends))
    beats = []
    for b in t["beats"]:  # not every stress, or he would nod like a pigeon
        if loud[min(len(loud) - 1, cs(b) + 4)] > 0.55 and (not beats or cs(b) - beats[-1] > 75): beats.append(cs(b))
    out = dict(seconds=round(len(x) / RATE, 2), words=[cs(w) for w in t["words"]], shapes="".join(r[0] for r in rows), at=[cs(r[1]) for r in rows], power=power, beats=beats)
    assert out["at"] == sorted(out["at"]) and out["words"] == sorted(out["words"]), "the timing runs backwards"
    return out


def main():
    sys.stdout.reconfigure(encoding="utf8")
    p = argparse.ArgumentParser()
    p.add_argument("speakers", nargs="*"); p.add_argument("--all", action="store_true"); p.add_argument("--lines", type=Path, default=LINES); p.add_argument("--only", help="one line, such as home"); p.add_argument("--sounds", action="store_true", help="only print how it would be said")
    a = p.parse_args()
    groups = json.loads(a.lines.read_text("utf8"))
    lines = {k: v for g in groups.values() for k, v in g.items() if not a.only or k == a.only}
    if a.sounds:
        import espeakng_loader
        from phonemizer.backend.espeak.wrapper import EspeakWrapper
        EspeakWrapper.set_data_path(espeakng_loader.get_data_path()); EspeakWrapper.set_library(espeakng_loader.get_library_path())
        for k, v in lines.items(): print(f"{k:14}{' '.join(spoken(v, False))}")
        return
    index, ready = json.loads(INDEX.read_text("utf8")) if INDEX.exists() else {}, {}
    for id in a.speakers or CONFIG["speakers"]:
        speaker = {**CONFIG["speakers"][id], "id": id}
        kind, folder, done = speaker["provider"], OUT / id, set(index.get(id, {}).get("lines", {}))
        folder.mkdir(parents=True, exist_ok=True)
        for line, text in lines.items():
            key = key_of(text); sound, times = folder / f"{key}.mp3", folder / f"{key}.json"
            if sound.exists() and key in done and not a.all: continue
            ready[kind] = ready.get(kind) or PROVIDERS[kind](CONFIG["providers"][kind])
            made = ready[kind].record(speaker, line, text)
            if made is None: print(f"{id:8}{line:14}no recording"); continue
            x = finish(made[0], sound)
            if made[1]: times.write_text(json.dumps(timing(x, made[1]), separators=(",", ":")) + "\n", "utf8", newline="\n")
            entry = index.setdefault(id, {})
            entry.update(name=speaker["name"], about=speaker["about"], timed=bool(made[1]))
            entry.setdefault("lines", {})[key] = round(len(x) / RATE, 1)
            print(f"{id:8}{line:14}{key}  {len(x) / RATE:5.1f} s  {sound.stat().st_size // 1024:4} KB  {len(text.split()) / (len(x) / RATE) * 60:.0f} words a minute", flush=True)
            INDEX.write_text(json.dumps(index, indent=1, ensure_ascii=False) + "\n", "utf8", newline="\n")


if __name__ == "__main__":
    main()
