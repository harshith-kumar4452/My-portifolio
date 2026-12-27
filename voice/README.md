# Mini Harshith's voice

What he says in the room, and how it is recorded. The recordings are part of the site, so a visitor needs no speech service, no key is involved, and it costs nothing.

| What | Where |
| --- | --- |
| Who can speak, and how loud | `voice/voice.json` |
| What he says | `Frontend/src/lib/content/lines.json`, or the owner's changes in the Studio |
| How unusual names are said | `voice/say.json` |
| The recordings and their timing | `Frontend/public/voice/<speaker>/<key>.mp3` and `.json` |
| Which recordings there are | `Frontend/src/lib/voice/recorded.json` (written by the script) |

The key is made from the wording. If the words change, the old recording no longer fits and is not used, so the captions never say something else than the voice. Until the new words are recorded he moves his mouth without a sound, and the captions carry the line.

## Record again

You need Python 3.10 or newer, [ffmpeg](https://ffmpeg.org), and the speech model.

```powershell
pip install kokoro-onnx phonemizer espeakng-loader soundfile numpy
```

Get two files from the [releases of kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx/releases) and put them into `voice/models`, or set `KOKORO` to the folder they are in: `kokoro-v1.0.onnx` from *model-files-v1.1* (the one in *model-files-v1.0* reports no timing) and `voices-v1.0.bin` from *model-files-v1.0*. [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) is free to use (Apache 2.0). It speaks with made-up voices, not with those of real people.

```powershell
python voice/make.py
```

This records every line that has no recording yet, in every voice of `voice.json`. `--all` does them all again, `--only maarg` does one, and `--sounds` prints how the words would be said without recording them. If he says a name wrongly, add it to `say.json`.

## Use your own trained voice

Nothing in the site knows which service a voice comes from. There are two ways to change it, and neither touches the character, the captions or the controls.

**With files.** Let your service say each line, and save the results as `voice/recordings/<speaker>/<line>.wav` (or mp3, m4a). The names of the lines are those in `lines.json`, such as `home` or `maarg`. Add the speaker to `voice.json`:

```json
"harshith": { "name": "Harshith", "about": "My own voice", "provider": "files" }
```

Then run `python voice/make.py harshith` and choose the voice in the Studio. These recordings bring no timing with them, so the site works out the mouth movements from the sound and the text. In a test with the 39 recordings that are here, half of the words were placed within 0.07 seconds of where they are, and nine of ten within 0.2.

**With a service that reports timing.** Add a class to `make.py` next to `Kokoro` with one method, `record`, that returns the sound and when each word and each sound of the mouth begins. Put its name into `PROVIDERS`, and give the speaker that provider. The key for the service stays on your computer: it is read from the environment there, and the site never sees it.

For speech that is made while the visitor listens, write another `Output` (`Frontend/src/lib/voice/player.ts`). The narrator and the character work with any of them.

The folders `voice/models` and `voice/recordings` are not part of the repository, because it is public.

## Change the narration in Studio

Open /admin/voice. Listen to the samples, select a voice and publish. To use your own voice, choose **Download the words**, record each line as written and use the filenames in the download. Choose **Upload recordings** for a batch or **Your recording** beside one line. Preview each line, then publish. Uploaded lines take priority. **Take it out** restores the selected narrator where a matching recording exists. Edited wording needs a new recording. Until then visitors get captions. Mouth movement follows playback automatically. Keep the AI disclosure for generated speech, including a trained voice.
