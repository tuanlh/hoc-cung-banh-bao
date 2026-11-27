"""Nạp FLUX.1-schnell vừa 16GB VRAM: transformer + T5 lượng tử hóa fp8 (quanto) rồi cpu_offload.
Nhanh ~16s/ảnh 1024px (bf16 đầy đủ không vừa VRAM nên tràn sang RAM, ~8 phút/ảnh)."""
import torch
from diffusers import FluxPipeline, FluxTransformer2DModel
from optimum.quanto import freeze, qfloat8, quantize
from transformers import T5EncoderModel

MODEL = "black-forest-labs/FLUX.1-schnell"


def load_pipe() -> FluxPipeline:
    tr = FluxTransformer2DModel.from_pretrained(MODEL, subfolder="transformer", torch_dtype=torch.bfloat16)
    quantize(tr, weights=qfloat8)
    freeze(tr)
    t5 = T5EncoderModel.from_pretrained(MODEL, subfolder="text_encoder_2", torch_dtype=torch.bfloat16)
    quantize(t5, weights=qfloat8)
    freeze(t5)
    pipe = FluxPipeline.from_pretrained(MODEL, transformer=tr, text_encoder_2=t5, torch_dtype=torch.bfloat16)
    pipe.enable_model_cpu_offload()
    return pipe
