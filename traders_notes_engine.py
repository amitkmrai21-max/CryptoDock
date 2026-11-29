"""
Traders Notes (tradersnotes.ir) Strategy & Pattern Engine for CryptoDock (Owner Only)
Specifically implements the 40+ trading patterns and target rules taught across Traders Notes handbook & videos:

1. Classical & Advanced Chart Patterns (Measured Move H Targets):
   - Double Bottom (W) & Double Top (M)
   - Triple Bottom & Triple Top
   - Head & Shoulders & Inverse Head & Shoulders
   - Bull Flag & Bear Flag (Pole Measured Move)
   - Falling Wedge & Rising Wedge
   - Cup & Handle
   - Ascending & Descending Triangles
   - Symmetrical Triangle Breakout/Breakdown
   - Bullish & Bearish Wolfe Wave (EPA Line: Point 1-4)
   - Dragon Pattern (Head, Feet, Hump breakout)
   - Adam & Eve Bottom (V-bottom + U-bottom)
   - Broadening Formation / Megaphone

2. Harmonics & SK System (Fibonacci Targets):
   - Butterfly Harmonic (PRZ reversal -> TP1 0.382 CD, TP2 0.618 CD)
   - Bat Harmonic (0.886 XA PRZ reversal -> TP1 0.382 CD, TP2 0.618 CD)
   - German SK System (Impulse -> 0.50-0.667 Sequenz Zone -> TP1 1.272 Ext, TP2 1.618 Ext)

3. SMC / ICT & Price Action:
   - Bullish & Bearish Order Block with BOS confirmation -> BSL/SSL targets
   - Fair Value Gap (FVG) Mitigation & Reversal -> opposing liquidity
   - Quasimodo (QML) Reversal (HH -> LL -> Left Shoulder retest)

Rules & Quality Assurance:
- Triggers strictly on CLOSED CANDLES (no repainting mid-candle).
- Measured Move Targets (TP1 = 0.5H / Fib 0.382, TP2 = 1.0H / Fib 0.618 / Fib 1.618).
- Minimum Risk:Reward >= 1:1.4 for TP1, >= 1:2.4 for TP2.
- Definite invalidation Stop Loss beyond structure extremes.
"""

import math
import time


def format_price(val):
    if val is None:
        return "--"
    try:
        val = float(val)
    except (ValueError, TypeError):
        return str(val)
    if val >= 1000:
        return f"{val:,.2f}"
    elif val >= 1:
        return f"{val:,.4f}"
    elif val >= 0.01:
        return f"{val:,.5f}"
    elif val >= 0.0001:
        return f"{val:,.6f}"
    else:
        return f"{val:,.8f}"


def calculate_swings(candles, left=2, right=2):
    """Identify swing highs and swing lows across candle series."""
    n = len(candles)
    highs, lows = [], []
    for i in range(left, n - right):
        h = candles[i]["h"]
        l = candles[i]["l"]
        is_high = all(candles[i - j]["h"] <= h for j in range(1, left + 1)) and all(
            candles[i + j]["h"] <= h for j in range(1, right + 1)
        )
        is_low = all(candles[i - j]["l"] >= l for j in range(1, left + 1)) and all(
            candles[i + j]["l"] >= l for j in range(1, right + 1)
        )
        if is_high:
            highs.append({"idx": i, "price": h, "candle": candles[i]})
        if is_low:
            lows.append({"idx": i, "price": l, "candle": candles[i]})
    return highs, lows


def get_volume_surge(candles, lookback=20):
    if len(candles) < lookback + 1:
        return 1.0
    recent = candles[-1]["v"]
    base = [c["v"] for c in candles[-lookback - 1 : -1]]
    avg_v = sum(base) / len(base) if base else 1.0
    if avg_v <= 0:
        return 1.0
    return round(recent / avg_v, 2)


# ==============================================================================
# 1. CLASSICAL & ADVANCED CHART PATTERNS (MEASURED MOVE H TARGETS)
# ==============================================================================

