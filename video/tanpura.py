#!/usr/bin/env python3
"""तानपूरे का सुर : वीडियो के नीचे बिछाने के लिए।

क्यों बनाया : नववर्ष वाली वीडियो के लिए संगीत चाहिए था, पर Magnific से
पटरी बनाने में 80 credits लगते हैं और खाते में 16 बचे थे। बाहर से कोई
पटरी उठाना ठीक नहीं, क्योंकि अधिकार साफ़ होने चाहिए। इसलिए सुर यहीं
बनाया जाता है, और इस पर किसी और का दावा नहीं बनता।

कैसे बनता है : Karplus-Strong. एक छोटी सी शोर की लहर को अपने ही ऊपर
लौटाकर धीरे धीरे मुलायम किया जाता है। यही तरीक़ा तार के बजने जैसी आवाज़
देता है, सीटी जैसी नहीं।

तानपूरे में चार तार होते हैं और वे एक एक करके, घूमकर छेड़े जाते हैं :
पा, सा, सा, और नीचे वाला सा। यहाँ वही क्रम है। तार की लंबाई हर बार
ज़रा सी बदलती है, क्योंकि असली तानपूरा भी बिल्कुल एक सा नहीं बजता।

चलाइए :
    python3 video/tanpura.py <सेकंड> <कहाँ रखनी है.wav>
"""
import sys, math
import numpy as np

SR = 44100


def tar(freq, sec, damp=0.996, bright=0.50, seed=0):
    """एक तार, एक बार छेड़ा हुआ।

    damp    : हर चक्कर पर कितनी आवाज़ बची रहे। ऊँचा मतलब लंबी गूँज।
    bright  : लौटती लहर में कितनी चमक बची रहे। नीचा मतलब ज़्यादा मुलायम।
    """
    n = int(sec * SR)
    N = max(2, int(round(SR / freq)))
    rng = np.random.default_rng(seed)
    # शुरुआती झटका। शोर को ज़रा मुलायम कर लिया, वरना छेड़ने पर खरोंच सुनाई देती है
    buf = rng.standard_normal(N)
    buf = np.convolve(buf, np.ones(3) / 3.0, mode='same')
    out = np.empty(n, dtype=np.float64)
    b = buf.copy()
    i = 0
    prev = 0.0
    for k in range(n):
        v = b[i]
        out[k] = v
        # लौटती लहर : पड़ोसी दो नमूनों का मेल, यही तार को धीरे धीरे मुलायम करता है
        nxt = b[(i + 1) % N]
        mixed = bright * v + (1.0 - bright) * nxt
        # एक और हल्की छननी, ताकि ऊपरी सुर जल्दी बैठ जाएँ
        prev = 0.70 * mixed + 0.30 * prev
        b[i] = prev * damp
        i = (i + 1) % N
    return out


def banao(sec, seed=7):
    """चारों तार, घूमकर छेड़े हुए।"""
    n = int(sec * SR)
    mix = np.zeros(n + SR * 8, dtype=np.float64)

    # सा = D3. तानपूरे का क्रम : पा (नीचे), सा, सा, नीचे वाला सा
    SA = 146.83
    PA = SA * 2 / 3          # पंचम, सा से नीचे
    SA_N = SA / 2            # नीचे वाला सा
    strings = [
        (PA,   0.55),
        (SA,   0.85),
        (SA,   0.80),
        (SA_N, 1.00),
    ]

    GAP = 1.45               # दो तारों के बीच का ठहराव
    RING = 7.5               # हर तार कितनी देर गूँजे
    rng = np.random.default_rng(seed)

    t = 0.0
    k = 0
    while t < sec:
        f, amp = strings[k % len(strings)]
        # असली तानपूरा हर बार बिल्कुल एक सा नहीं बजता
        f2 = f * (1.0 + rng.normal(0, 0.0012))
        a2 = amp * (1.0 + rng.normal(0, 0.05))
        w = tar(f2, RING, damp=0.9965, bright=0.52, seed=int(rng.integers(1e6)))
        # छेड़ने का झटका नरम कीजिए
        atk = int(0.012 * SR)
        w[:atk] *= np.linspace(0, 1, atk)
        w *= np.hanning(len(w) * 2)[len(w):]    # पूँछ धीरे धीरे बैठे
        s = int(t * SR)
        mix[s:s + len(w)] += w * a2
        t += GAP + rng.normal(0, 0.035)
        k += 1

    mix = mix[:n]

    # हल्की गूँज : कमरा जैसा, ताकि सूखा न लगे
    echo = np.zeros_like(mix)
    for d_ms, g in ((97, 0.22), (151, 0.16), (211, 0.11)):
        d = int(d_ms * SR / 1000)
        echo[d:] += mix[:-d] * g
    mix = mix + echo

    # बहुत नीचे की गड़गड़ाहट हटाइए : फ़ोन के छोटे स्पीकर पर वह सिर्फ़ कीचड़ है
    from_ = np.zeros_like(mix)
    rc = 1.0 / (2 * math.pi * 70)
    al = rc / (rc + 1.0 / SR)
    prev_x = prev_y = 0.0
    for i in range(len(mix)):
        y = al * (prev_y + mix[i] - prev_x)
        from_[i] = y
        prev_x = mix[i]
        prev_y = y
    mix = from_

    # शुरू और अंत
    fi, fo = int(2.0 * SR), int(3.0 * SR)
    mix[:fi] *= np.linspace(0, 1, fi) ** 1.5
    mix[-fo:] *= np.linspace(1, 0, fo) ** 1.2

    peak = np.max(np.abs(mix)) or 1.0
    return (mix / peak * 0.90).astype(np.float32)


if __name__ == '__main__':
    sec = float(sys.argv[1]) if len(sys.argv) > 1 else 38.0
    out = sys.argv[2] if len(sys.argv) > 2 else 'tanpura.wav'
    y = banao(sec)
    st = np.stack([y, np.roll(y, 420)], axis=1)   # ज़रा सी चौड़ाई
    import wave
    w = wave.open(out, 'wb')
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(st, -1, 1) * 32767).astype('<i2').tobytes())
    w.close()
    print('बन गई :', out, '%.1f सेकंड' % sec)
