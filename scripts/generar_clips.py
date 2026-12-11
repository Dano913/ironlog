#!/usr/bin/env python3
"""Genera clips MP4 en bucle (tipo GIF ligero, sin audio) y posters WebP
para cada ejercicio de IronLog a partir de scripts/exercise_videos.json,
y actualiza automáticamente src/data/exerciseMedia.ts.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "scripts" / "exercise_videos.json"
OUT_DIR = ROOT / "public" / "media" / "exercises"
TS_OUT = ROOT / "src" / "data" / "exerciseMedia.ts"

YTDLP_BIN = str(ROOT / ".venv-media" / "bin" / "yt-dlp")
if not Path(YTDLP_BIN).exists():
    YTDLP_BIN = shutil.which("yt-dlp") or "yt-dlp"


def process_item(item: dict, force: bool) -> tuple[str, bool, str]:
    ex_id = item["exerciseId"]
    yt_id = item["youtubeId"]
    start = int(item.get("start", 5))
    duration = int(item.get("duration", 5))
    mp4_path = OUT_DIR / f"{ex_id}.mp4"
    poster_path = OUT_DIR / f"{ex_id}.webp"

    if mp4_path.exists() and poster_path.exists() and not force:
        return (ex_id, True, "ya existe (omitido)")

    url = f"https://www.youtube.com/watch?v={yt_id}"
    with tempfile.TemporaryDirectory(prefix=f"ironlog_{ex_id}_") as tmp:
        raw_tpl = os.path.join(tmp, "raw.%(ext)s")
        # Descargamos un formato ligero (<=480p) del tramo exacto (o vídeo corto completo)
        cmd_dl = [
            YTDLP_BIN,
            "--no-playlist",
            "--quiet",
            "--no-warnings",
            "-f",
            "bv*[height<=480][ext=mp4]/b[height<=480]/bv*[ext=mp4]/b",
            "--download-sections",
            f"*{start}-{start + duration + 1}",
            "-o",
            raw_tpl,
            url,
        ]
        res = subprocess.run(cmd_dl, capture_output=True, text=True, timeout=60)
        files = list(Path(tmp).glob("raw.*"))
        if res.returncode != 0 or not files:
            # Fallback sin --download-sections (algunos Shorts fallan con sections)
            cmd_dl_fb = [
                YTDLP_BIN,
                "--no-playlist",
                "--quiet",
                "--no-warnings",
                "-f",
                "bv*[height<=480][ext=mp4]/b[height<=480]/b",
                "-o",
                raw_tpl,
                url,
            ]
            res2 = subprocess.run(cmd_dl_fb, capture_output=True, text=True, timeout=90)
            files = list(Path(tmp).glob("raw.*"))
            if res2.returncode != 0 or not files:
                err = (res2.stderr or res.stderr or "error desconocido").strip().splitlines()[-1]
                return (ex_id, False, f"yt-dlp falló: {err[:120]}")
            use_ss = True
        else:
            use_ss = False

        raw_file = str(files[0])
        ss_args = ["-ss", str(start)] if use_ss else []

        # 1. MP4 ligero sin audio (tipo GIF): 360px ancho, 18fps, H.264, faststart
        cmd_mp4 = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            *ss_args,
            "-i",
            raw_file,
            "-t",
            str(duration),
            "-an",
            "-vf",
            "scale=360:-2:flags=lanczos,fps=18",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-profile:v",
            "baseline",
            "-level",
            "3.0",
            "-crf",
            "28",
            "-preset",
            "medium",
            "-movflags",
            "+faststart",
            str(mp4_path),
        ]
        r_mp4 = subprocess.run(cmd_mp4, capture_output=True, text=True, timeout=60)
        if r_mp4.returncode != 0 or not mp4_path.exists() or mp4_path.stat().st_size < 1000:
            # Si el clip era más corto que start, reintentar desde 0
            cmd_mp4_0 = [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-i",
                raw_file,
                "-t",
                str(duration),
                "-an",
                "-vf",
                "scale=360:-2:flags=lanczos,fps=18",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-profile:v",
                "baseline",
                "-level",
                "3.0",
                "-crf",
                "28",
                "-preset",
                "medium",
                "-movflags",
                "+faststart",
                str(mp4_path),
            ]
            r_mp4 = subprocess.run(cmd_mp4_0, capture_output=True, text=True, timeout=60)
            if r_mp4.returncode != 0:
                return (ex_id, False, f"ffmpeg mp4 falló: {r_mp4.stderr[:120]}")

        # 2. Poster WebP desde el segundo 1 del clip ya recortado
        cmd_webp = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-ss",
            "1",
            "-i",
            str(mp4_path),
            "-vframes",
            "1",
            "-q:v",
            "78",
            str(poster_path),
        ]
        subprocess.run(cmd_webp, capture_output=True, text=True, timeout=30)
        if not poster_path.exists() or poster_path.stat().st_size == 0:
            cmd_webp[4] = "0"
            subprocess.run(cmd_webp, capture_output=True, text=True, timeout=30)

    kb = mp4_path.stat().st_size // 1024
    return (ex_id, True, f"OK ({kb} KB)")


def write_ts_registry(items: list[dict]) -> None:
    entries = {}
    for it in items:
        ex_id = it["exerciseId"]
        mp4 = OUT_DIR / f"{ex_id}.mp4"
        poster = OUT_DIR / f"{ex_id}.webp"
        if mp4.exists():
            entries[ex_id] = {
                "clip": f"media/exercises/{ex_id}.mp4",
                "poster": f"media/exercises/{ex_id}.webp" if poster.exists() else "",
                "youtubeUrl": f"https://www.youtube.com/watch?v={it['youtubeId']}&t={int(it.get('start', 0))}s",
                "source": it.get("source", "YouTube"),
                "title": it.get("title", ""),
            }

    ts_content = (
        "// Generado automáticamente por scripts/generar_clips.py\n"
        "export interface ExerciseMedia {\n"
        "  clip: string;\n"
        "  poster: string;\n"
        "  youtubeUrl: string;\n"
        "  source: string;\n"
        "  title: string;\n"
        "}\n\n"
        f"export const EXERCISE_MEDIA: Record<string, ExerciseMedia> = {json.dumps(entries, ensure_ascii=False, indent=2)};\n"
    )
    TS_OUT.write_text(ts_content, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", nargs="*", help="Solo procesar estos exerciseIds")
    parser.add_argument("--force", action="store_true", help="Regenerar aunque ya exista")
    parser.add_argument("--workers", type=int, default=4, help="Descargas en paralelo")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    items = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    target_items = [it for it in items if not args.only or it["exerciseId"] in args.only]

    print(f"Procesando {len(target_items)} ejercicios con {args.workers} hilos...")
    ok_count = 0
    fail_list = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = {pool.submit(process_item, it, args.force): it["exerciseId"] for it in target_items}
        for fut in concurrent.futures.as_completed(futs):
            ex_id, ok, msg = fut.result()
            status = "✓" if ok else "✗"
            print(f"  {status} {ex_id:26s} {msg}", flush=True)
            if ok:
                ok_count += 1
            else:
                fail_list.append((ex_id, msg))

    write_ts_registry(items)
    total_kb = sum(p.stat().st_size for p in OUT_DIR.glob("*.mp4")) // 1024
    print(f"\nResumen: {ok_count}/{len(target_items)} OK · Tamaño total MP4: {total_kb / 1024:.2f} MB")
    if fail_list:
        print("Fallos:")
        for ex_id, msg in fail_list:
            print(f"  - {ex_id}: {msg}")


if __name__ == "__main__":
    main()