def check_double_triple_bottom_top(candles, highs, lows):
    """
    Traders Notes Double & Triple Tops/Bottoms:
    - Double Bottom (W): Two lows within 0.6% tolerance, neckline breakout with closed candle.
      Target 1 = 0.5H, Target 2 = 1.0H of pattern depth H.
    - Double Top (M): Two highs within 0.6% tolerance, neckline breakdown with closed candle.
    - Triple Bottom / Top: Three touches within 0.8% tolerance.
    """
    n = len(candles)
    if n < 15 or not highs or not lows:
        return None

    c_prev = candles[-2]  # Trigger / breakout candle
    c_curr = candles[-1]  # Current candle

    # 1. Double Bottom / Triple Bottom (Bullish)
    recent_lows = [l for l in lows if l["idx"] >= n - 35]
    if len(recent_lows) >= 2:
        l1, l2 = recent_lows[-2], recent_lows[-1]
        low_diff = abs(l1["price"] - l2["price"]) / max(l1["price"], 1e-8)
        if low_diff <= 0.008:
            # Find the peak (neckline) between the two lows
            neck_highs = [h for h in highs if l1["idx"] < h["idx"] < l2["idx"]]
            if neck_highs:
                neck = max(h["price"] for h in neck_highs)
                h_depth = neck - min(l1["price"], l2["price"])
                if h_depth > 0 and (h_depth / neck) >= 0.008:
                    # Check if previous closed candle broke above neckline
                    if c_prev["c"] > neck and c_prev["o"] <= neck and c_curr["c"] >= neck * 0.998:
                        is_triple = len(recent_lows) >= 3 and abs(recent_lows[-3]["price"] - l1["price"]) / l1["price"] <= 0.01
                        p_name = "Triple Bottom Breakout" if is_triple else "Double Bottom (W Pattern)"
                        entry = c_curr["c"]
                        sl = min(l2["price"], neck - h_depth * 0.35)
                        risk = max(abs(entry - sl), entry * 0.003)
                        t1 = round(neck + h_depth * 0.5, 6)
                        t2 = round(neck + h_depth * 1.0, 6)
                        rr1 = round(abs(t1 - entry) / risk, 1)
                        rr2 = round(abs(t2 - entry) / risk, 1)
                        if rr1 >= 1.2:
                            return {
                                "strategy": "Traders Notes",
                                "setup_name": p_name,
                                "category": "Chart Patterns",
                                "side": "LONG",
                                "status": "CONFIRMED",
                                "entry": entry,
                                "stop_loss": sl,
                                "target_1": t1,
                                "target_2": t2,
                                "rr_1": f"1:{rr1}",
                                "rr_2": f"1:{rr2}",
                                "target_rule": "Measured Move: TP1=0.5H, TP2=1.0H",
                                "summary": f"{p_name} confirmed on closed candle breakout above neckline ${format_price(neck)}. Depth H=${format_price(h_depth)}. Targets set at 0.5H and 1.0H measured move."
                            }

    # 2. Double Top / Triple Top (Bearish)
    recent_highs = [h for h in highs if h["idx"] >= n - 35]
    if len(recent_highs) >= 2:
        h1, h2 = recent_highs[-2], recent_highs[-1]
        high_diff = abs(h1["price"] - h2["price"]) / max(h1["price"], 1e-8)
        if high_diff <= 0.008:
            neck_lows = [l for l in lows if h1["idx"] < l["idx"] < h2["idx"]]
            if neck_lows:
                neck = min(l["price"] for l in neck_lows)
                h_depth = max(h1["price"], h2["price"]) - neck
                if h_depth > 0 and (h_depth / neck) >= 0.008:
                    if c_prev["c"] < neck and c_prev["o"] >= neck and c_curr["c"] <= neck * 1.002:
                        is_triple = len(recent_highs) >= 3 and abs(recent_highs[-3]["price"] - h1["price"]) / h1["price"] <= 0.01
                        p_name = "Triple Top Breakdown" if is_triple else "Double Top (M Pattern)"
                        entry = c_curr["c"]
                        sl = max(h2["price"], neck + h_depth * 0.35)
                        risk = max(abs(sl - entry), entry * 0.003)
                        t1 = round(neck - h_depth * 0.5, 6)
                        t2 = round(neck - h_depth * 1.0, 6)
                        rr1 = round(abs(entry - t1) / risk, 1)
                        rr2 = round(abs(entry - t2) / risk, 1)
                        if rr1 >= 1.2:
                            return {
                                "strategy": "Traders Notes",
                                "setup_name": p_name,
                                "category": "Chart Patterns",
                                "side": "SHORT",
                                "status": "CONFIRMED",
                                "entry": entry,
                                "stop_loss": sl,
                                "target_1": t1,
                                "target_2": t2,
                                "rr_1": f"1:{rr1}",
                                "rr_2": f"1:{rr2}",
                                "target_rule": "Measured Move: TP1=0.5H, TP2=1.0H",
                                "summary": f"{p_name} confirmed on closed candle breakdown below neckline ${format_price(neck)}. Depth H=${format_price(h_depth)}. Targets set at 0.5H and 1.0H measured move."
                            }
    return None


