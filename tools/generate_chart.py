#!/usr/bin/env python3
"""Generate a rhythm chart from the background music.

This script analyzes the first ~35s of the MP3 and detects beat timestamps.
Then it maps beats into the 4 game lanes following the requested structure.

Usage:
  .venv/bin/python tools/generate_chart.py --in "assets/A la Puerta de Toledo.mp3" --out "src/chart.js"

Notes:
- Beat detection is heuristic; fine-tune sync using BGM_OFFSET_MS in src/settings.js.
- If the musical section you want starts later, use --start.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import librosa
import numpy as np


LANES = ["left", "right", "clap", "turn"]


def detect_beats(audio_path: Path, start_s: float, duration_s: float, sr: int = 22050):
    y, sr = librosa.load(audio_path, sr=sr, mono=True, offset=start_s, duration=duration_s)

    # Stronger onset envelope tends to stabilize beat tracking on dance music.
    onset_env = librosa.onset.onset_strength(y=y, sr=sr)

    tempo, beat_frames = librosa.beat.beat_track(onset_envelope=onset_env, sr=sr, start_bpm=120, units="frames")
    beat_times = librosa.frames_to_time(beat_frames, sr=sr)

    # Remove any beat before 0.3s (often false positive)
    beat_times = beat_times[beat_times >= 0.3]

    return float(tempo), beat_times


def build_notes_from_beats(beat_times: np.ndarray):
    notes = []

    # Estimate per-beat intervals for offbeats
    intervals = np.diff(beat_times, prepend=beat_times[0])
    # Replace the first interval with median
    if len(intervals) > 2:
        intervals[0] = float(np.median(intervals[1:]))

    def add(t_s: float, lane: str):
        notes.append({"t": int(round(t_s * 1000)), "lane": lane})

    for i, (t_s, dt_s) in enumerate(zip(beat_times, intervals)):
        # Blocks based on song-time seconds
        if t_s < 8.0:
            add(t_s, "left" if i % 2 == 0 else "right")

        elif t_s < 18.0:
            # Palmas on even beats, step on offbeat
            if i % 2 == 0:
                add(t_s, "clap")
            add(t_s + 0.5 * dt_s, "left" if i % 2 == 0 else "right")

        elif t_s < 28.0:
            # Slightly busier: step on beat + clap on offbeat
            add(t_s, "left" if i % 2 == 0 else "right")
            add(t_s + 0.5 * dt_s, "clap")

        elif t_s < 35.2:
            # Finale: turns on downbeats (every 3rd beat), claps otherwise
            if i % 3 == 0:
                add(t_s, "turn")
            else:
                add(t_s, "clap")

    # Clean duplicates too close in same lane
    notes.sort(key=lambda n: n["t"])
    pruned = []
    last_by_lane: dict[str, int] = {}
    for n in notes:
        t = n["t"]
        lane = n["lane"]
        last = last_by_lane.get(lane, -10**9)
        if t - last < 110:
            continue
        last_by_lane[lane] = t
        pruned.append(n)

    return pruned


def write_chart_js(out_path: Path, notes: list[dict], tempo: float, start_s: float):
    # Keep file editable: we embed a generated array and still export buildChart().
    header = (
        "// Chart (auto-generado desde la música)\n"
        "// Edita a mano si quieres. Regenera con: tools/generate_chart.py\n"
        f"// Tempo detectado aprox: {tempo:.1f} BPM | offset de análisis: {start_s:.2f}s\n\n"
        "export function buildChart() {\n"
        "  // Cada nota: { t: ms desde inicio de la canción, lane: 'left'|'right'|'clap'|'turn' }\n"
        "  return [\n"
    )

    body_lines = []
    for n in notes:
        body_lines.append(f"    {{ t: {n['t']}, lane: '{n['lane']}' }},")

    footer = "  ];\n}\n"

    out_path.write_text(header + "\n".join(body_lines) + "\n" + footer, encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="inp", required=True, help="Input audio (mp3/ogg/wav)")
    ap.add_argument("--out", dest="out", required=True, help="Output chart.js path")
    ap.add_argument("--start", type=float, default=0.0, help="Start offset (seconds) into the audio")
    ap.add_argument("--duration", type=float, default=35.0, help="Duration to analyze (seconds)")
    args = ap.parse_args()

    audio_path = Path(args.inp)
    out_path = Path(args.out)

    tempo, beat_times = detect_beats(audio_path, start_s=args.start, duration_s=args.duration)

    notes = build_notes_from_beats(beat_times)

    # Beat times are relative to analysis start; convert to song absolute time.
    for n in notes:
        n["t"] += int(round(args.start * 1000))

    write_chart_js(out_path, notes, tempo=tempo, start_s=args.start)

    print(f"Wrote {len(notes)} notes to {out_path}")
    print(f"Detected tempo ~ {tempo:.1f} BPM")


if __name__ == "__main__":
    main()
