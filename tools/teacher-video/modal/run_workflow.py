"""Chay InfiniteTalk headless qua ComfyUI API.
Dung: python run_workflow.py --image a.png --wav a.wav --frames 125 --width 640 --height 640 --seed 42 --out out.mp4
Chuyen workflow UI (infinitetalk_local_ui.json) -> API prompt dua tren /object_info.
"""
import urllib.error
import argparse, json, os, shutil, sys, threading, time, urllib.request, urllib.parse, uuid

HERE = os.path.dirname(os.path.abspath(__file__))
WF = os.path.join(HERE, "workflows", "infinitetalk_local_ui.json")
COMFY = os.path.join(HERE, "ComfyUI")
PRIMS = {"INT", "FLOAT", "STRING", "BOOLEAN"}
SKIP = {"Note", "MarkdownNote", "SetNode", "GetNode"}


def http(url, data=None, timeout=60):
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"} if data else {})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def widget_names(info):
    """Ten cac input dang widget (theo thu tu UI), kem co co control_after_generate."""
    out = []
    inp = info.get("input", {})
    for sec in ("required", "optional"):
        for name, spec in inp.get(sec, {}).items():
            t = spec[0]
            opts = spec[1] if len(spec) > 1 and isinstance(spec[1], dict) else {}
            if isinstance(t, list) or t in PRIMS:
                out.append((name, bool(opts.get("control_after_generate")) or name in ("seed", "noise_seed")))
    return out


def convert(wf, oi, over):
    nodes = {n["id"]: n for n in wf["nodes"]}
    links = {l[0]: l for l in wf["links"]}
    setters = {n["widgets_values"][0]: n for n in wf["nodes"] if n["type"] == "SetNode"}

    def resolve(lid):
        """tra ve (node_id, slot) goc, di xuyen GetNode/SetNode."""
        while True:
            _, o, slot, *_ = links[lid]
            n = nodes[o]
            if n["type"] == "GetNode":
                n = setters[n["widgets_values"][0]]
            if n["type"] == "SetNode":
                lid = n["inputs"][0]["link"]
                continue
            return o, slot

    api = {}
    for n in wf["nodes"]:
        if n["type"] in SKIP or n.get("mode", 0) in (2, 4):
            continue
        ct = n["type"]
        info = oi.get(ct)
        if info is None:
            raise SystemExit(f"Node class '{ct}' khong co trong object_info (custom node chua nap?)")
        inputs = {}
        linked = {}
        for i in n.get("inputs", []):
            if i.get("link") is not None:
                linked[i["name"]] = resolve(i["link"])
        wv = n.get("widgets_values")
        if isinstance(wv, list):
            idx = 0
            for name, ctrl in widget_names(info):
                if idx >= len(wv):
                    break
                inputs[name] = wv[idx]
                idx += 1
                if ctrl:
                    idx += 1
        elif isinstance(wv, dict):  # VHS_VideoCombine
            for k, v in wv.items():
                if k not in ("videopreview",):
                    inputs[k] = v
        for name, (o, s) in linked.items():
            inputs[name] = [str(o), s]
        api[str(n["id"])] = {"class_type": ct, "inputs": inputs}

    # chi giu cac node ket noi toi output node
    outs = [k for k, v in api.items() if oi[v["class_type"]].get("output_node")]
    keep, stack = set(), list(outs)
    while stack:
        k = stack.pop()
        if k in keep:
            continue
        keep.add(k)
        for v in api[k]["inputs"].values():
            if isinstance(v, list) and len(v) == 2 and isinstance(v[0], str) and v[0] in api:
                stack.append(v[0])
    api = {k: v for k, v in api.items() if k in keep}
    for (nid, name), val in over.items():
        api[str(nid)]["inputs"][name] = val
    return api