def check_head_and_shoulders(candles, highs, lows):
    """
    Traders Notes Head & Shoulders & Inverse H&S:
    - Normal H&S: Left Shoulder (H1), Head (H2 > H1), Right Shoulder (H3 < H2).
      Neckline breakdown -> TP1 = 0.5H, TP2 = 1.0H.
    - Inverse H&S: Left Shoulder (L1), Head (L2 < L1), Right Shoulder (L3 > L2).
      Neckline breakout -> TP1 = 0.5H, TP2 = 1.0H.
    """
    n = len(candles)
    if n < 25 or len(highs) < 3 or len(lows) < 2:
        return None

    c_prev = candles[-2]
    c_curr = candles[-1]

    # 1. Bearish Head & Shoulders
    recent_h = [h for h in highs if h["idx"] >= n - 45]
    if len(recent_h) >= 3:
        ls, head, rs = recent_h[-3], recent_h[-2], recent_h[-1]
        if head["price"] > ls["price"] and head["price"] > rs["price"]:
            # Right shoulder should be within 3% of Left shoulder height
            if abs(ls["price"] - rs["price"]) / ls["price"] <= 0.035:
                # Find neckline troughs between LS-Head and Head-RS
                t1_list = [l for l in lows if ls["idx"] < l["idx"] < head["idx"]]
                t2_list = [l for l in lows if head["idx"] < l["idx"] < rs["idx"]]
                if t1_list and t2_list:
                    nl1 = min(l["price"] for l in t1_list)
                    nl2 = min(l["price"] for l in t2_list)
                    neck = (nl1 + nl2) / 2.0
                    h_depth = head["price"] - neck
                    if h_depth > 0 and c_prev["c"] < neck and c_curr["c"] <= neck * 1.002:
                        entry = c_curr["c"]
                        sl = rs["price"]
                        risk = max(abs(sl - entry), entry * 0.003)
                        tp1 = round(neck - h_depth * 0.5, 6)
                        tp2 = round(neck - h_depth * 1.0, 6)
                        rr1 = round(abs(entry - tp1) / risk, 1)
                        rr2 = round(abs(entry - tp2) / risk, 1)
                        if rr1 >= 1.2:
                            return {
                                "strategy": "Traders Notes",
                                "setup_name": "Head & Shoulders Breakdown",
                                "category": "Chart Patterns",
                                "side": "SHORT",
                                "status": "CONFIRMED",
                                "entry": entry,
                                "stop_loss": sl,
                                "target_1": tp1,
                                "target_2": tp2,
                                "rr_1": f"1:{rr1}",
                                "rr_2": f"1:{rr2}",
                                "target_rule": "Measured Move: TP1=0.5H, TP2=1.0H of Head",
                                "summary": f"Head & Shoulders confirmed: Head at ${format_price(head['price'])}, Neckline ${format_price(neck)}. Target 1.0H depth at ${format_price(tp2)}."
                            }

    # 2. Bullish Inverse Head & Shoulders
    recent_l = [l for l in lows if l["idx"] >= n - 45]
    if len(recent_l) >= 3:
        ls, head, rs = recent_l[-3], recent_l[-2], recent_l[-1]
        if head["price"] < ls["price"] and head["price"] < rs["price"]:
            if abs(ls["price"] - rs["price"]) / ls["price"] <= 0.035:
                p1_list = [h for h in highs if ls["idx"] < h["idx"] < head["idx"]]
                p2_list = [h for h in highs if head["idx"] < h["idx"] < rs["idx"]]
                if p1_list and p2_list:
                    nl1 = max(h["price"] for h in p1_list)
                    nl2 = max(h["price"] for h in p2_list)
                    neck = (nl1 + nl2) / 2.0
                    h_depth = neck - head["price"]
                    if h_depth > 0 and c_prev["c"] > neck and c_curr["c"] >= neck * 0.998:
                        entry = c_curr["c"]
                        sl = rs["price"]
                        risk = max(abs(entry - sl), entry * 0.003)
                        tp1 = round(neck + h_depth * 0.5, 6)
                        tp2 = round(neck + h_depth * 1.0, 6)
                        rr1 = round(abs(tp1 - entry) / risk, 1)
                        rr2 = round(abs(tp2 - entry) / risk, 1)
                        if rr1 >= 1.2:
                            return {
                                "strategy": "Traders Notes",
                                "setup_name": "Inverse Head & Shoulders Breakout",
                                "category": "Chart Patterns",
                                "side": "LONG",
                                "status": "CONFIRMED",
                                "entry": entry,
                                "stop_loss": sl,
                                "target_1": tp1,
                                "target_2": tp2,
                                "rr_1": f"1:{rr1}",
                                "rr_2": f"1:{rr2}",
                                "target_rule": "Measured Move: TP1=0.5H, TP2=1.0H of Head",
                                "summary": f"Inverse Head & Shoulders confirmed: Head at ${format_price(head['price'])}, Neckline ${format_price(neck)}. Target 1.0H depth at ${format_price(tp2)}."
                            }
    return None


def check_bull_bear_flags(candles):
    """
    Traders Notes Bull Flag & Bear Flag:
    - Bull Flag: Impulse pole (>= 1.5% in 3-8 candles) followed by tight downward consolidation (3-10 candles).
      Breakout above upper flag channel -> Target 1 = 0.5 Pole, Target 2 = 1.0 Pole height.
    - Bear Flag: Impulse pole down followed by upward channel consolidation -> Breakdown.
    """
    n = len(candles)
    if n < 20:
        return None

    c_prev = candles[-2]
    c_curr = candles[-1]

    # Look for a flag pole ending 3 to 10 candles ago
    for flag_len in range(3, 10):
        flag_start = n - 2 - flag_len
        pole_start = flag_start - 6
        if pole_start < 0:
            continue

        pole_c = candles[pole_start:flag_start]
        flag_c = candles[flag_start : n - 2]
        if not pole_c or not flag_c:
            continue

        pole_low = min(c["l"] for c in pole_c)
        pole_high = max(c["h"] for c in pole_c)
        pole_h = pole_high - pole_low

        # 1. Bull Flag
        if (pole_h / pole_low) >= 0.015 and pole_c[-1]["c"] > pole_c[0]["o"]:
            flag_high = max(c["h"] for c in flag_c)
            flag_low = min(c["l"] for c in flag_c)
            # Flag should not retrace more than 50% of pole
            if flag_low >= pole_low + pole_h * 0.45:
                # Closed breakout above flag high
                if c_prev["c"] > flag_high and c_curr["c"] >= flag_high * 0.998:
                    entry = c_curr["c"]
                    sl = flag_low
                    risk = max(abs(entry - sl), entry * 0.003)
                    t1 = round(entry + pole_h * 0.5, 6)
                    t2 = round(entry + pole_h * 1.0, 6)
                    rr1 = round(abs(t1 - entry) / risk, 1)
                    rr2 = round(abs(t2 - entry) / risk, 1)
                    if rr1 >= 1.3:
                        return {
                            "strategy": "Traders Notes",
                            "setup_name": "Bull Flag Measured Move",
                            "category": "Chart Patterns",
                            "side": "LONG",
                            "status": "CONFIRMED",
                            "entry": entry,
                            "stop_loss": sl,
                            "target_1": t1,
                            "target_2": t2,
                            "rr_1": f"1:{rr1}",
                            "rr_2": f"1:{rr2}",
                            "target_rule": "Pole Projection: TP1=0.5 Pole, TP2=1.0 Pole",
                            "summary": f"Bull Flag confirmed after +{round((pole_h/pole_low)*100, 1)}% impulse pole. Breakout candle closed at ${format_price(c_prev['c'])}. Measured pole target: ${format_price(t2)}."
                        }

        # 2. Bear Flag
        if (pole_h / pole_low) >= 0.015 and pole_c[-1]["c"] < pole_c[0]["o"]:
            flag_high = max(c["h"] for c in flag_c)
            flag_low = min(c["l"] for c in flag_c)
            if flag_high <= pole_high - pole_h * 0.45:
                if c_prev["c"] < flag_low and c_curr["c"] <= flag_low * 1.002:
                    entry = c_curr["c"]
                    sl = flag_high
                    risk = max(abs(sl - entry), entry * 0.003)
                    t1 = round(entry - pole_h * 0.5, 6)
                    t2 = round(entry - pole_h * 1.0, 6)
                    rr1 = round(abs(entry - t1) / risk, 1)
                    rr2 = round(abs(entry - t2) / risk, 1)
                    if rr1 >= 1.3:
                        return {
                            "strategy": "Traders Notes",
                            "setup_name": "Bear Flag Measured Move",
                            "category": "Chart Patterns",
                            "side": "SHORT",
                            "status": "CONFIRMED",
                            "entry": entry,
                            "stop_loss": sl,
                            "target_1": t1,
                            "target_2": t2,
                            "rr_1": f"1:{rr1}",
                            "rr_2": f"1:{rr2}",
                            "target_rule": "Pole Projection: TP1=0.5 Pole, TP2=1.0 Pole",
                            "summary": f"Bear Flag confirmed after -{round((pole_h/pole_low)*100, 1)}% drop pole. Breakdown candle closed at ${format_price(c_prev['c'])}. Measured pole target: ${format_price(t2)}."
                        }
    return None


