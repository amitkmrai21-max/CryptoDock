"""
Fibonacci Market Structure & Retracement Engine
Strictly built for CryptoDock owner based on user strategy & annotated charts.

Strategy Rules:
1. Short Setup:
   - Market in uptrend / bounce makes a prominent Swing High.
   - On the way up, it forms a recognizable pullback Higher Low.
   - Market turns down and BREAKS that Higher Low (on closed candle).
   - "yaha break nhi hua is liye hame break hone ka wait krna h" -> Must wait for low break!
   - Target: Fib Retracement 0.382 Yellow Line (drawn from base swing low to swing high).
   - Stop Loss: Above the Swing High.

2. Long Setup:
   - Market in downtrend makes a prominent Swing Low.
   - On the way down, it forms a recognizable pullback Lower High.
   - Market bounces up and BREAKS that Lower High (on closed candle).
   - Target: Fib Retracement 0.382 Yellow Line.
   - Stop Loss: Below the Swing Low.
"""

import math
import time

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

def analyze_fib_structure(symbol: str, candles: list, interval: str = "15m") -> dict | None:
    if len(candles) < 30:
        return None
    
    # We evaluate up to the latest completed closed candle
    closed = candles[:-1]
    last_closed = closed[-1]
    curr_price = candles[-1]["c"]
    
    highs, lows = find_pivots(closed, left=2, right=2)
    if not highs or not lows:
        return None

    # =========================================================================
    # 1. SHORT / BEARISH SETUP (High Break -> Pullback Low Break -> Target 0.382)
    # =========================================================================
    for h_pivot in reversed(highs[-6:]):
        h_idx = h_pivot["idx"]
        h_top = h_pivot["price"]
        
        valid_lows_before = [l for l in lows if l["idx"] < h_idx and l["idx"] >= max(0, h_idx - 45)]
        if not valid_lows_before:
            continue
            
        l_base_pivot = min(valid_lows_before, key=lambda x: x["price"])
        l_base = l_base_pivot["price"]
        l_base_idx = l_base_pivot["idx"]
        fib_range = h_top - l_base
        
        if l_base <= 0 or (fib_range / l_base) < 0.012:
            continue
            
        hl_candidates = [l for l in valid_lows_before if l["idx"] > l_base_idx and l["price"] > l_base]
        if not hl_candidates:
            continue
            
        key_low_pivot = max(hl_candidates, key=lambda x: x["idx"])
        key_low = key_low_pivot["price"]
        key_low_idx = key_low_pivot["idx"]
        
        # Ensure key_low is a meaningful pullback low above 25% of the move
        if (key_low - l_base) / fib_range < 0.25:
            continue
            
        candles_after_h = closed[h_idx+1:]
        if not candles_after_h:
            continue
            
        break_idx = -1
        for i, c in enumerate(candles_after_h):
            if c["c"] < key_low:
                break_idx = h_idx + 1 + i
                break
                
        if break_idx == -1:
            # Low not broken yet. Strategy rule: "break hone ka wait krna h"
            continue
            
        candles_since_break = len(closed) - 1 - break_idx
        if candles_since_break > 5:
            # Stale signal, skip
            continue
            
        # Target: Fib 0.382 Yellow Line
        target_yellow = round(l_base + 0.382 * fib_range, 6)
        target_50 = round(l_base + 0.500 * fib_range, 6)
        stop_loss = round(h_top * 1.0025, 6)
        entry_price = round(closed[break_idx]["c"], 6)
        
        # Don't trigger if price already fell through 0.382 target
        if curr_price <= target_yellow:
            continue
            
        potential_gain = round(((curr_price - target_yellow) / curr_price) * 100, 2)
        risk = round(((stop_loss - curr_price) / curr_price) * 100, 2)
        rr = round(potential_gain / risk, 2) if risk > 0 else 1.0
        
        return {
            "symbol": symbol,
            "side": "SHORT",
            "interval": interval,
            "status": "CONFIRMED",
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
            "notes": "High break ke baad pullback low break hua -> Target Fib 0.382 Yellow Line"
        }

    # =========================================================================
    # 2. LONG / BULLISH SETUP (Low Break -> Pullback High Break -> Target 0.382)
    # =========================================================================
    for l_pivot in reversed(lows[-6:]):
        l_idx = l_pivot["idx"]
        l_bottom = l_pivot["price"]
        
        valid_highs_before = [h for h in highs if h["idx"] < l_idx and h["idx"] >= max(0, l_idx - 45)]
        if not valid_highs_before:
            continue
            
        h_base_pivot = max(valid_highs_before, key=lambda x: x["price"])
        h_base = h_base_pivot["price"]
        h_base_idx = h_base_pivot["idx"]
        fib_range = h_base - l_bottom
        
        if l_bottom <= 0 or (fib_range / l_bottom) < 0.012:
            continue
            
        lh_candidates = [h for h in valid_highs_before if h["idx"] > h_base_idx and h["price"] < h_base]
        if not lh_candidates:
            continue
            
        key_high_pivot = max(lh_candidates, key=lambda x: x["idx"])
        key_high = key_high_pivot["price"]
        key_high_idx = key_high_pivot["idx"]
        
        if (h_base - key_high) / fib_range < 0.25:
            continue
            
        candles_after_l = closed[l_idx+1:]
        if not candles_after_l:
            continue
            
        break_idx = -1
        for i, c in enumerate(candles_after_l):
            if c["c"] > key_high:
                break_idx = l_idx + 1 + i
                break
                
        if break_idx == -1:
            continue
            
        candles_since_break = len(closed) - 1 - break_idx
        if candles_since_break > 5:
            continue
            
        target_yellow = round(l_bottom + (1.0 - 0.382) * fib_range, 6)
        target_50 = round(l_bottom + 0.500 * fib_range, 6)
        stop_loss = round(l_bottom * 0.9975, 6)
        entry_price = round(closed[break_idx]["c"], 6)
        
        if curr_price >= target_yellow:
            continue
            
        potential_gain = round(((target_yellow - curr_price) / curr_price) * 100, 2)
        risk = round(((curr_price - stop_loss) / curr_price) * 100, 2)
        rr = round(potential_gain / risk, 2) if risk > 0 else 1.0
        
        return {
            "symbol": symbol,
            "side": "LONG",
            "interval": interval,
            "status": "CONFIRMED",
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
            "notes": "Low banne ke baad pullback high break hua -> Target Fib 0.382 Yellow Line"
        }

    return None
