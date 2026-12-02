"""
Fibonacci Market Structure & Retracement Engine
Strictly built for CryptoDock owner based on user strategy & annotated charts.

Strategy Rules:
1. Multi-timeframe execution:
   - Structure/Setup is identified on the selected timeframe (5m, 15m, 30m, 1h).
   - Trigger confirmation is strictly verified on 5-minute (5m) closed candles.
   - "agar 1hr me milta h to 5 mint me signal chahiye, 15m me mile to bhi 5m me,
      30m me mile to bhi 5m me, aur 5m me mile to 5m me hi chahiye."

2. Short Setup:
   - Market forms a prominent Swing High (h_top).
   - Base swing low (l_base) and key pullback higher-low (key_low) before the high.
   - Price turns down; 5m closed candle BREAKS below key_low.
   - "jab tak low break nahi hota tab tak wait karna hai" -> Verified on 5m closed candle!
   - Target: Fib Retracement 0.382 Yellow Line (drawn from base swing low to swing high).
   - Stop Loss: Above the Swing High.

3. Long Setup:
   - Market forms a prominent Swing Low (l_bottom).
   - Base swing high (h_base) and key pullback lower-high (key_high) before the low.
   - Price bounces up; 5m closed candle BREAKS above key_high.
   - Target: Fib Retracement 0.382 Yellow Line (0.382 retracement from bottom).
   - Stop Loss: Below the Swing Low.
"""
from datetime import datetime, timezone, timedelta

IST = timezone(timedelta(hours=5, minutes=30))

def find_pivots(candles, left=2, right=2):
    n = len(candles)
    highs, lows = [], []
    for i in range(left, n - right):
        h = candles[i]["h"]
        l = candles[i]["l"]
        if all(candles[i-j]["h"] <= h for j in range(1, left+1)) and all(candles[i+j]["h"] <= h for j in range(1, right+1)):
            highs.append({"idx": i, "price": h, "candle": candles[i]})
        if all(candles[i-j]["l"] >= l for j in range(1, left+1)) and all(candles[i+j]["l"] >= l for j in range(1, right+1)):
            lows.append({"idx": i, "price": l, "candle": candles[i]})
    return highs, lows