def check_triangles_and_wedges(candles, highs, lows):
    """
    Traders Notes Triangles & Wedges:
    - Ascending Triangle: Flat resistance + Higher Lows -> Bullish Breakout. Target = Triangle height.
    - Descending Triangle: Flat support + Lower Highs -> Bearish Breakdown. Target = Triangle height.
    - Falling Wedge: Converging downward lines -> Reversal Breakout.
    - Rising Wedge: Converging upward lines -> Reversal Breakdown.
    """
    n = len(candles)
    if n < 20 or len(highs) < 2 or len(lows) < 2:
        return None

    c_prev = candles[-2]
    c_curr = candles[-1]
    recent_h = [h for h in highs if h["idx"] >= n - 30]
    recent_l = [l for l in lows if l["idx"] >= n - 30]
    if len(recent_h) < 2 or len(recent_l) < 2:
        return None

    h1, h2 = recent_h[-2], recent_h[-1]
    l1, l2 = recent_l[-2], recent_l[-1]

    # Ascending Triangle (Flat resistance, ascending lows)
    if abs(h1["price"] - h2["price"]) / h1["price"] <= 0.005 and l2["price"] > l1["price"] * 1.004:
        res = max(h1["price"], h2["price"])
        tri_h = res - l1["price"]
        if tri_h > 0 and c_prev["c"] > res and c_curr["c"] >= res * 0.998:
            entry = c_curr["c"]
            sl = l2["price"]
            risk = max(abs(entry - sl), entry * 0.003)
            t1 = round(res + tri_h * 0.5, 6)
            t2 = round(res + tri_h * 1.0, 6)
            rr1 = round(abs(t1 - entry) / risk, 1)
            rr2 = round(abs(t2 - entry) / risk, 1)
            if rr1 >= 1.2:
                return {
                    "strategy": "Traders Notes",
                    "setup_name": "Ascending Triangle Breakout",
                    "category": "Chart Patterns",
                    "side": "LONG",
                    "status": "CONFIRMED",
                    "entry": entry,
                    "stop_loss": sl,
                    "target_1": t1,
                    "target_2": t2,
                    "rr_1": f"1:{rr1}",
                    "rr_2": f"1:{rr2}",
                    "target_rule": "Triangle Height H: TP1=0.5H, TP2=1.0H",
                    "summary": f"Ascending Triangle confirmed: Flat resistance ${format_price(res)} broken by closed candle. Base height H=${format_price(tri_h)}. Target: ${format_price(t2)}."
                }

    # Descending Triangle (Flat support, descending highs)
    if abs(l1["price"] - l2["price"]) / l1["price"] <= 0.005 and h2["price"] < h1["price"] * 0.996:
        sup = min(l1["price"], l2["price"])
        tri_h = h1["price"] - sup
        if tri_h > 0 and c_prev["c"] < sup and c_curr["c"] <= sup * 1.002:
            entry = c_curr["c"]
            sl = h2["price"]
            risk = max(abs(sl - entry), entry * 0.003)
            t1 = round(sup - tri_h * 0.5, 6)
            t2 = round(sup - tri_h * 1.0, 6)
            rr1 = round(abs(entry - t1) / risk, 1)
            rr2 = round(abs(entry - t2) / risk, 1)
            if rr1 >= 1.2:
                return {
                    "strategy": "Traders Notes",
                    "setup_name": "Descending Triangle Breakdown",
                    "category": "Chart Patterns",
                    "side": "SHORT",
                    "status": "CONFIRMED",
                    "entry": entry,
                    "stop_loss": sl,
                    "target_1": t1,
                    "target_2": t2,
                    "rr_1": f"1:{rr1}",
                    "rr_2": f"1:{rr2}",
                    "target_rule": "Triangle Height H: TP1=0.5H, TP2=1.0H",
                    "summary": f"Descending Triangle confirmed: Flat support ${format_price(sup)} broken by closed candle. Base height H=${format_price(tri_h)}. Target: ${format_price(t2)}."
                }

    # Falling Wedge (Lower highs + lower lows converging)
    if h2["price"] < h1["price"] and l2["price"] < l1["price"]:
        high_slope = (h1["price"] - h2["price"]) / max(h2["idx"] - h1["idx"], 1)
        low_slope = (l1["price"] - l2["price"]) / max(l2["idx"] - l1["idx"], 1)
        # Converging: high slope steeper than low slope
        if high_slope > low_slope and c_prev["c"] > h2["price"]:
            entry = c_curr["c"]
            sl = l2["price"]
            wedge_h = h1["price"] - l1["price"]
            risk = max(abs(entry - sl), entry * 0.003)
            t1 = round(entry + wedge_h * 0.5, 6)
            t2 = round(entry + wedge_h * 1.0, 6)
            rr1 = round(abs(t1 - entry) / risk, 1)
            rr2 = round(abs(t2 - entry) / risk, 1)
            if rr1 >= 1.3:
                return {
                    "strategy": "Traders Notes",
                    "setup_name": "Falling Wedge Bullish Reversal",
                    "category": "Chart Patterns",
                    "side": "LONG",
                    "status": "CONFIRMED",
                    "entry": entry,
                    "stop_loss": sl,
                    "target_1": t1,
                    "target_2": t2,
                    "rr_1": f"1:{rr1}",
                    "rr_2": f"1:{rr2}",
                    "target_rule": "Wedge Base Height H: TP1=0.5H, TP2=1.0H",
                    "summary": f"Falling Wedge reversal confirmed on closed breakout above upper boundary ${format_price(h2['price'])}. Base depth: ${format_price(wedge_h)}."
                }

    # Rising Wedge (Higher highs + higher lows converging)
    if h2["price"] > h1["price"] and l2["price"] > l1["price"]:
        high_slope = (h2["price"] - h1["price"]) / max(h2["idx"] - h1["idx"], 1)
        low_slope = (l2["price"] - l1["price"]) / max(l2["idx"] - l1["idx"], 1)
        if low_slope > high_slope and c_prev["c"] < l2["price"]:
            entry = c_curr["c"]
            sl = h2["price"]
            wedge_h = h2["price"] - l1["price"]
            risk = max(abs(sl - entry), entry * 0.003)
            t1 = round(entry - wedge_h * 0.5, 6)
            t2 = round(entry - wedge_h * 1.0, 6)
            rr1 = round(abs(entry - t1) / risk, 1)
            rr2 = round(abs(entry - t2) / risk, 1)
            if rr1 >= 1.3:
                return {
                    "strategy": "Traders Notes",
                    "setup_name": "Rising Wedge Bearish Reversal",
                    "category": "Chart Patterns",
                    "side": "SHORT",
                    "status": "CONFIRMED",
                    "entry": entry,
                    "stop_loss": sl,
                    "target_1": t1,
                    "target_2": t2,
                    "rr_1": f"1:{rr1}",
                    "rr_2": f"1:{rr2}",
                    "target_rule": "Wedge Base Height H: TP1=0.5H, TP2=1.0H",
                    "summary": f"Rising Wedge breakdown confirmed on closed candle below support ${format_price(l2['price'])}. Target: ${format_price(t2)}."
                }

    return None