def start_trace(server, cid, events):
    """Nghe websocket ComfyUI, ghi (t, type, data) -> events (do thoi gian tung node)."""
    ready = threading.Event()

    def runner():
        try:
            import asyncio
            import aiohttp

            async def go():
                async with aiohttp.ClientSession() as s:
                    async with s.ws_connect(server.replace("http", "ws", 1) + "/ws?clientId=" + cid) as ws:
                        ready.set()
                        async for m in ws:
                            if m.type != aiohttp.WSMsgType.TEXT:
                                continue
                            d = json.loads(m.data)
                            t, dd = d.get("type"), d.get("data") or {}
                            if t in ("execution_start", "executing", "progress", "execution_cached",
                                     "execution_success", "execution_error"):
                                keep = {k: dd.get(k) for k in ("node", "value", "max", "nodes") if k in dd}
                                events.append((time.time(), t, keep))
            asyncio.run(go())
        except Exception as e:  # trace la phu, khong duoc lam hong job
            events.append((time.time(), "trace_error", {"err": repr(e)[:200]}))
            ready.set()

    threading.Thread(target=runner, daemon=True).start()
    ready.wait(10)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--image", required=True)
    ap.add_argument("--wav", required=True)
    ap.add_argument("--frames", type=int, default=125, help="so khung toi da (25 fps)")
    ap.add_argument("--width", type=int, default=640)
    ap.add_argument("--height", type=int, default=640)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--steps", type=int, default=6)
    ap.add_argument("--prompt", default=None)
    ap.add_argument("--scheduler", default="dpm++_sde")
    ap.add_argument("--blocks", type=int, default=20, help="blocks_to_swap")
    ap.add_argument("--prefetch", type=int, default=1)
    ap.add_argument("--attention", default="sdpa")
    ap.add_argument("--shift", type=float, default=11.0)
    ap.add_argument("--cfg", type=float, default=1.0)
    ap.add_argument("--window", type=int, default=81, help="frame_window_size")
    ap.add_argument("--model", default=None, help="file model chinh (diffusion_models)")
    ap.add_argument("--multitalk", default=None, help="file InfiniteTalk")
    ap.add_argument("--quant", default=None, help="WanVideoModelLoader.quantization")
    ap.add_argument("--base-precision", default=None)
    ap.add_argument("--load-device", default=None, help="main_device | offload_device")
    ap.add_argument("--force-offload", type=int, default=-1, help="WanVideoSampler.force_offload 0/1 (-1: giu nguyen workflow)")
    ap.add_argument("--merge-lora", type=int, default=-1, help="WanVideoLoraSelect.merge_loras 0/1")
    ap.add_argument("--compile", type=int, default=0, help="1: noi WanVideoTorchCompileSettings vao loader")
    ap.add_argument("--trace", default=None, help="ghi json thoi gian node (websocket) ra file")
    ap.add_argument("--poll", type=float, default=0.5)
    ap.add_argument("--out", required=True)
    ap.add_argument("--server", default="http://127.0.0.1:8188")
    ap.add_argument("--timeout", type=int, default=3600, help="tran thoi gian chay (giay)")
    ap.add_argument("--dump-api", default=None, help="chi ghi prompt API ra file roi thoat")
    a = ap.parse_args()

    oi = http(a.server + "/object_info", timeout=120)
    wf = json.load(open(WF, encoding="utf8"))
    # copy input vao ComfyUI/input
    inp = os.path.join(COMFY, "input")
    os.makedirs(inp, exist_ok=True)
    img_name = "it_" + os.path.basename(a.image)
    wav_name = "it_" + os.path.basename(a.wav)
    if not a.dump_api:
        shutil.copyfile(a.image, os.path.join(inp, img_name))
        shutil.copyfile(a.wav, os.path.join(inp, wav_name))
    over = {
        (284, "image"): img_name,
        (125, "audio"): wav_name,
        (270, "value"): a.frames,
        (245, "value"): a.width,
        (246, "value"): a.height,
        (128, "seed"): a.seed,
        (128, "steps"): a.steps,
        (128, "scheduler"): a.scheduler,
        (128, "shift"): a.shift,
        (128, "cfg"): a.cfg,
        (134, "blocks_to_swap"): a.blocks,
        (134, "prefetch_blocks"): a.prefetch,
        (122, "attention_mode"): a.attention,
        (192, "frame_window_size"): a.window,
        (131, "filename_prefix"): "it_out",
        (131, "save_output"): True,
        (131, "trim_to_audio"): True,
    }
    if a.prompt:
        over[(241, "positive_prompt")] = a.prompt
    for key, nid, name in ((a.model, 122, "model"), (a.multitalk, 120, "model"), (a.quant, 122, "quantization"),
                           (a.base_precision, 122, "base_precision"), (a.load_device, 122, "load_device")):
        if key is not None:
            over[(nid, name)] = key
    if a.force_offload >= 0:
        over[(128, "force_offload")] = bool(a.force_offload)
    if a.merge_lora >= 0:
        over[(138, "merge_loras")] = bool(a.merge_lora)
    api = convert(wf, oi, over)
    if a.blocks < 0:  # khong dung BlockSwap (model nam han tren GPU)
        api["122"]["inputs"].pop("block_swap_args", None)
        api.pop("134", None)
    if a.compile:
        api["177"] = {"class_type": "WanVideoTorchCompileSettings", "inputs": {
            "backend": "inductor", "fullgraph": False, "mode": "default", "dynamic": False,
            "dynamo_cache_size_limit": 64, "compile_transformer_blocks_only": True, "dynamo_recompile_limit": 128}}
        api["122"]["inputs"]["compile_args"] = ["177", 0]
    if a.dump_api:
        json.dump(api, open(a.dump_api, "w", encoding="utf8"), indent=1)
        print("wrote", a.dump_api, len(api), "nodes")
        return
    cid = str(uuid.uuid4())
    events = []
    if a.trace:
        start_trace(a.server, cid, events)
    t_submit = time.time()
    try:
        r = http(a.server + "/prompt", json.dumps({"prompt": api, "client_id": cid}).encode())
    except urllib.error.HTTPError as e:
        print("PROMPT_REJECTED", e.code, e.read()[:2500].decode("utf8", "replace"))
        sys.exit(4)
    pid = r["prompt_id"]
    print("queued", pid, flush=True)
    t0 = time.time()
    while time.time() - t0 < a.timeout:
        h = http(f"{a.server}/history/{pid}")
        if pid in h:
            st = h[pid]["status"]
            if a.trace:
                time.sleep(0.4)
                json.dump({"t_submit": t_submit, "t_done": time.time(), "events": events}, open(a.trace, "w"))
            if st.get("status_str") == "error":
                print(json.dumps(st.get("messages", [])[-3:], indent=1)[:3000])
                sys.exit(1)
            outs = h[pid]["outputs"]
            for nid, o in outs.items():
                for g in o.get("gifs", []):
                    p = os.path.join(COMFY, g.get("type", "output"), g.get("subfolder", ""), g["filename"])
                    if g["filename"].endswith(".mp4") and "-audio" not in g["filename"] and os.path.exists(p.replace(".mp4", "-audio.mp4")):
                        p = p.replace(".mp4", "-audio.mp4")
                    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
                    shutil.copyfile(p, a.out)
                    print("done", a.out, f"{time.time()-t0:.0f}s")
                    return
            print("khong thay output video:", json.dumps(outs)[:500])
            sys.exit(2)
        time.sleep(a.poll)
    print("TIMEOUT sau", a.timeout, "s; prompt", pid)
    sys.exit(3)


if __name__ == "__main__":
    main()
