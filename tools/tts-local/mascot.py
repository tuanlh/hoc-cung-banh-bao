"""Sinh ứng viên hình linh vật Bánh Bao (T027) vào tools/tts-local/mascot-candidates/ để phụ huynh chọn."""
import os
import sys

import torch
from flux_loader import load_pipe

BASE = (
    "cute kawaii mascot character, a smiling white steamed bun (bánh bao) with rosy cheeks and "
    "big friendly black eyes, tiny arms and legs, soft round shape, thick soft outlines, "
    "bright pastel colors, flat cartoon illustration, plain white background, single centered "
    "character, full body, child-friendly, no text"
)
POSES = {
    "wave": "waving one hand happily, open smiling mouth",
    "sleep": "sleeping peacefully with closed eyes, a small zzz bubble, gentle smile",
    "jump": "jumping with joy, both arms raised, big open smile",
}
SEEDS = [11, 22, 33, 44]

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mascot-candidates")
os.makedirs(out, exist_ok=True)
pipe = load_pipe()
only = sys.argv[1:] or list(POSES)
for pose in only:
    for seed in SEEDS:
        img = pipe(f"{BASE}, {POSES[pose]}", height=1024, width=1024, num_inference_steps=4,
                   guidance_scale=0.0, max_sequence_length=256,
                   generator=torch.Generator("cpu").manual_seed(seed)).images[0]
        img.save(os.path.join(out, f"{pose}-{seed}.png"))
        print("OK", pose, seed, flush=True)