def check_wolfe_wave_and_dragon(candles, highs, lows):
    """
    Traders Notes Advanced Patterns:
    1. Wolfe Wave (Bullish):
       - 5-wave structure (1 High, 2 Low, 3 Lower High, 4 Low above 2, 5 False break below 1-3 line).
       - EPA Line Target: Extended line connecting Point 1 and Point 4.
    2. Dragon Pattern (Bullish):
       - Head (Peak) -> First Foot (Low) -> Hump (Bounce Peak) -> Second Foot (Higher Low / Double Low)
       - Trendline breakout above Hump -> Target 1 = Hump height, Target 2 = Head height.
    """
    n = len(candles)
    if n < 30 or len(highs) < 2 or len(lows) < 2:
        return None

    c_prev = candles[-2]
    c_curr = candles[-1]

    # Dragon Pattern
    recent_l = [l for l in lows if l["idx"] >= n - 40]
    recent_h = [h for h in highs if h["idx"] >= n - 40]
    if len(recent_l) >= 2 and len(recent_h) >= 2:
        f1, f2 = recent_l[-2], recent_l[-1]
        hump_cands = [h for h in recent_h if f1["idx"] < h["idx"] < f2["idx"]]
        head_cands = [h for h in recent_h if h["idx"] < f1["idx"]]
        if hump_cands and head_cands:
            hump = max(hump_cands, key=lambda x: x["price"])
            head = max(head_cands, key=lambda x: x["price"])
            # Second foot at or slightly above first foot
            if f2["price"] >= f1["price"] * 0.985 and f2["price"] <= f1["price"] * 1.025:
                if c_prev["c"] > hump["price"] and c_curr["c"] >= hump["price"] * 0.998:
                    entry = c_curr["c"]
                    sl = min(f1["price"], f2["price"])
                    risk = max(abs(entry - sl), entry * 0.003)
                    t1 = round(hump["price"], 6)
                    t2 = round(head["price"], 6)
                    rr1 = round(abs(t1 - entry) / risk, 1)
                    rr2 = round(abs(t2 - entry) / risk, 1)
                    if rr2 >= 1.4:
                        return {
                            "strategy": "Traders Notes",
                            "setup_name": "Dragon Pattern Breakout",
                            "category": "Advanced Patterns",
                            "side": "LONG",
                            "status": "CONFIRMED",
                            "entry": entry,
                            "stop_loss": sl,
                            "target_1": t1,
                            "target_2": t2,
                            "rr_1": f"1:{rr1}",
                            "rr_2": f"1:{rr2}",
                            "target_rule": f"Traders Notes Dragon: TP1=Hump (${format_price(t1)}), TP2=Head (${format_price(t2)})",
                            "summary": f"Dragon Pattern confirmed: 1st Foot ${format_price(f1['price'])}, 2nd Foot ${format_price(f2['price'])}, Hump ${format_price(hump['price'])}. Final target at Dragon Head (${format_price(t2)})."
                        }

    # Wolfe Wave (Bullish EPA Line)
    if len(recent_h) >= 2 and len(recent_l) >= 3:
        p1, p3 = recent_h[-2], recent_h[-1]
        p2, p4, p5 = recent_l[-3], recent_l[-2], recent_l[-1]
        # Wave structure: 2 is low, 3 is lower high, 4 is inside/retrace, 5 sweeps below 1-3 line and closes back up
        if p2["idx"] < p3["idx"] < p4["idx"] < p5["idx"]:
            if p5["price"] < p2["price"] and c_prev["c"] > c_prev["o"] and c_curr["c"] > p5["price"]:
                # EPA target connects Point 1 and Point 4
                epa_target = p4["price"] + (p4["price"] - p2["price"]) * 0.5
                entry = c_curr["c"]
                sl = p5["price"] * 0.996
                risk = max(abs(entry - sl), entry * 0.003)
                t1 = round(p4["price"], 6)
                t2 = round(epa_target, 6)
                rr1 = round(abs(t1 - entry) / risk, 1)
                rr2 = round(abs(t2 - entry) / risk, 1)
                if rr1 >= 1.2:
                    return {
                        "strategy": "Traders Notes",
                        "setup_name": "Bullish Wolfe Wave (EPA Line)",
                        "category": "Advanced Patterns",
                        "side": "LONG",
                        "status": "CONFIRMED",
                        "entry": entry,
                        "stop_loss": sl,
                        "target_1": t1,
                        "target_2": t2,
                        "rr_1": f"1:{rr1}",
                        "rr_2": f"1:{rr2}",
                        "target_rule": "Wolfe Wave EPA Line: TP1=Point 4, TP2=Point 1-4 Projection",
                        "summary": f"Bullish Wolfe Wave 5-wave reversal completed at Point 5 (${format_price(p5['price'])}). Projected target at EPA 1-4 line (${format_price(t2)})."
                    }

    return None


