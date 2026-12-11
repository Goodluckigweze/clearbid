#!/usr/bin/env python3
"""Assemble the ClearBid demo from live site frames and per scene voiceover."""
import json
import pathlib
import subprocess

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent
FRAMES = ROOT / "live-frames"
AUDIO = ROOT / "live-audio"
WORK = ROOT / "live-work"
WORK.mkdir(exist_ok=True)

SCENES = [
    ("scene1-hero", "1  What ClearBid is"),
    ("scene2-mandate", "2  Why consumers need it"),
    ("scene3-why", "3  Ranked picks, with the why"),
    ("scene4-copycat", "4  Oracle blocks the copycat"),
    ("scene5-canonical", "5  Five checks on the real contract"),
    ("scene6-approve", "6  You approve, paper only"),
    ("scene7-audit", "7  Audit log, exportable"),
    ("scene8-killswitch", "8  Kill switch refuses everything"),
]
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def duration(path):
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "json", str(path)])
    return float(json.loads(out)["format"]["duration"])


segments = []
for i, (name, caption) in enumerate(SCENES, 1):
    img = Image.open(FRAMES / f"{name}.png").convert("RGB").resize((1280, 720))
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([0, 636, 1280, 720], fill=(5, 8, 18, 235))
    d.rectangle([0, 636, 1280, 640], fill=(0, 82, 255, 255))
    d.text((36, 656), caption, font=ImageFont.truetype(FB, 30), fill=(238, 242, 255))
    d.text((1010, 664), "ClearBid live", font=ImageFont.truetype(FR, 22), fill=(159, 176, 208))
    frame = WORK / f"frame{i}.png"
    img.save(frame)
    audio = AUDIO / f"scene{i}.mp3"
    total = duration(audio) + 0.55
    seg = WORK / f"seg{i}.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-v", "error",
        "-loop", "1", "-i", str(frame), "-i", str(audio),
        "-filter_complex",
        "[0:v]scale=1280:720,fps=30,format=yuv420p[v];"
        "[1:a]adelay=250|250,apad[a]",
        "-map", "[v]", "-map", "[a]", "-t", f"{total:.3f}",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
        str(seg)], check=True)
    segments.append(seg)
    print(i, caption, round(total, 2), "s")

concat = WORK / "concat.txt"
concat.write_text("".join(f"file '{s}'\n" for s in segments))
out = ROOT / "clearbid-live-demo.mp4"
subprocess.run([
    "ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0",
    "-i", str(concat), "-c", "copy", "-movflags", "+faststart", str(out)], check=True)
print("wrote", out, round(duration(out), 2), "s", out.stat().st_size, "bytes")
