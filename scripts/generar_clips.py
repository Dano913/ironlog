#!/usr/bin/env python3
"""Descarga los Shorts completos CON AUDIO (360p H.264 + AAC 64k mono)
y genera posters WebP para cada entrada de scripts/exercise_videos.json
(soportando múltiples vídeos por exerciseId mediante 'slug'),
actualizando automáticamente src/data/exerciseMedia.ts y limpiando obsoletos.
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


def item_slug(item: dict) -> str:
    return item.get("slug") or item["exerciseId"]


def probe_duration(path: Path) -> int:
    r = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        capture_output=True,
        text=True,
        timeout=15,
    )
    try:
        return max(1, round(float(r.stdout.strip())))
    except Exception:
        return 0


def process_item(item: dict, force: bool) -> tuple[str, bool, str]:
    slug = item_slug(item)
    yt_id = item["youtubeId"]
    mp4_path = OUT_DIR / f"{slug}.mp4"
    poster_path = OUT_DIR / f"{slug}.webp"

    if mp4_path.exists() and poster_path.exists() and not force:
        dur = probe_duration(mp4_path)
        return (slug, True, f"ya existe ({dur}s, omitido)")

    url = f"https://www.youtube.com/watch?v={yt_id}"
    with tempfile.TemporaryDirectory(prefix=f"ironlog_{slug}_") as tmp:
        raw_tpl = os.path.join(tmp, "raw.%(ext)s")
        cmd_dl = [
            YTDLP_BIN,
            "--no-playlist",
            "--quiet",
            "--no-warnings",
            "-f",
            "b[height<=480][ext=mp4]/bv*[height<=480]+ba/b[height<=480]/b",
            "--merge-output-format",
            "mp4",
            "-o",
            raw_tpl,
            url,
        ]
        res = subprocess.run(cmd_dl, capture_output=True, text=True, timeout=120)
        files = list(Path(tmp).glob("raw.*"))
        if res.returncode != 0 or not files:
            err = (res.stderr or "error desconocido").strip().splitlines()[-1]
            return (slug, False, f"yt-dlp falló: {err[:120]}")

        raw_file = str(files[0])
        trim_args: list[str] = []
        if item.get("start") is not None:
            trim_args.extend(["-ss", str(item["start"])])
        if item.get("duration") is not None:
            trim_args.extend(["-t", str(item["duration"])])

        cmd_mp4 = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            *trim_args,
            "-i",
            raw_file,
            "-vf",
            "scale=360:-2:flags=lanczos,fps=24",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-profile:v",
            "main",
            "-level",
            "3.1",
            "-crf",
            "28",
            "-preset",
            "medium",
            "-c:a",
            "aac",
            "-b:a",
            "64k",
            "-ac",
            "1",
            "-movflags",
            "+faststart",
            str(mp4_path),
        ]
        r_mp4 = subprocess.run(cmd_mp4, capture_output=True, text=True, timeout=120)
        if r_mp4.returncode != 0 or not mp4_path.exists() or mp4_path.stat().st_size < 5000:
            return (slug, False, f"ffmpeg falló: {r_mp4.stderr[:120]}")

        dur = probe_duration(mp4_path)
        poster_ss = str(min(max(2, dur // 3), max(0, dur - 1)))

        cmd_webp = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-ss",
            poster_ss,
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
    return (slug, True, f"OK ({dur}s · {kb} KB)")


def cleanup_stale(items: list[dict]) -> int:
    valid_slugs = {item_slug(it) for it in items}
    removed = 0
    for f in OUT_DIR.glob("*"):
        if f.suffix in {".mp4", ".webp"} and f.stem not in valid_slugs:
            f.unlink()
            removed += 1
    return removed


def write_ts_registry(items: list[dict]) -> None:
    entries: dict[str, list[dict]] = {}
    for it in items:
        ex_id = it["exerciseId"]
        slug = item_slug(it)
        mp4 = OUT_DIR / f"{slug}.mp4"
        poster = OUT_DIR / f"{slug}.webp"
        if mp4.exists():
            ver = int(mp4.stat().st_mtime)
            entries.setdefault(ex_id, []).append(
                {
                    "clip": f"media/exercises/{slug}.mp4?v={ver}",
                    "poster": f"media/exercises/{slug}.webp?v={ver}" if poster.exists() else "",
                    "durationSec": probe_duration(mp4),
                    "youtubeUrl": f"https://www.youtube.com/watch?v={it['youtubeId']}",
                    "source": it.get("source", "YouTube"),
                    "title": it.get("title", ""),
                }
            )

    ts_content = (
        "// Generado automáticamente por scripts/generar_clips.py\n"
        "export interface ExerciseMedia {\n"
        "  clip: string;\n"
        "  poster: string;\n"
        "  durationSec: number;\n"
        "  youtubeUrl: string;\n"
        "  source: string;\n"
        "  title: string;\n"
        "}\n\n"
        f"export const EXERCISE_MEDIA: Record<string, ExerciseMedia[]> = {json.dumps(entries, ensure_ascii=False, indent=2)};\n"
    )
    TS_OUT.write_text(ts_content, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", nargs="*", help="Solo procesar estos slugs o exerciseIds")
    parser.add_argument("--force", action="store_true", help="Regenerar aunque ya exista")
    parser.add_argument("--workers", type=int, default=4, help="Descargas en paralelo")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    items = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    target_items = [
        it
        for it in items
        if not args.only or item_slug(it) in args.only or it["exerciseId"] in args.only
    ]

    removed = cleanup_stale(items)
    if removed:
        print(f"Eliminados {removed} archivos obsoletos.")

    print(f"Procesando {len(target_items)} vídeos completos con audio ({args.workers} hilos)...")
    ok_count = 0
    fail_list = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = {pool.submit(process_item, it, args.force): item_slug(it) for it in target_items}
        for fut in concurrent.futures.as_completed(futs):
            slug, ok, msg = fut.result()
            status = "✓" if ok else "✗"
            print(f"  {status} {slug:30s} {msg}", flush=True)
            if ok:
                ok_count += 1
            else:
                fail_list.append((slug, msg))

    write_ts_registry(items)
    total_mb = sum(p.stat().st_size for p in OUT_DIR.glob("*.mp4")) / (1024 * 1024)
    print(f"\nResumen: {ok_count}/{len(target_items)} OK · Tamaño total MP4: {total_mb:.2f} MB")
    if fail_list:
        print("Fallos:")
        for slug, msg in fail_list:
            print(f"  - {slug}: {msg}")


if __name__ == "__main__":
    main()