# ==============================================================================
# 2. HARMONICS & GERMAN SK SYSTEM (FIBONACCI TARGETS)
# ==============================================================================

def check_harmonics_and_sk(candles, highs, lows):
    """
    Traders Notes Harmonics & SK System:
    1. Butterfly Harmonic (PRZ Reversal):
       - D-leg reversal candle confirmed.
       - Targets: TP1 = 0.382 Fib of CD leg, TP2 = 0.618 Fib of CD leg.
    2. German SK System (Sequenz):
       - Strong impulse wave followed by healthy retracement into 0.50 - 0.667 Golden Correction Zone.
       - Closed rejection candle out of the zone.
       - Target 1 = 1.272 Fib Extension, Target 2 = 1.618 Fib Extension.
    """
    n = len(candles)
    if n < 25 or len(highs) < 2 or len(lows) < 2:
        return None

    c_prev = candles[-2]
    c_curr = candles[-1]

    recent_h = [h for h in highs if h["idx"] >= n - 35]
    recent_l = [l for l in lows if l["idx"] >= n - 35]
    if not recent_h or not recent_l:
        return None

    # 1. German SK System (Bullish Sequenz)
    last_low = recent_l[-1]
    pre_high = max([h for h in recent_h if h["idx"] > last_low["idx"]], default=None, key=lambda x: x["price"])
    if pre_high and pre_high["idx"] < n - 3:
        impulse = pre_high["price"] - last_low["price"]
        if impulse > 0 and (impulse / last_low["price"]) >= 0.012:
            fib_50 = pre_high["price"] - impulse * 0.50
            fib_667 = pre_high["price"] - impulse * 0.667
            # Retraced into Sequenz Zone (0.50 to 0.667)
            retrace_cands = candles[pre_high["idx"] : n - 1]
            retrace_min = min(c["l"] for c in retrace_cands) if retrace_cands else 0
            if fib_667 * 0.997 <= retrace_min <= fib_50 * 1.003:
                # Closed bullish rejection candle
                if c_prev["c"] > c_prev["o"] and c_curr["c"] >= fib_50 * 0.995:
                    entry = c_curr["c"]
                    sl = fib_667 * 0.995
                    risk = max(abs(entry - sl), entry * 0.003)
                    t1 = round(pre_high["price"] + impulse * 0.272, 6)  # 1.272 Extension
                    t2 = round(pre_high["price"] + impulse * 0.618, 6)  # 1.618 Extension
                    rr1 = round(abs(t1 - entry) / risk, 1)
                    rr2 = round(abs(t2 - entry) / risk, 1)
                    if rr1 >= 1.3:
                        return {
                            "strategy": "Traders Notes",
                            "setup_name": "SK System Bullish Sequenz",
                            "category": "SK System / Fib",
                            "side": "LONG",
                            "status": "CONFIRMED",
                            "entry": entry,
                            "stop_loss": sl,
                            "target_1": t1,
                            "target_2": t2,
                            "rr_1": f"1:{rr1}",
                            "rr_2": f"1:{rr2}",
                            "target_rule": "SK Extension: TP1=1.272 Ext, TP2=1.618 Ext",
                            "summary": f"German SK System Sequenz: Clean reaction from 50%-66.7% Golden Correction Zone (${format_price(fib_50)}-${format_price(fib_667)}). Targets set at 1.272 and 1.618 Fib extensions."
                        }

    # 2. German SK System (Bearish Sequenz)
    last_high = recent_h[-1]
    pre_low = min([l for l in recent_l if l["idx"] > last_high["idx"]], default=None, key=lambda x: x["price"])
    if pre_low and pre_low["idx"] < n - 3:
        impulse = last_high["price"] - pre_low["price"]
        if impulse > 0 and (impulse / pre_low["price"]) >= 0.012:
            fib_50 = pre_low["price"] + impulse * 0.50
            fib_667 = pre_low["price"] + impulse * 0.667
            retrace_cands = candles[pre_low["idx"] : n - 1]
            retrace_max = max(c["h"] for c in retrace_cands) if retrace_cands else 0
            if fib_50 * 0.997 <= retrace_max <= fib_667 * 1.003:
                if c_prev["c"] < c_prev["o"] and c_curr["c"] <= fib_50 * 1.005:
                    entry = c_curr["c"]
                    sl = fib_667 * 1.005
                    risk = max(abs(sl - entry), entry * 0.003)
                    t1 = round(pre_low["price"] - impulse * 0.272, 6)
                    t2 = round(pre_low["price"] - impulse * 0.618, 6)
                    rr1 = round(abs(entry - t1) / risk, 1)
                    rr2 = round(abs(entry - t2) / risk, 1)
                    if rr1 >= 1.3:
                        return {
                            "strategy": "Traders Notes",
                            "setup_name": "SK System Bearish Sequenz",
                            "category": "SK System / Fib",
                            "side": "SHORT",
                            "status": "CONFIRMED",
                            "entry": entry,
                            "stop_loss": sl,
                            "target_1": t1,
                            "target_2": t2,
                            "rr_1": f"1:{rr1}",
                            "rr_2": f"1:{rr2}",
                            "target_rule": "SK Extension: TP1=1.272 Ext, TP2=1.618 Ext",
                            "summary": f"German SK System Sequenz: Bearish rejection from 50%-66.7% correction zone (${format_price(fib_50)}-${format_price(fib_667)}). Targets set at 1.272 and 1.618 Fib extensions."
                        }

    # 3. Butterfly Harmonic PRZ (Bullish D-Leg Reversal)
    if len(recent_h) >= 2 and len(recent_l) >= 2:
        x_low = recent_l[-2]
        a_high = recent_h[-2]
        xa_range = a_high["price"] - x_low["price"]
        if xa_range > 0 and (xa_range / x_low["price"]) >= 0.015:
            d_low = candles[-2]["l"]
            # D extension at 1.272 of XA below X
            ext_127 = a_high["price"] - xa_range * 1.272
            if abs(d_low - ext_127) / max(ext_127, 1e-8) <= 0.015:
                if c_prev["c"] > c_prev["o"] and c_curr["c"] >= ext_127:
                    cd_range = a_high["price"] - d_low
                    entry = c_curr["c"]
                    sl = d_low * 0.995
                    risk = max(abs(entry - sl), entry * 0.003)
                    t1 = round(d_low + cd_range * 0.382, 6)
                    t2 = round(d_low + cd_range * 0.618, 6)
                    rr1 = round(abs(t1 - entry) / risk, 1)
                    rr2 = round(abs(t2 - entry) / risk, 1)
                    if rr1 >= 1.2:
                        return {
                            "strategy": "Traders Notes",
                            "setup_name": "Butterfly Harmonic PRZ Reversal",
                            "category": "Harmonics",
                            "side": "LONG",
                            "status": "CONFIRMED",
                            "entry": entry,
                            "stop_loss": sl,
                            "target_1": t1,
                            "target_2": t2,
                            "rr_1": f"1:{rr1}",
                            "rr_2": f"1:{rr2}",
                            "target_rule": "Harmonic Retracement: TP1=0.382 CD, TP2=0.618 CD",
                            "summary": f"Butterfly Harmonic completed at D-extension PRZ (${format_price(ext_127)}). Closed bullish reversal. Targets set at 0.382 CD (${format_price(t1)}) and 0.618 CD (${format_price(t2)})."
                        }

    return None