def analyze_fib_structure(symbol: str, candles: list, interval: str = "15m", m5_candles: list = None) -> dict | None:
    if len(candles) < 25:
        return None
    
    # Evaluate HTF closed candles
    closed = candles[:-1]
    last_closed = closed[-1]
    
    # 5m closed candles for trigger confirmation
    use_5m = bool(m5_candles and len(m5_candles) >= 15 and interval != "5m")
    m5_closed = m5_candles[:-1] if use_5m else closed
    curr_price = m5_candles[-1]["c"] if m5_candles else candles[-1]["c"]
    
    highs, lows = find_pivots(closed, left=2, right=2)
    if not highs or not lows:
        return None

    # =========================================================================
    # 1. SHORT / BEARISH SETUP (High Break -> Pullback Low Break on 5m -> Target 0.382)
    # =========================================================================
    for h_pivot in reversed(highs[-6:]):
        h_idx = h_pivot["idx"]
        h_top = h_pivot["price"]
        h_time = closed[h_idx]["t"]
        
        valid_lows_before = [l for l in lows if l["idx"] < h_idx and l["idx"] >= max(0, h_idx - 45)]
        if not valid_lows_before:
            continue
            
        l_base_pivot = min(valid_lows_before, key=lambda x: x["price"])
        l_base = l_base_pivot["price"]
        l_base_idx = l_base_pivot["idx"]
        fib_range = h_top - l_base
        
        if l_base <= 0 or (fib_range / l_base) < 0.01:
            continue
            
        hl_candidates = [l for l in valid_lows_before if l["idx"] > l_base_idx and l["price"] > l_base]
        if not hl_candidates:
            continue
            
        key_low_pivot = max(hl_candidates, key=lambda x: x["idx"])
        key_low = key_low_pivot["price"]
        key_low_idx = key_low_pivot["idx"]
        
        # Ensure key_low is a meaningful pullback low above 20% of the move
        if (key_low - l_base) / fib_range < 0.20:
            continue
            
        # Check confirmation on 5m candles after h_time (or closed HTF candles if interval == 5m)
        trigger_candles = [c for c in m5_closed if c["t"] >= h_time]
        if not trigger_candles:
            continue
            
        break_idx = -1
        for i, c in enumerate(trigger_candles):
            if c["c"] < key_low:
                break_idx = i
                break
                
        if break_idx == -1:
            # Low not broken yet. Strategy rule: "break hone ka wait krna h"
            continue
            
        candles_since_break = len(trigger_candles) - 1 - break_idx
        # Freshness: within 15 5m candles (75m)
        if candles_since_break > 15:
            continue
            
        # Target: Fib 0.382 Yellow Line
        target_yellow = round(l_base + 0.382 * fib_range, 6)
        target_50 = round(l_base + 0.500 * fib_range, 6)
        stop_loss = round(h_top * 1.0025, 6)
        entry_price = round(trigger_candles[break_idx]["c"], 6)
        
        break_candle = trigger_candles[break_idx]
        duration_ms = 5 * 60 * 1000 if use_5m else (
            60 * 60 * 1000 if interval == "1h" else (
                30 * 60 * 1000 if interval == "30m" else (
                    15 * 60 * 1000 if interval == "15m" else 5 * 60 * 1000
                )
            )
        )
        trigger_time_ms = int(break_candle.get("t", 0)) + duration_ms
        try:
            dt_ist = datetime.fromtimestamp(trigger_time_ms / 1000.0, tz=IST)
            trigger_time_ist = dt_ist.strftime("%-I:%M %p IST")
        except Exception:
            try:
                dt_ist = datetime.fromtimestamp(trigger_time_ms / 1000.0, tz=IST)
                trigger_time_ist = dt_ist.strftime("%I:%M %p IST")
            except Exception:
                trigger_time_ist = ""

        
        # Don't trigger if price already reached 0.382 or breached stop loss
        if curr_price <= target_yellow or curr_price >= stop_loss:
            continue
            
        potential_gain = round(((curr_price - target_yellow) / curr_price) * 100, 2)
        risk = round(((stop_loss - curr_price) / curr_price) * 100, 2)
        rr = round(potential_gain / risk, 2) if risk > 0 else 1.0
        
        note_text = (
            f"{interval} structure break -> 5m candle confirmed break below key low"
            if use_5m else "High break ke baad pullback low break hua -> Target Fib 0.382 Yellow Line"
        )
        
        return {
            "symbol": symbol,
            "side": "SHORT",
            "interval": interval,
            "trigger_tf": "5m",
            "status": "CONFIRMED",
            "trigger_time_ist": trigger_time_ist,
            "trigger_time_ms": trigger_time_ms,
            "entry": entry_price,
            "current_price": curr_price,
            "stop_loss": stop_loss,
            "target": target_yellow,
            "target_50": target_50,
            "swing_high": round(h_top, 6),
            "swing_low": round(l_base, 6),
            "break_level": round(key_low, 6),
            "fib_382": target_yellow,
            "fib_500": target_50,
            "fib_618": round(l_base + 0.618 * fib_range, 6),
            "fib_786": round(l_base + 0.786 * fib_range, 6),
            "fib_236": round(l_base + 0.236 * fib_range, 6),
            "age_candles": candles_since_break,
            "potential_gain_pct": potential_gain,
            "risk_pct": risk,
            "rr_ratio": rr,
            "notes": note_text
        }

    # =========================================================================
    # 2. LONG / BULLISH SETUP (Low Break -> Pullback High Break on 5m -> Target 0.382)
    # =========================================================================
    for l_pivot in reversed(lows[-6:]):
        l_idx = l_pivot["idx"]
        l_bottom = l_pivot["price"]
        l_time = closed[l_idx]["t"]
        
        valid_highs_before = [h for h in highs if h["idx"] < l_idx and h["idx"] >= max(0, l_idx - 45)]
        if not valid_highs_before:
            continue
            
        h_base_pivot = max(valid_highs_before, key=lambda x: x["price"])
        h_base = h_base_pivot["price"]
        h_base_idx = h_base_pivot["idx"]
        fib_range = h_base - l_bottom
        
        if l_bottom <= 0 or (fib_range / l_bottom) < 0.01:
            continue
            
        lh_candidates = [h for h in valid_highs_before if h["idx"] > h_base_idx and h["price"] < h_base]
        if not lh_candidates:
            continue
            
        key_high_pivot = max(lh_candidates, key=lambda x: x["idx"])
        key_high = key_high_pivot["price"]
        key_high_idx = key_high_pivot["idx"]
        
        if (h_base - key_high) / fib_range < 0.20:
            continue
            
        trigger_candles = [c for c in m5_closed if c["t"] >= l_time]
        if not trigger_candles:
            continue
            
        break_idx = -1
        for i, c in enumerate(trigger_candles):
            if c["c"] > key_high:
                break_idx = i
                break
                
        if break_idx == -1:
            continue
            
        candles_since_break = len(trigger_candles) - 1 - break_idx
        if candles_since_break > 15:
            continue
            
        target_yellow = round(l_bottom + (1.0 - 0.382) * fib_range, 6)
        target_50 = round(l_bottom + 0.500 * fib_range, 6)
        stop_loss = round(l_bottom * 0.9975, 6)
        entry_price = round(trigger_candles[break_idx]["c"], 6)
        
        break_candle = trigger_candles[break_idx]
        duration_ms = 5 * 60 * 1000 if use_5m else (
            60 * 60 * 1000 if interval == "1h" else (
                30 * 60 * 1000 if interval == "30m" else (
                    15 * 60 * 1000 if interval == "15m" else 5 * 60 * 1000
                )
            )
        )
        trigger_time_ms = int(break_candle.get("t", 0)) + duration_ms
        try:
            dt_ist = datetime.fromtimestamp(trigger_time_ms / 1000.0, tz=IST)
            trigger_time_ist = dt_ist.strftime("%-I:%M %p IST")
        except Exception:
            try:
                dt_ist = datetime.fromtimestamp(trigger_time_ms / 1000.0, tz=IST)
                trigger_time_ist = dt_ist.strftime("%I:%M %p IST")
            except Exception:
                trigger_time_ist = ""

        
        if curr_price >= target_yellow or curr_price <= stop_loss:
            continue
            
        potential_gain = round(((target_yellow - curr_price) / curr_price) * 100, 2)
        risk = round(((curr_price - stop_loss) / curr_price) * 100, 2)
        rr = round(potential_gain / risk, 2) if risk > 0 else 1.0
        
        note_text = (
            f"{interval} structure break -> 5m candle confirmed break above key high"
            if use_5m else "Low banne ke baad pullback high break hua -> Target Fib 0.382 Yellow Line"
        )
        
        return {
            "symbol": symbol,
            "side": "LONG",
            "interval": interval,
            "trigger_tf": "5m",
            "status": "CONFIRMED",
            "trigger_time_ist": trigger_time_ist,
            "trigger_time_ms": trigger_time_ms,
            "entry": entry_price,
            "current_price": curr_price,
            "stop_loss": stop_loss,
            "target": target_yellow,
            "target_50": target_50,
            "swing_high": round(h_base, 6),
            "swing_low": round(l_bottom, 6),
            "break_level": round(key_high, 6),
            "fib_382": target_yellow,
            "fib_500": target_50,
            "fib_618": round(l_bottom + 0.382 * fib_range, 6),
            "fib_786": round(l_bottom + 0.214 * fib_range, 6),
            "fib_236": round(l_bottom + (1.0 - 0.236) * fib_range, 6),
            "age_candles": candles_since_break,
            "potential_gain_pct": potential_gain,
            "risk_pct": risk,
            "rr_ratio": rr,
            "notes": note_text
        }

    return None
