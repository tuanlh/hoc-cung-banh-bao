"""Va setup.py cua SageAttention: ext sm90 chi bien dich cho sm_90a (build da kien truc 8.0;9.0 bi loi ptxas khi them sm_80)."""
p = "/root/sage/setup.py"
s = open(p).read()
helper = '''    def _nvcc_only(flags, num):
        out, i = [], 0
        while i < len(flags):
            if flags[i] == "-gencode":
                if f"sm_{num}" in flags[i + 1] or f"compute_{num}" in flags[i + 1]:
                    out += flags[i:i + 2]
                i += 2
            else:
                out.append(flags[i])
                i += 1
        return out

'''
marker = "    # Fused kernels and QAttn variants\n"
assert marker in s
s = s.replace(marker, helper + marker, 1)
i = s.index('name="sageattention._qattn_sm90"')
j = s.index('"nvcc": NVCC_FLAGS', i)
s = s[:j] + '"nvcc": _nvcc_only(NVCC_FLAGS, "90a")' + s[j + len('"nvcc": NVCC_FLAGS'):]
open(p, "w").write(s)
print("sage setup.py patched")