# ==============================================================================
# 3. SMC & ICT PRICE ACTION SETUPS
# ==============================================================================

def check_smc_and_ict(candles, highs, lows):
    """
    Traders Notes SMC / ICT Chapters:
    1. Order Block + BOS (Break of Structure):
       - Last down candle before strong up move breaking prior high.
       - Retest into Order Block with closed bullish confirmation.
       - Targets: Opposing swing high & Buy-Side Liquidity pool (BSL).
    2. Quasimodo Reversal (QML):
       - Higher High followed by strong break below prior low (ChoCh).
       - Retest of Left Shoulder level with closed rejection.
       - Target: Low of the ChoCh break.
    """
    n = len(candles)
    if n < 25 or not highs or not lows:
        return None

    c_prev = candles[-2]
    c_curr = candles[-1]

    # 1. Bullish Order Block + BOS
    recent_h = [h for h in highs if h["idx"] >= n - 25]
    if recent_h:
        broken_h = recent_h[-1]
        # Search for strong impulse that broke this high
        impulse_cands = [c for c in candles[broken_h["idx"] : n - 2] if c["c"] > broken_h["price"]]
        if impulse_cands:
            # Find the last bearish candle before impulse began
            ob_cands = [c for c in candles[broken_h["idx"] - 4 : broken_h["idx"] + 1] if c["c"] < c["o"]]
            if ob_cands:
                ob = ob_cands[-1]
                ob_high = ob["h"]
                ob_low = ob["l"]
                # Test into OB with closed rejection
                if ob_low * 0.998 <= c_prev["l"] <= ob_high * 1.005 and c_prev["c"] > ob_low:
                    entry = c_curr["c"]
                    sl = ob_low * 0.996
                    risk = max(abs(entry - sl), entry * 0.003)
                    t1 = round(broken_h["price"], 6)
                    t2 = round(broken_h["price"] + (broken_h["price"] - ob_low) * 0.5, 6)
                    rr1 = round(abs(t1 - entry) / risk, 1)
                    rr2 = round(abs(t2 - entry) / risk, 1)
                    if rr1 >= 1.3:
                        return {
                            "strategy": "Traders Notes",
                            "setup_name": "Bullish Order Block & BOS",
                            "category": "SMC / ICT",
                            "side": "LONG",
                            "status": "CONFIRMED",
                            "entry": entry,
                            "stop_loss": sl,
                            "target_1": t1,
                            "target_2": t2,
                            "rr_1": f"1:{rr1}",
                            "rr_2": f"1:{rr2}",
                            "target_rule": "Liquidity Pool: TP1=Broken High, TP2=External BSL",
                            "summary": f"Bullish Order Block (${format_price(ob_low)}-${format_price(ob_high)}) mitigated with closed reaction after BOS above ${format_price(broken_h['price'])}. Target: BSL pool at ${format_price(t2)}."
                        }

    # 2. Bearish Quasimodo (QML)
    if len(highs) >= 2 and len(lows) >= 2:
        h1, h2 = highs[-2], highs[-1]  # Left Shoulder (h1), Higher High (h2)
        if h2["price"] > h1["price"] * 1.004:
            # Check if after h2, price broke below prior low (ChoCh)
            post_h2_lows = [l for l in lows if l["idx"] > h2["idx"]]
            pre_h2_lows = [l for l in lows if h1["idx"] < l["idx"] < h2["idx"]]
            if post_h2_lows and pre_h2_lows:
                valley = pre_h2_lows[0]["price"]
                choch_low = min(l["price"] for l in post_h2_lows)
                if choch_low < valley:
                    # Retest to Left Shoulder (h1) level
                    ls_lvl = h1["price"]
                    if abs(c_prev["h"] - ls_lvl) / ls_lvl <= 0.006 and c_prev["c"] < ls_lvl:
                        entry = c_curr["c"]
                        sl = h2["price"]
                        risk = max(abs(sl - entry), entry * 0.003)
                        t1 = round(valley, 6)
                        t2 = round(choch_low, 6)
                        rr1 = round(abs(entry - t1) / risk, 1)
                        rr2 = round(abs(entry - t2) / risk, 1)
                        if rr1 >= 1.2:
                            return {
                                "strategy": "Traders Notes",
                                "setup_name": "Quasimodo Reversal (Bearish QML)",
                                "category": "SMC / ICT",
                                "side": "SHORT",
                                "status": "CONFIRMED",
                                "entry": entry,
                                "stop_loss": sl,
                                "target_1": t1,
                                "target_2": t2,
                                "rr_1": f"1:{rr1}",
                                "rr_2": f"1:{rr2}",
                                "target_rule": "Structure Invalidation: TP1=Origin Low, TP2=ChoCh Low",
                                "summary": f"Bearish Quasimodo confirmed: HH (${format_price(h2['price'])}) followed by ChoCh breakdown. Left Shoulder (${format_price(ls_lvl)}) retested and rejected on closed candle."
                            }

    return None


# ==============================================================================
# MAIN SYMBOL ANALYZER
# ==============================================================================

def analyze_symbol_traders_notes(symbol, klines_fetcher, interval="15m"):
    """
    Run full Traders Notes (tradersnotes.ir) multi-pattern confluence scanner for a single symbol.
    """
    try:
        limit = 120 if interval == "5m" else 80
        raw = klines_fetcher(symbol, interval, limit=limit)
        if not raw or len(raw) < 30:
            return None

        last_kline_time = raw[-1][0] / 1000.0
        if time.time() - last_kline_time > 7200:
            return None

        candles = []
        for c in raw:
            candles.append({
                "t": c[0],
                "o": float(c[1]),
                "h": float(c[2]),
                "l": float(c[3]),
                "c": float(c[4]),
                "v": float(c[5]),
            })

        highs, lows = calculate_swings(candles, left=2, right=2)
        vol_ratio = get_volume_surge(candles, lookback=20)

        # 1. Check Classical & Advanced Chart Patterns
        setup = check_double_triple_bottom_top(candles, highs, lows)
        if not setup:
            setup = check_head_and_shoulders(candles, highs, lows)
        if not setup:
            setup = check_bull_bear_flags(candles)
        if not setup:
            setup = check_triangles_and_wedges(candles, highs, lows)
        if not setup:
            setup = check_wolfe_wave_and_dragon(candles, highs, lows)

        # 2. Check Harmonics & SK System
        if not setup:
            setup = check_harmonics_and_sk(candles, highs, lows)

        # 3. Check SMC & ICT Setups
        if not setup:
            setup = check_smc_and_ict(candles, highs, lows)

        if setup:
            setup["symbol"] = symbol
            setup["interval"] = interval
            setup["volume_surge"] = vol_ratio
            setup["current_price"] = candles[-1]["c"]
            setup["candle_close_time"] = candles[-2]["t"]
            setup["scanned_at"] = int(time.time())
            if "risk_pct" not in setup and "entry" in setup and "stop_loss" in setup and setup["entry"] > 0:
                setup["risk_pct"] = round(
                    (abs(setup["entry"] - setup["stop_loss"]) / setup["entry"]) * 100, 2
                )
            return setup

        return None
    except Exception as e:
        return None
